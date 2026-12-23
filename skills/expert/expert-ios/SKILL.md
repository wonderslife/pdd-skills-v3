---
name: expert-ios
description: "iOS 平台开发专家，精通 App/Scene 生命周期、权限申请、Info.plist、PrivacyInfo.xcprivacy 与 SPM 模块化架构。当用户涉及 iOS 原生工程配置、隐私清单、深链或模块拆分时调用。支持中文触发：iOS、Info.plist、PrivacyInfo、SPM、Xcode、深链。"
license: MIT
compatibility: iOS 16+ / Xcode 15+ / SPM
metadata:
  author: "PDD Team"
  version: "3.6.5"
  stack: ["ios", "swift"]
  triggers:
    - "/ios"
    - "iOS"
    - "Info.plist"
    - "PrivacyInfo"
    - "SPM"
    - "Xcode"
    - "Universal Links"
---

# iOS 平台开发专家 / iOS Platform Expert

## 1. 技能概述 / Overview

为 iOS 原生工程提供平台级专家指导：App/Scene 生命周期、系统权限申请、`Info.plist` 与 `PrivacyInfo.xcprivacy` 审查、SPM 多模块架构及深链（Universal Links）。语言并发细节转 `expert-swift`，SwiftUI 界面与状态管理转 `expert-swiftui`。

**核心能力**:
- App / Scene / UIViewController 生命周期与状态恢复
- 系统权限（相机、定位、通知、相册等）申请与降级引导
- `Info.plist` 与 ATS 安全配置审查
- `PrivacyInfo.xcprivacy`（Required Reason API）隐私清单审查
- SPM 模块化架构（依赖方向、Target 拆分、接口下沉）

## 2. 配置与安全审查清单

| # | 检查项 | 判定 |
|---|---|---|
| 1 | 访问敏感权限是否配置 `NS*UsageDescription`？ | 缺失会在运行时直接崩溃，必须补齐清晰文案 |
| 2 | 是否包含 `PrivacyInfo.xcprivacy`？ | 使用 `UserDefaults`/文件时间戳/系统启动时间等 API 时必须声明原因 |
| 3 | `NSAllowsArbitraryLoads` 是否在生产为 `true`？ | 默认拒绝 → 仅允许特定域名例外并说明原因 |
| 4 | 密钥/Token 是否硬编码在源码或 `Info.plist`？ | 一律拒绝 → 走服务端下发或 Keychain 安全存储 |
| 5 | Universal Links 是否配好 Associated Domains？ | 检查 `applinks:` 与服务端 `apple-app-site-association` |

## 3. SPM 模块化架构原则

```
App/                  # 壳工程：App 入口、依赖装配、全局路由注册
Packages/
├─ CoreNetworking/    # 网络层、拦截器、Codable 基础设施
├─ CoreStorage/       # Keychain、SwiftData/持久化
├─ CoreDesign/        # 设计 Token、基础组件
├─ FeatureAuth/       # 登录业务模块（依赖 Core*，禁止互依 Feature*）
└─ FeatureHome/       # 首页业务模块
```

- 依赖单向：`App → Feature* → Core*`，严禁 Feature 之间直接依赖。
- 跨 Feature 跳转通过 `App` 层路由协议或 `CoreNavigation` 协议解耦。
- 存量 CocoaPods 工程在新增依赖时优先评估是否可迁移至 SPM。

## 4. 常用生成模板

### 4.1 最小 `Package.swift` 模块骨架

```swift
// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "FeatureHome",
    platforms: [.iOS(.v16)],
    products: [
        .library(name: "FeatureHome", targets: ["FeatureHome"])
    ],
    dependencies: [
        .package(path: "../CoreNetworking"),
        .package(path: "../CoreDesign")
    ],
    targets: [
        .target(name: "FeatureHome", dependencies: ["CoreNetworking", "CoreDesign"]),
        .testTarget(name: "FeatureHomeTests", dependencies: ["FeatureHome"])
    ]
)
```

## 5. 与其他技能协作

- Swift 并发与可选型治理 → `expert-swift`
- SwiftUI 视图与状态 → `expert-swiftui`
- 测试用例与模拟器验收 → `expert-ios-test`
