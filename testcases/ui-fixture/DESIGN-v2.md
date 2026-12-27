---
version: 2
direction:
  artifact_type: "saas-dashboard"
  audience: "企业财务分析师"
  adjectives: ["克制", "可信", "高密度"]
  essence: "安静的专业工具"
  signature_move: "等宽数字栏 + 极细分隔线"
  anti_references: ["不要像营销落地页", "不要 Notion 风"]
platforms: [web, android, ios]
colors:
  primary: "#165DFF"
  canvas: "#F5F7FA"
  surface-1: "#FFFFFF"
  hairline: "#E5E6EB"
  ink: "#1D2129"
  ink-subtle: "#4E5969"
  state-approved: "#00B42A"
  state-rejected: "#F53F3F"
colors-dark:
  primary: "#4C8DFF"
  canvas: "#0E1116"
  surface-1: "#161B22"
  hairline: "#2A3038"
  ink: "#E6EDF3"
  ink-subtle: "#8B949E"
  state-approved: "#3FB950"
  state-rejected: "#F85149"
typography:
  display:
    size: 32px
    lineHeight: 40px
    weight: 700
    family: "Satoshi, 'PingFang SC', sans-serif"
  body:
    size: 14px
    lineHeight: 22px
    weight: 400
    family: "Source Han Sans, 'PingFang SC', sans-serif"
spacing:
  sm: 8px
  md: 12px
  lg: 16px
rounded:
  sm: 4px
  md: 8px
motion:
  duration-fast: 120ms
  duration-base: 200ms
  ease-out: "cubic-bezier(0.16, 1, 0.3, 1)"
elevation:
  none: none
  sm: "0 1px 2px rgba(15, 23, 42, 0.08)"
components:
  button-primary:
    background: "{colors.primary}"
    color: "{colors.surface-1}"
    radius: "{rounded.sm}"
    spacing: "{spacing.md}"
---
# 订单系统设计规范（Schema v2 样例）

状态图标：● 已通过 ◔ 处理中 ⚠ 已驳回
