# 独立复审模板（去 AI 味 / 冷评审）

> 使用方式：由未参与实现的 reviewer（或新上下文 Agent）独立填写，归档到 `ui/evidence/review.md`。
> 判定原则：只认证据（file:line、截图、扫描结果），不认「感觉还行」。

## 1. 基础信息

| 项 | 内容 |
|----|------|
| 被审页面 / 范围 | |
| DESIGN.md（含 direction） | |
| 复审人 / 日期 | |
| 复审方式 | 独立新上下文 / 遮 logo 冷评审（3 人 ≥2 人通过） |

## 2. 确定性扫描结果

| 项 | 结果 | 证据 |
|----|------|------|
| Tell Score（目标 ≥85） | | `audit-ui.js --readonly` |
| P0 违例（目标 0） | | `ci-eval-gate.js --ui-dir` |
| P1 违例（目标 ≤3/页且全部有豁免理由） | | `audit-ui.js` exempted 列表 |
| 对比度达标率（目标 100%） | | `--contrast` / 证据包 |
| 热区达标率（Web 24px / Android 48dp / iOS 44pt） | | ui-tells + 渲染证据 |
| 三端 token parity（目标 100%） | | `ui-parity-check.js` |
| 三端一致率（目标 ≥95%） | | `ui-parity-check.js` |
| 四态覆盖（normal/loading/empty/error） | | 原型 / 代码扫描 |

## 3. 遮 logo 冷评审

- [ ] 遮住品牌标识后，界面仍能被识别为「这个产品」而非任意 AI 模板
- [ ] 签名动作在全项目唯一且可被记住
- [ ] 无紫蓝渐变 / Inter 默认 / emoji 图标 / 卡片套卡片 / 居中 hero+三卡片 / 空洞文案（中英）/ 装饰性编号 / 二阶默认组合（或均有豁免记录）

## 4. 诚实性与渲染证据

- [ ] 无假 KPI、假 testimonial、假状态点、未接线表单
- [ ] 三端断点截图（320/768/1440/1920 + iOS 390×844 + Android 412×915）齐全
- [ ] 200% 缩放无裁切、无横向溢出
- [ ] 键盘焦点顺序合理且焦点可见
- [ ] before/after 接线保真：链接 / 字段 / handler 丢失数 = 0（`ui-evidence.js --before/--kept`）

## 5. 结论

- 结论：`passed` / `rejected` / `conditional`
- 必改项（编号 + 责任人）：
- 豁免记录（规则编号 + 理由）：
