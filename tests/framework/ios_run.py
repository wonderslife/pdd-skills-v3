"""
iOS / Swift 测试与模拟器执行入口（macOS 原生，非 macOS 优雅降级）

与 tests/framework/android_run.py 平级：
- macOS + Xcode 环境：支持列出可用模拟器（xcrun simctl）及运行 xcodebuild test 并输出 JSON 报告。
- Windows / Linux 环境：不抛出未捕获异常，明确返回 skipped=True（遵循「跳过 != 通过」语义）。

用法:
    python tests/framework/ios_run.py --list-simulators
    python tests/framework/ios_run.py --scheme MyApp --destination "platform=iOS Simulator,name=iPhone 16" --report out.json
"""

from __future__ import annotations

import argparse
import json
import platform
import shutil
import subprocess
import sys
import time
from pathlib import Path
from typing import Any, Optional


def is_macos() -> bool:
    return platform.system().lower() == "darwin"


def has_xcrun() -> bool:
    return shutil.which("xcrun") is not None


def has_xcodebuild() -> bool:
    return shutil.which("xcodebuild") is not None


def list_simulators() -> dict[str, Any]:
    """列出可用 iOS 模拟器（仅 macOS）。"""
    if not is_macos() or not has_xcrun():
        return {
            "ok": False,
            "skipped": True,
            "reason": f"当前环境 ({platform.system()}) 无 macOS xcrun simctl，已跳过模拟器枚举",
            "devices": [],
        }

    proc = subprocess.run(
        ["xcrun", "simctl", "list", "devices", "available", "--json"],
        capture_output=True,
        text=True,
        timeout=30,
    )
    if proc.returncode != 0:
        return {
            "ok": False,
            "skipped": False,
            "reason": proc.stderr.strip() or "xcrun simctl 调用失败",
            "devices": [],
        }

    data = json.loads(proc.stdout or "{}")
    devices: list[dict[str, str]] = []
    for runtime, items in data.get("devices", {}).items():
        if "iOS" not in runtime:
            continue
        for item in items:
            if item.get("isAvailable"):
                devices.append(
                    {
                        "runtime": runtime,
                        "name": item.get("name", ""),
                        "udid": item.get("udid", ""),
                        "state": item.get("state", ""),
                    }
                )
    return {"ok": True, "skipped": False, "devices": devices}


def run_xcodebuild_test(
    scheme: str,
    destination: str,
    workspace: Optional[str] = None,
    project: Optional[str] = None,
    result_bundle: Optional[str] = None,
) -> dict[str, Any]:
    """执行 xcodebuild test 并返回结构化结果。"""
    started = time.time()
    if not is_macos() or not has_xcodebuild():
        return {
            "ok": False,
            "skipped": True,
            "scheme": scheme,
            "destination": destination,
            "reason": f"当前环境 ({platform.system()}) 无 macOS Xcode / xcodebuild，动态测试已跳过（静态体检仍可用）",
            "duration": round(time.time() - started, 2),
        }

    cmd = ["xcodebuild", "test", "-scheme", scheme, "-destination", destination]
    if workspace:
        cmd.extend(["-workspace", workspace])
    elif project:
        cmd.extend(["-project", project])
    if result_bundle:
        cmd.extend(["-resultBundlePath", result_bundle])

    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=900)
    return {
        "ok": proc.returncode == 0,
        "skipped": False,
        "scheme": scheme,
        "destination": destination,
        "exit_code": proc.returncode,
        "result_bundle": result_bundle,
        "stdout_tail": (proc.stdout or "")[-2000:],
        "stderr_tail": (proc.stderr or "")[-2000:],
        "duration": round(time.time() - started, 2),
    }


def _write_report(report_path: Optional[str], payload: dict[str, Any]) -> None:
    if not report_path:
        return
    out = Path(report_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="PDD iOS / Swift 模拟器测试执行器")
    parser.add_argument("--list-simulators", action="store_true", help="列出可用 iOS 模拟器")
    parser.add_argument("--scheme", default=None, help="Xcode Scheme 名称")
    parser.add_argument(
        "--destination",
        default="platform=iOS Simulator,name=iPhone 16",
        help="xcodebuild destination",
    )
    parser.add_argument("--workspace", default=None, help=".xcworkspace 路径")
    parser.add_argument("--project", default=None, help=".xcodeproj 路径")
    parser.add_argument("--result-bundle", default=None, help=".xcresult 输出路径")
    parser.add_argument("--report", default=None, help="JSON 报告输出路径")
    args = parser.parse_args()

    if args.list_simulators:
        payload = list_simulators()
        _write_report(args.report, payload)
        print(json.dumps(payload, ensure_ascii=False, indent=2))
        return 0 if payload["ok"] or payload["skipped"] else 1

    if not args.scheme:
        parser.error("请指定 --scheme 或使用 --list-simulators")

    payload = run_xcodebuild_test(
        scheme=args.scheme,
        destination=args.destination,
        workspace=args.workspace,
        project=args.project,
        result_bundle=args.result_bundle,
    )
    _write_report(args.report, payload)
    print(json.dumps(payload, ensure_ascii=False, indent=2))
    return 0 if payload["ok"] or payload["skipped"] else 1


if __name__ == "__main__":
    sys.exit(main())
