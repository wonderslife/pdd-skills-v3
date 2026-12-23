---
name: expert-swift
description: "Swift 语言专家，精通 async/await、actor 隔离、Sendable、结构化并发与值类型建模。当用户涉及 Swift 语法特性、Swift 6 并发安全、可选型治理或协议面向编程时调用。支持中文触发：Swift、async/await、actor、Sendable、并发安全。"
license: MIT
compatibility: Swift 5.9+ / 6.0，iOS 与 Swift Package 目标
metadata:
  author: "PDD Team"
  version: "3.6.5"
  stack: ["swift"]
  triggers:
    - "/swift"
    - "Swift"
    - "async/await"
    - "actor"
    - "Sendable"
    - "结构化并发"
    - "可选型"
---

# Swift 语言开发专家 / Swift Language Expert

## 1. 技能概述 / Overview

为 Swift 与 iOS 工程提供语言级专家指导，重点覆盖 Swift 5.9+/6.0 结构化并发、`actor` 与 `Sendable` 隔离、可选型安全与内存管理。本技能与 `expert-ios`（平台基础）、`expert-swiftui`（界面框架）及 `expert-ios-test`（测试）互补。

**核心能力**:
- 并发安全：`async/await`、`Task` 生命周期、`TaskGroup`、`actor` 重入风险、`@MainActor` 隔离
- 数据竞争防护：`Sendable` 合规、值类型优先、非隔离边界处理
- 可选型治理：杜绝生产代码强解包 `!` 与隐式解包 `T!`
- 内存管理：闭包 `[weak self]`、避免委托强引用循环

## 2. Swift 并发审查清单

| # | 检查项 | 判定 |
|---|---|---|
| 1 | 是否滥用 `Task.detached`？ | 默认拒绝 → 优先结构化 `Task { ... }` / `.task` / `async let` |
| 2 | UI 状态更新是否隔离在 `@MainActor`？ | 非主线程更新 UI/状态 → 必须标注 `@MainActor` |
| 3 | 长耗时循环/重试是否检查取消？ | 缺 `try Task.checkCancellation()` 或 `Task.isCancelled` → 指出 |
| 4 | 跨隔离域传递可变引用类型？ | 非 `Sendable` class 跨任务传递 → 改为 `struct` 或 `actor` |
| 5 | `actor` 内 `await` 后是否重读可变状态？ | 警惕 actor reentrancy（重入导致状态漂移） |
| 6 | 逃逸闭包是否捕获 `self`？ | 长期持有的回调缺 `[weak self]` → 指出泄漏风险 |

## 3. 可选型与错误治理反模式

1. `!` 强解包：生产代码一律禁止（仅限测试断言或静态已证非空场景），改用 `guard let` / `if let` / `??`。
2. `try!`：禁止用于网络/磁盘/JSON 解析，统一 `do/catch` 或向上 `throws`。
3. `as!` 强制转型：改用 `as?` 并处理失败分支。
4. 错误吞没：避免无日志的 `try?`，至少保留上下文或结构化错误枚举。

## 4. 常用生成模板

### 4.1 安全的并发数据仓库

```swift
protocol UserRepository: Sendable {
    func fetchUser(id: String) async throws -> UserDTO
}

struct DefaultUserRepository: UserRepository {
    private let client: APIClient

    func fetchUser(id: String) async throws -> UserDTO {
        try Task.checkCancellation()
        return try await client.get("/users/\(id)")
    }
}
```

### 4.2 `@MainActor` ViewModel 骨架（Swift 5.9+ `@Observable`）

```swift
@MainActor
@Observable
final class UserDetailViewModel {
    enum State: Sendable {
        case idle, loading, loaded(UserDTO), failed(String)
    }

    private(set) var state: State = .idle
    private let repository: any UserRepository

    init(repository: any UserRepository) {
        self.repository = repository
    }

    func load(id: String) async {
        state = .loading
        do {
            state = .loaded(try await repository.fetchUser(id: id))
        } catch is CancellationError {
            state = .idle
        } catch {
            state = .failed(error.localizedDescription)
        }
    }
}
```

## 5. 与其他技能协作

- 权限、隐私清单、`Info.plist` 与 SPM 模块化 → `expert-ios`
- SwiftUI 状态管理、导航与重绘优化 → `expert-swiftui`
- Swift Testing / XCTest / XCUITest → `expert-ios-test`
