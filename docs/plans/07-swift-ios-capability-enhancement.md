# pdd-skills-v3 Swift / iOS 原生 App 开发能力增强方案

> 版本：v1.0 | 日期：2026-12-22 | 状态：待评审
> 目标版本：pdd-skills-v3 3.6.0
> 参考样板：[04-kotlin-android-capability-enhancement.md](./04-kotlin-android-capability-enhancement.md)

---

## 1. 背景与目标

### 1.1 现状分析

pdd-skills-v3 已在 v3.4.0 中落地了 Kotlin 原生 Android 开发支持（`skills/expert/expert-{kotlin,android,jetpack,android-test}`、`lib/android/*`、`lib/plugin/android-toolchain`、`lib/project-type/detector.js`、`scripts/linter/run-linters.js`、`tests/framework/android_run.py`），但在 **Swift / iOS 原生 App** 方向仍为空白：

| 层 | 现状 | 缺口 |
|---|---|---|
| 技能层 | 无 Swift / iOS / SwiftUI / iOS 测试专家技能 | 缺失 `expert-swift` / `expert-ios` / `expert-swiftui` / `expert-ios-test` |
| 编排层 | `pdd-main/SKILL.md` 与 `references/sub-skills.md` 仅列举后端/Vue3 专家（连 Android 专家也尚未纳入路由表） | 缺失基于工程探测的移动端专家动态路由 |
| 能力适配层 | 仅存在 `lib/android/` | 缺失 `lib/ios/`（解析、体检、生命周期审查、契约桥接） |
| 工程探测 | `lib/project-type/detector.js` 仅覆盖 Java/Vue/Android | 无法识别 `Package.swift` / `*.xcodeproj` / `*.xcworkspace` |
| 质量门禁 | `scripts/linter/run-linters.js` 无 Swift/iOS runner | 缺失 `swiftlint` / `swift-format` 集成 |
| 工具链插件 | 仅存在 `lib/plugin/android-toolchain` | 缺失 `lib/plugin/ios-toolchain` |
| 测试框架 | 仅存在 Web UI 与 ADB 测试执行器 | 缺失 macOS `simctl` / `xcodebuild test` 执行器 |

### 1.2 目标

在不破坏现有 Java/RuoYi、Vue3 与 Kotlin/Android 链路的前提下，对称补齐 **Swift / iOS 原生 App 开发全链路能力**：

- Swift 5.9+ / 6.0 语法与现代并发（`async/await`、`actor`、`Sendable`）
- SwiftUI（主）与 UIKit 生命周期、状态管理与内存安全审查
- SPM（`Package.swift`）与 Xcode 工程体检、`Info.plist` / `PrivacyInfo.xcprivacy` 审查
- OpenAPI / 后端契约 → Swift `Codable` DTO 与 `URLSession` async API Client 生成
- `pdd-main` 技术栈感知路由与确定性技能调用保障

### 1.3 设计原则

1. **零侵入**：现有 Java/Vue3/Android 规则语义不变，iOS 规则追加在后。
2. **对称复用**：严格对齐 `lib/android/` 与 `expert-android*` 的接口与目录结构。
3. **跨平台优先**：静态能力（技能、解析器、契约生成、静态体检、Linter 报告解析）在 Windows/Linux/macOS 离线可用；动态能力（`xcodebuild` / `simctl` / XCUITest）仅在 macOS 激活并优雅降级。
4. **渐进落地**：分 4 阶段交付，每阶段可独立验收。

---

## 2. 总体架构（对标现有 Android 支持）

```
┌─────────────────────────────────────────────────────────┐
│  编排层（Orchestration）                                  │
│  └─ skills/core/pdd-main（技术栈感知 + 移动端专家动态路由） │
├─────────────────────────────────────────────────────────┤
│  技能层（Skills）                                          │
│  ├─ skills/expert/expert-swift      （Swift 语言/并发）    │
│  ├─ skills/expert/expert-ios        （iOS 平台/权限/隐私）  │
│  ├─ skills/expert/expert-swiftui    （SwiftUI/状态/路由）  │
│  └─ skills/expert/expert-ios-test   （Testing/XCUITest） │
├─────────────────────────────────────────────────────────┤
│  能力适配层（新增 lib/ios/）                               │
│  ├─ swift-parser       Swift 源码轻量解析                  │
│  ├─ project-inspector  SPM/Xcode/Plist/Privacy 体检       │
│  ├─ lifecycle-analyzer 页面/路由扫描 + 安全反模式审查       │
│  └─ contract-bridge    OpenAPI/契约 → Codable + API Client│
├─────────────────────────────────────────────────────────┤
│  核心框架层（扩展点改造，向后兼容）                         │
│  ├─ lib/project-type/detector.js  追加 iOS/Swift 探测规则  │
│  ├─ scripts/linter/run-linters.js 注册 swiftlint/format   │
│  ├─ bin/pdd.js                    探测提示 + 契约生成接入  │
│  ├─ lib/plugin/ios-toolchain      Xcode/SPM/simctl 插件   │
│  └─ tests/framework/ios_run.py    macOS 模拟器测试执行器   │
├─────────────────────────────────────────────────────────┤
│  外部工具链（可选，按平台启用）                             │
│  Swift / SwiftLint / swift-format / Xcode / xcrun simctl │
└─────────────────────────────────────────────────────────┘
```

### 2.1 工程类型探测规则（`lib/project-type/detector.js`）

追加在 Java/Vue/Android 规则之后：

| 信号文件 | 判定结果 |
|---|---|
| `Package.swift`（无 `.xcodeproj`/`.xcworkspace`） | `swift-package` |
| `*.xcodeproj` 或 `*.xcworkspace` + 含 `import SwiftUI` | `ios-swiftui` |
| `*.xcodeproj` 或 `*.xcworkspace` + 含 `import UIKit`（无 SwiftUI 入口） | `ios-uikit` |
| `*.xcodeproj` 或 `*.xcworkspace`（兜底） | `ios-swift` |
| `Podfile` | 附加信号 `cocoapods: true`（提示迁移 SPM） |
| 后端目录 + iOS 子目录 | `mixed`（输出 `iosRoot`） |

---

## 3. 能力边界（明确不做什么）

- ❌ Objective-C 深度改造与混编自动重构
- ❌ Flutter / React Native / Kotlin Multiplatform（KMP）跨端
- ❌ watchOS / tvOS / visionOS 专属 UI 适配
- ❌ 自动证书签名、Fastlane / App Store Connect 发布流水线

---

## 4. `pdd-main` 路由与确定性技能调用设计

### 4.1 `pdd-main` 是否需要区分 Android / iOS 并做专项调用？

**需要**，但应采用**“探测驱动的轻量路由表”**，而非把平台实现细节硬编码进 `pdd-main`：

- 现状：`skills/core/pdd-main/SKILL.md`（Step 2-3）和 `references/sub-skills.md` 仍只列举后端/Vue3 专家，尚未纳入 Android（及未来的 iOS）专家。
- 改造方式：在 `pdd-main` 的 Step 2-3 增加“先探测技术栈（`detector.js`），再按平台绑定专家栈与门禁工具链”的规则，并持久化到 `.pdd-state.json` 的 `platformStack` 字段：

| 探测类型 / 显式指定 | 绑定专家技能栈 | 配套静态检查 / 工具链 |
|---|---|---|
| `android-*` | `expert-kotlin`, `expert-android`, `expert-jetpack`, `expert-android-test` | `detekt`, `ktlint`, `android-lint` |
| `ios-*` / `swift-package` | `expert-swift`, `expert-ios`, `expert-swiftui`, `expert-ios-test` | `swiftlint`, `swift-format`, `project-inspector` |
| `mixed`（双端或前后端+移动端） | 按模块路径分别绑定对应栈，避免跨端误调 | 按子目录分别触发 |

### 4.2 如何保证要求的技能被“确定调用”？

仅靠 LLM 语义匹配 `description` 无法做到 100% 确定调用，应采用 **4 层确定性保障**：

1. **显式触发词 + `pdd cso` 校验**：每个新技能在 `_meta.json` 和 `SKILL.md` frontmatter 中定义无歧义、高区分度触发词（如 `/swift`、`/ios`、`/swiftui`），避免与通用词（`fix`/`check`/`test`）冲突。
2. **`pdd-main` 状态持久化与强制委派清单**：Step 2-3 确定的 `activeExperts` 写入 `.pdd-state.json`；Step 9 每个功能点实现/审查/验证前，先读取 `activeExperts` 显式列出必调子技能，并在 `Red Flags` 中把“命中平台栈但未加载对应专家”标记为阻断/警告。
3. **工具层硬门禁兜底（不依赖 LLM 自觉）**：`lib/project-type/detector.js`、`lib/ios/lifecycle-analyzer`、`scripts/linter/run-linters.js` 与 `pdd verify` 在 CLI/hook 层自动执行。即使 AI 遗漏某个专家检查项，硬门禁也会给出确定的失败或 `skipped`（跳过≠通过）。
4. **用户侧确定性唤起**：在提示词中直接点名技能（如“使用 `expert-swift` 和 `expert-swiftui` 实现……”或使用 `/ios`、`/swiftui`），可绕过语义路由歧义。

---

## 5. 分阶段实施计划

### Phase 1：工程探测、`pdd-main` 路由与技能层（跨平台离线可完成）

1. 扩展 `lib/project-type/detector.js`，追加 iOS/Swift 探测规则。
2. 新增 4 个双语专家技能（含 `SKILL.md` + `_meta.json`）：
   - `skills/expert/expert-swift`：并发审查清单（`Task.detached`、`@MainActor`、`Sendable`、取消检查、`!` 强解包反模式）、值/引用类型选型。
   - `skills/expert/expert-ios`：App/Scene 生命周期、权限申请与 `Info.plist` 文案、`PrivacyInfo.xcprivacy` 隐私清单、SPM 模块化与 Universal Links。
   - `skills/expert/expert-swiftui`：`@Observable` vs `ObservableObject`、`@StateObject` vs `@ObservedObject`、`NavigationStack`、`.task` 绑定、列表 `Identifiable` 与重绘优化。
   - `skills/expert/expert-ios-test`：Swift Testing / XCTest 模板、`URLProtocol` Mock、XCUITest 选择器规范。
3. 更新 `skills/core/pdd-main/SKILL.md` 与 `skills/core/pdd-main/references/sub-skills.md`，补齐 **Android + iOS** 双端专家路由表。
4. 运行 `pdd i18n`、`pdd cso`、`pdd eval` 校验。

### Phase 2：能力适配层 `lib/ios/`（纯 Node.js 静态解析）

1. `lib/ios/swift-parser/index.js`（对标 `lib/android/kotlin-parser/index.js`）
   - 正则 + 括号匹配轻量解析（后续可替换为 `tree-sitter-swift`）。
   - 提取 `import`、`struct`/`class`/`actor`/`enum`/`protocol`、函数（`async`/`throws`、是否 `View.body`）、圈复杂度。
2. `lib/ios/project-inspector/index.js`（对标 `lib/android/gradle-inspector/index.js`）
   - 静态解析 `Package.swift`、`.xcodeproj/project.pbxproj`、`Info.plist`、`PrivacyInfo.xcprivacy`。
   - `diagnose(model)` 输出缺失隐私清单、Deployment Target 不一致、ATS 例外、循环依赖风险等体检项。
3. `lib/ios/lifecycle-analyzer/index.js`（对标 `lib/android/lifecycle-analyzer/index.js`）
   - `scanRoutes(rootDir)`：扫描 `View` 入口、`UIViewController` 子类、`NavigationStack`/`navigationDestination` 路由。
   - `audit(rootDir)`：检测 `FORCE_UNWRAP`、闭包强引用 `self` 风险、`TASK_DETACHED`、非 `@MainActor` UI 更新、`OBSERVED_OBJECT_INIT` 误用等反模式。
4. `lib/ios/contract-bridge/index.js`（对标 `lib/android/contract-bridge/index.js`）
   - 基于 OpenAPI / `contract-discovery` 生成 Swift `Codable` + `Sendable` struct（自动生成 `CodingKeys`）及 `async throws` API Client / Protocol 骨架。

### Phase 3：CLI、Linter、插件与 Bug 模式库接入

1. `bin/pdd.js`：增加 `ios-*` / `mixed` 探测提示与 Swift 契约生成分支。
2. `scripts/linter/run-linters.js`：注册 `ios` 类型（`swiftlint`、`swift-format`）；工具未安装时标记 `skipped`（遵守“跳过≠通过”规则）。
3. `lib/plugin/ios-toolchain/`：挂载 `pre-verify` / `post-generate` 钩子，封装工程体检与 macOS 工具链发现。
4. `config/bug-patterns.yaml`：补充典型 Swift/iOS Bug 模式。

### Phase 4：macOS 测试执行器与端到端验收

1. `tests/framework/ios_run.py` / `simctl_executor.py`：在 macOS 上支持 `xcrun simctl` 启动/安装与 `xcodebuild test` + `.xcresult` 摘要解析；非 macOS 环境清晰提示并降级为静态验收。
2. 构建最小 SwiftUI + SPM 测试夹具（预埋 `force unwrap`、`Task.detached`、`@ObservedObject` 误初始化、缺少 `PrivacyInfo.xcprivacy` 等反模式），完成端到端验收。
3. 同步更新 `README.md` 与 `package.json` 的技能数量与能力描述。

---

## 6. 风险与对策

| 风险 | 影响 | 对策 |
|---|---|---|
| 当前开发机为 Windows，无 Xcode/Simulator | 无法在本地运行 `xcodebuild` 与 `simctl` | 所有静态能力用纯 Node.js 实现并跨平台验收；动态测试路径在 macOS CI 或 Mac 开发机验证 |
| `.xcodeproj/project.pbxproj` 格式复杂 | 解析易脆弱 | 只提取关键构建设置与 Deployment Target，不引入重型依赖；优先支持声明式 `Package.swift` |
| 混合工程中误调错误平台专家 | 产出不符合目标平台规范的代码 | 由 `detector.js` 按子目录判定并写入 `.pdd-state.json`，`pdd-main` 严格按模块绑定 `activeExperts` |
