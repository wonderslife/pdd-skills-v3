# 代码目录结构（Step 8.1 参考）

> 本文件为 pdd-main 的参考资料，按需加载。约定为**通用规则**；
> 真实项目的完整映射示例（模块编号、Maven 模块、包路径）见仓库
> `examples/ruoyi-asset-demo/`（不随 npm 分发，仅仓库内提供）。

## 重要原则

- **新业务功能应创建独立业务模块**（Maven/Gradle/npm 包均可），不要混入系统管理模块
- 系统管理模块（如 `*-system`、`*-admin`）只放系统相关代码（用户/角色/菜单/权限等），**不放业务代码**
- 业务模块命名按项目约定保持一致（RuoYi 类项目常见 `{project}-{business-domain}`，如 `asset-disposition`、`asset-lease`）

## 模块编号→代码路径映射（通用模板）

| 模块编号 | 功能名称 | 业务模块 | 后端包路径 | 前端路径 |
|---------|---------|----------|-----------|---------|
| `{MODULE}-{N}` | {功能名称} | `{project}-{domain}` | `com.example.{domain}.{feature}` | `{domain}-{feature}` |

新模块编号先登记进该映射表（通常在 PRD/业务分析阶段确定），实现阶段按表落位。

## 后端模块目录结构（RuoYi 类分层，按项目实际调整）

```
{project}-{business-domain}/        # 独立业务模块
├── pom.xml
└── src/main/java/com/example/{module}/
    ├── controller/     # Controllers
    ├── domain/         # Entity classes + vo/
    ├── mapper/         # Mapper interfaces
    ├── service/        # Service interfaces + impl/
    ├── constant/       # Constant classes
    └── util/           # Utility classes
└── src/main/resources/mapper/{module}/  # Mapper XML
```

## 前端目录结构

```
{project}-ui/src/api/{module}/{feature}.js    # API接口
{project}-ui/src/views/{module}/              # 视图页面(camelCase)
    ├── index.vue   # 列表页
    ├── form.vue    # 表单页
    └── detail.vue  # 详情页
```

## 错误示例

❌ 将业务代码放入系统管理模块 | ✅ 创建独立的业务模块
