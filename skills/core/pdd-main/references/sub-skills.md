# 子技能清单（Sub-Skill List）

> 本文件为 pdd-main 的参考资料，按需加载。核心链：pdd-ba→pdd-extract-features→pdd-generate-spec→pdd-implement-feature→pdd-code-reviewer→pdd-verify-feature。

| 技能名称 | 描述 | 输入 | 输出 | 触发时机 |
|---------|------|------|------|---------|
| **pdd-ba** | 业务分析，使用专业方法论进行需求推导 | PRD文档路径 | 业务分析报告 | 流程开始时 |
| **pdd-extract-features** | 从PRD中提取功能点矩阵 | PRD文档路径 | feature-matrix.md | 业务分析完成后 |
| **pdd-generate-spec** | 生成开发规格 | 功能点矩阵 | spec.md, checklist.md | 功能确认后 |
| **pdd-implement-feature** | 实现功能代码 | 开发规格 | 代码文件 | 规格确认后 |
| **pdd-code-reviewer** | 代码审查，验证实现符合规格 | 代码+规格 | 审查报告 | 代码实现后 |
| **pdd-verify-feature** | 验证功能实现 | 代码+验收标准 | 验收报告 | 代码审查后 |
| **pdd-doc-change** | 文档变更管理 | 变更需求 | 更新后的文档 | 需求变更时 |
| **system-architect** | 系统架构咨询 | 架构需求 | 架构方案 | 按需触发 |
| **software-architect** | 软件架构咨询 | 模块需求 | 模块设计 | 按需触发 |
| **software-engineer** | 代码实现和测试 | 规格文档 | 代码文件 | 实现阶段 |
| **expert-ruoyi** | RuoYi框架专家咨询 | 技术问题 | 解决方案 | 按需触发 |
| **expert-activiti** | Activiti工作流专家 | 流程问题 | 解决方案 | 按需触发 |
| **expert-mysql** | MySQL数据库专家 | SQL/结构问题 | 优化建议 | 按需触发 |
| **expert-code-quality** | 代码质量专家 | 代码片段 | 重构计划 | 按需触发 |
| **expert-bug-fixer** | Bug修复/维护模式 | Bug描述 | 修复代码+发布单 | 维护模式 |
| **expert-springcloud** | 微服务专家 | 技术问题 | 解决方案 | 按需触发 |
| **expert-vue3** | Vue3前端专家 | 技术问题 | 解决方案 | 按需触发 |
| **expert-kotlin** | Kotlin语言/协程/Flow专家 | 代码/并发问题 | 审查与模板 | Android/Kotlin工程 |
| **expert-android** | Android平台/生命周期/组件化专家 | 平台/配置问题 | 审查与架构方案 | Android工程 |
| **expert-jetpack** | Jetpack与Compose专家 | UI/状态/架构问题 | 最佳实践与模板 | Android/Compose工程 |
| **expert-android-test** | Android测试专家 | 测试需求 | 测试用例/ADB脚本 | Android工程验证阶段 |
| **expert-swift** | Swift语言/并发/Sendable专家 | 代码/并发问题 | 审查与模板 | iOS/Swift工程 |
| **expert-ios** | iOS平台/权限/隐私清单/SPM专家 | 平台/配置问题 | 审查与架构方案 | iOS工程 |
| **expert-swiftui** | SwiftUI状态/导航/重绘专家 | UI/状态/路由问题 | 最佳实践与模板 | iOS/SwiftUI工程 |
| **expert-ios-test** | iOS测试专家(Swift Testing/XCTest/XCUITest) | 测试需求 | 测试用例/命令模板 | iOS工程验证阶段 |
| **pdd-ui-tokens** | 跨端Design Token转译(Web/Android/iOS) | ui/DESIGN.md | tokens.css/DesignTokens.kt/swift | 设计规范确认后 |
| **pdd-ui-prototype** | 三端可交互HTML原型预览生成 | PRD+ui/DESIGN.md | ui/prototypes/*.html | 实现前人工审核 |
| **expert-ui-review** | 跨端UI视觉与规范审查专家 | Web/iOS/Android源码 | 审查报告/对比度结论 | UI实现后 |