# RuoYi 资产管理项目示例（ruoyi-asset-demo）

> 本目录是从真实项目（资产管理与处置系统）中抽离的**示例材料**，供 PDD 技能文档引用对照。
> **不随 npm 分发**（不在 `package.json#files` 白名单内）；技能内的规范文本一律使用通用占位符，
> 需要看真实样例时再参考本目录。

## 来源

- 项目代号：Asset-Management-Platform（若依 / Spring Boot 技术栈）
- 模块编号体系：`ZCCZ-*`（业务模块缩写-序号），功能点编号 `FP-ZCCZ{N}-{NNN}`
- 抽离时间：2026-12（Phase 2 去泄漏整改，详见 `.trae/rules/lessons.md`）

## 模块编号 → 代码路径映射（真实示例）

| 模块编号 | 功能名称 | Maven模块 | 后端包路径 | 前端路径 |
|---------|---------|----------|-----------|---------|
| ZCCZ-1 | 股权转让 | asset-equity | com.example.equity.transfer | equity-transfer |
| ZCCZ-2 | 资产移交 | asset-equity | com.example.equity.transfer | asset-transfer |
| ZCCZ-3 | 企业增资 | asset-equity | com.example.equity.capital | capital-increase |
| ZCCZ-4 | 股权无偿划转 | asset-equity | com.example.equity.allocation | equity-allocation |
| ZCCZ-5 | 资产租赁 | asset-lease | com.example.lease | asset-lease |
| ZCCZ-6 | 企业担保 | asset-guarantee | com.example.guarantee | enterprise-guarantee |
| ZCCZ-7 | 固定资产处置 | asset-disposition | com.example.disposition | fixed-asset-scrap |

完整目录结构与模块复用规则见 [code-structure-example.md](code-structure-example.md)。

## 引用本示例的技能

| 技能 | 引用位置 |
|------|---------|
| pdd-main | `references/code-structure.md`（通用化后的命名规则 + 指向本目录） |
| pdd-task-manager | `references/state-file-format.md`（状态文件示例曾以 ZCCZ-1 为样例，已通用化为 DEMO-1） |
| expert-ruoyi | 历史问题参考（FP-ZCCZ1-001 Code Review 案例） |
