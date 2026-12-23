---
name: pdd-vm
description: "PDD Visual Manager 可视化监控技能。当用户需要查看项目状态、启动Dashboard、使用TUI终端界面、监控流水线进度、查看质量评分、导出项目数据时自动触发。支持中文触发：可视化监控、Dashboard、看板、TUI、项目状态、流水线、质量评分、pdd vm。"
license: MIT
compatibility: PDD-Skills v3.0+ 项目
metadata:
  author: "PDD Team"
  version: "3.6.5"
  triggers:
    - "/vm"
    - "/dashboard"
    - "/tui"
    - "可视化监控"
    - "Dashboard"
    - "看板"
    - "TUI"
    - "项目状态"
    - "流水线"
    - "质量评分"
    - "pdd vm"
    - "Web Dashboard"
    - "Terminal TUI"
    - "SSE"
---

# PDD Visual Manager / PDD 可视化监控

## 1. 技能概述 / Overview

### 🇨🇳 定位

PDD Visual Manager (PDD-VM) 提供双形态可视化监控能力，用于监控使用 PDD 方法开发的业务项目的运行状态。

**双形态架构**:
- **Web Dashboard**: 基于 HTML/CSS/JS 的零依赖 SPA，通过浏览器实时查看项目状态
- **Terminal TUI**: 基于 Node.js ANSI 的终端 UI，适合 SSH 远程场景

**核心能力**:
- Pipeline 流水线视图 — 展示 PDD 开发流水线各阶段状态和进度
- Kanban 看板视图 — 以看板形式展示功能点的开发状态
- Quality 质量视图 — 多维度展示代码质量指标（五维评分雷达图）
- System 系统视图 — 监控系统运行状态和资源使用
- SSE 实时推送 — Server-Sent Events 实时数据更新
- 数据导出 — 支持 CSV/JSON 格式导出

## 2. CLI 命令 / CLI Commands

### Web Dashboard

```bash
pdd dashboard                    # 启动 Dashboard (默认 http://localhost:3001)
pdd dashboard -p 8080            # 自定义端口
pdd dashboard --no-open          # 不自动打开浏览器
```

### Terminal TUI

```bash
pdd tui                          # 启动 TUI
pdd tui --refresh 3              # 自定义刷新间隔(秒)
```

### VM 数据查询

```bash
pdd vm status                    # 项目状态摘要 (JSON 格式)
pdd vm features                  # 功能点列表 (含状态)
pdd vm features --status done    # 筛选已完成功能点
pdd vm export --format csv       # 导出为 CSV
pdd vm export --format json      # 导出为 JSON
pdd vm export -o report.csv      # 导出到指定文件
```

## 3. TUI 快捷键 / TUI Keyboard Shortcuts

| 按键 | 功能 | 适用场景 |
|------|------|----------|
| `Tab` | 切换到下一个屏幕 | 所有屏幕 |
| `q` / `Ctrl+C` | 退出 TUI | 所有屏幕 |
| `r` / `F5` | 强制刷新当前屏幕 | 所有屏幕 |
| `p` | 暂停/恢复自动刷新 | 所有屏幕 |
| `j` / `↓` | 向下选择 | 列表/表格 |
| `k` / `↑` | 向上选择 | 列表/表格 |
| `Enter` | 查看选中项详情 | 列表/表格 |
| `Esc` | 返回上一级 | 详情 overlay |
| `?` | 显示帮助信息 | 所有屏幕 |
| `1`-`4` | 直接跳转到指定屏幕 | 所有屏幕 |

## 4. 数据模型 / Data Model

```
Project (业务项目)
├── metadata (元数据: name, version, createdAt, updatedAt)
├── features (功能点列表: id, name, status, priority, metrics)
├── pipeline (流水线状态: phase, progress, stages[])
├── quality (质量指标: overallScore, dimensions, rulesViolated[])
└── system (系统状态: apiStatus, cacheHitRate, tokenUsage, errors[])
```

功能点状态流转: `backlog → analysis → design → implement → review → verify → done`

## 5. 配置项 / Configuration

| 配置项 | 默认值 | 说明 |
|--------|--------|------|
| vm.port | 3001 | Dashboard 端口 |
| vm.refreshInterval | 30 | Dashboard 刷新间隔(秒) |
| vm.theme | light | 主题 light/dark |
| vm.autoOpen | true | 自动打开浏览器 |
| vm.maxSSEConnections | 100 | 最大SSE连接数 |
| vm.tuiRefreshInterval | 5 | TUI 刷新间隔(秒) |

## 6. 重要说明 / Important Notes

> PDD Visual Manager 用于可视化监控使用 PDD 方法开发的**业务项目**的运行状态，而非管理 PDD-Skills 自身的开发任务。

Web Dashboard 和 Terminal TUI 共享同一数据模型和 API 层，可根据使用场景自由切换。

## Iron Law / 核心铁律

1. **真实数据源**: 展示数据必须来自 provider/状态文件的真实读取结果，不得用 mock 数据冒充真实项目状态（示例数据必须显式标注为模拟）。
2. **监控只读**: VM 是只读监控面，不写项目状态文件、不改业务数据；状态变更只能由各阶段技能落盘。
3. **缺失显式化**: 数据缺失必须显示"缺失/未采集"，不得静默渲染 0 或空表误导判断。

## Rationalization Table / 合理化防御表

| 陷阱 | 正确做法 |
|------|---------|
| "演示时用假数据好看" | 示例数据显式标注"模拟"，不与真实状态混排 |
| "接口失败就显示 0 吧" | 失败/缺失显示为缺失态，0 是一个真实值不是兜底值 |
| "顺手把状态文件修一下" | VM 只读，状态修复交回对应阶段技能 |
| "刷新慢就多轮询几次" | 遵循配置的刷新间隔，轮询风暴会拖慢被监控项目 |

## Red Flags / 三层防御体系

### Layer 1: 输入防护
- 状态文件不存在或格式损坏 → 🟡 WARN → 显示初始化引导，不伪造空面板
- 非本项目目录启动 VM → 🔴 CRITICAL → 终止并提示先执行 pdd init

### Layer 2: 执行防护
- provider 读取异常被 try/catch 吞掉后渲染旧数据 → 🟡 WARN → 显式标注数据时间戳与失效态
- 界面层内置真实业务数据 → 🔴 CRITICAL → 全部改为 provider 数据源

### Layer 3: 输出防护
- 面板出现无法溯源的数字 → 🔴 CRITICAL → 逐项核对数据源后重新渲染
- 导出数据与面板展示不一致 → 🔴 CRITICAL → 修复同源后再交付导出
