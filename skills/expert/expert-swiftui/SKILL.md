---
name: expert-swiftui
description: "SwiftUI 界面与状态管理专家，精通 @Observable、@StateObject、NavigationStack、.task 生命周期与重绘性能优化。当用户涉及 SwiftUI 页面开发、状态提升、路由导航或列表性能时调用。支持中文触发：SwiftUI、NavigationStack、Observable、StateObject、重绘。"
license: MIT
compatibility: iOS 16+ / SwiftUI（iOS 17+ 推荐 @Observable）
metadata:
  author: "PDD Team"
  version: "3.7.0"
  stack: ["ios", "swift", "swiftui"]
  triggers:
    - "/swiftui"
    - "SwiftUI"
    - "NavigationStack"
    - "Observable"
    - "StateObject"
    - "ObservedObject"
    - "重绘"
---

# SwiftUI 界面与状态管理专家 / SwiftUI Expert

## 1. 技能概述 / Overview

为 SwiftUI 应用提供状态所有权、导航架构、副作用生命周期与重绘性能指导。并发与模型细节转 `expert-swift`，工程配置与权限隐私转 `expert-ios`。

**核心能力**:
- 状态属性包装器选型：`@State`、`@Binding`、`@StateObject`、`@ObservedObject`、`@Environment`、`@Observable`
- 导航路由：`NavigationStack` + 类型安全 `NavigationPath` + `navigationDestination`
- 生命周期绑定：`.task(id:)` 自动取消异步请求、避免在 `onAppear` 中创建失控 `Task`
- 重绘性能：`Identifiable` 稳定 ID、`LazyVStack`、避免在 `body` 中执行重计算或排序

## 2. 状态所有权审查清单

| # | 场景 | 正确做法 | 常见错误 |
|---|---|---|---|
| 1 | 视图**创建并拥有** `ObservableObject` | `@StateObject private var vm = ...` | ❌ `@ObservedObject var vm = ...`（重绘时重建丢状态） |
| 2 | 父视图**传入** `ObservableObject` | `@ObservedObject var vm: MyVM` | ❌ `@StateObject` 持有外部可变引用 |
| 3 | iOS 17+ 新模块 | `@Observable` + `@State`（所有权） | 无需为每个属性写 `@Published` |
| 4 | 异步数据加载 | `.task(id: query) { await vm.load(query) }` | ❌ 在 `body` 内直接发请求 |
| 5 | 列表渲染 | `ForEach(items)`（元素实现 `Identifiable`） | ❌ `ForEach(items.indices, id: \.self)`（易闪烁崩溃） |

## 3. 常用生成模板

### 3.1 `NavigationStack` + `.task` 列表页骨架

```swift
struct ItemListView: View {
    @State private var viewModel: ItemListViewModel
    @State private var path = NavigationPath()

    init(viewModel: ItemListViewModel) {
        _viewModel = State(initialValue: viewModel)
    }

    var body: some View {
        NavigationStack(path: $path) {
            Group {
                switch viewModel.state {
                case .idle, .loading:
                    ProgressView()
                case .loaded(let items):
                    List(items) { item in
                        NavigationLink(value: item) {
                            Text(item.title)
                        }
                    }
                case .failed(let message):
                    ContentUnavailableView("加载失败", systemImage: "exclamationmark.triangle", description: Text(message))
                }
            }
            .navigationTitle("列表")
            .navigationDestination(for: ItemDTO.self) { item in
                ItemDetailView(item: item)
            }
            .task {
                await viewModel.load()
            }
        }
    }
}
```

## 3.5 UI 生成前置门禁（方向协议）

生成任何 SwiftUI 页面前：

1. 确认 `ui/DESIGN.md` 的 `direction` 4 问已回答（artifact 类型 / 用户与主任务 / 3–5 个形容词 / 反参考）；未回答先提问，不出 UI。
2. 先给 3 个方向（或 hero 单屏方案）并排对比，经确认后再落整页代码。
3. 移动端遵循 Apple HIG：字体用 SF Pro（`.system`）、图标用 SF Symbols（禁止 emoji 当图标）、热区 ≥44pt、尊重 Safe Area 与 Dynamic Type；禁止把 Web 式 hero/汉堡主导航搬进手机（反模式见 `lib/quality/ui-tells/native-mapping/ios.json`）。

## 4. 与其他技能协作

- 并发隔离与 `@MainActor` → `expert-swift`
- 权限、隐私清单、SPM 模块化 → `expert-ios`
- XCUITest 与可访问性标识符（`accessibilityIdentifier`）→ `expert-ios-test`
