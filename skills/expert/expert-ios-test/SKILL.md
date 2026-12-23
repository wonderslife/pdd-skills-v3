---
name: expert-ios-test
description: "iOS 测试专家，精通 Swift Testing、XCTest、URLProtocol Mock 与 XCUITest 自动化用例编写。当用户涉及 iOS 单元测试、异步测试、模拟器回归或 UI 自动化测试时调用。支持中文触发：iOS测试、XCTest、XCUITest、SwiftTesting、simctl。"
license: MIT
compatibility: iOS 16+ / Xcode 15+ / Swift Testing (Xcode 16+)
metadata:
  author: "PDD Team"
  version: "3.6.5"
  stack: ["ios", "swift", "testing"]
  triggers:
    - "/ios-test"
    - "iOS测试"
    - "XCTest"
    - "XCUITest"
    - "SwiftTesting"
    - "simctl"
    - "UI测试"
---

# iOS 测试专家 / iOS Test Expert

## 1. 技能概述 / Overview

为 iOS 与 Swift Package 工程提供分层测试指导：单元测试（Swift Testing / XCTest）、网络层隔离（`URLProtocol` / 协议 Mock）与 UI 自动化测试（XCUITest + `simctl`）。

> **跨平台提示**：在 Windows/Linux 上无法执行 `xcodebuild test` 与 `xcrun simctl`，仅可编写测试代码与运行静态审查；实际运行与 `.xcresult` 解析需在 macOS + Xcode 环境执行。

## 2. 测试分层策略

| 层级 | 框架 | 关注点 |
|---|---|---|
| 单元测试 | Swift Testing (`@Test` / `#expect`) 或 XCTest | ViewModel 状态流转、UseCase 业务规则、`Codable` 编解码 |
| 集成测试 | `URLProtocol` Mock / 内存存储 | API Client 路径、Header、错误码映射 |
| UI 自动化 | XCUITest + `accessibilityIdentifier` | 核心路径冒烟、登录与导航链路 |

## 3. 常用生成模板

### 3.1 Swift Testing 异步 ViewModel 测试

```swift
import Testing
@testable import FeatureHome

@MainActor
struct UserDetailViewModelTests {
    @Test("加载成功进入 loaded 状态")
    func loadSuccess() async {
        let repo = MockUserRepository(result: .success(.stub))
        let vm = UserDetailViewModel(repository: repo)

        await vm.load(id: "42")

        guard case .loaded(let user) = vm.state else {
            Issue.record("预期状态为 loaded，实际为 \(vm.state)")
            return
        }
        #expect(user.id == "42")
    }
}
```

### 3.2 XCUITest 稳定性规范

- 所有核心交互控件必须设置稳定的 `.accessibilityIdentifier("login.submitButton")`，严禁依赖本地化文案定位。
- 避免 `sleep(...)`，统一使用 `waitForExistence(timeout:)`。
- 测试前通过 launch arguments（如 `-uiTesting`）注入 Mock 数据，避免真实外网依赖导致抖动。

## 4. macOS 常用命令参考

```bash
# 列出可用模拟器
xcrun simctl list devices available

# 运行单元测试（无签名模拟构建）
xcodebuild test -scheme MyApp -destination 'platform=iOS Simulator,name=iPhone 16' -resultBundlePath ./TestResults.xcresult
```
