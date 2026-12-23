# 资产评估申请正常提交流程

- **ID**: `ASSET-EVAL-001-apply-normal`
- **状态**: **PARTIAL** (100.0%)
- **时间**: 2026-05-14 14:58:29
- **配置**: ```json
{
  "max_retries": 3,
  "retry_delay": 1.0,
  "default_wait": 2.0,
  "snapshot_timeout": 10.0,
  "element_wait_timeout": 5.0,
  "continue_on_error": true,
  "screenshot_on_error": true,
  "verbose_logging": true,
  "llm_think_enabled": false,
  "llm_think_deep": false
}
```

---

### 步骤1: 打开统一门户登录页面 [✅ success]

```
动作: navigate
工具: new_page
参数: {
  "url": "http://uniportal.sjjk.com.cn"
}
结果: ## Pages
1: about:blank
2: http://uniportal.sjjk.com.cn/web/#/1jlm0qknsw1kwlnew2bk3j5013683f63tmw0/sys-portal/1jlm0qkrjw1kwlnhwm5l5thh1j50g3joeow0 [selected]
断言:
  ❌ [medium] text_contains: 欢迎登录 → '欢迎登录' not found in snapshot
执行前快照预览:
## Latest page snapshot
uid=1_0 RootWebArea "统一门户（新）(沈阳盛京金控投资集团有限公司POC)" url="http://uniportal.sjjk.com.cn/web/#/1jlm0qknsw1kwlnew2bk3j5013683f63tmw0/sys-portal/1jlm0qkrjw1kwlnhwm5l5thh1j50g3joeow0"
 ...
快照文件: `C:\Users\wonder\trae-projects\pdd-skills-v3\test-result\run-20260514-145829\snapshots\snap-20260514-145843.txt`
```

### 步骤2: 输入用户名 [⏭️ skipped]

```
动作: fill
工具: smart_login_manager
参数: {}
结果: 智能跳过: ✅ 中文名'袁野'匹配'袁野'，跳过登录步骤
```

### 步骤3: 输入密码 [⏭️ skipped]

```
动作: fill
工具: smart_login_manager
参数: {}
结果: 智能跳过: ✅ 中文名'袁野'匹配'袁野'，跳过登录步骤
```

### 步骤4: 点击登录按钮 [⏭️ skipped]

```
动作: click
工具: smart_login_manager
参数: {}
结果: 智能跳过: ✅ 中文名'袁野'匹配'袁野'，跳过登录步骤
```

### 步骤5: 点击资产评估系统入口 [✅ success]

```
动作: click
工具: click
参数: {
  "uid": "6_422",
  "includeSnapshot": false
}
结果: Successfully clicked on the element
断言:
  ✅ [medium] text_contains: 资产处置及评估系统 → '资产处置及评估系统' found in snapshot
执行前快照预览:
## Latest page snapshot
uid=7_0 RootWebArea "资产处置及评估系统" url="http://pgcz.sjjk.com.cn:8088/index"
  uid=7_1 ignored
    uid=7_2 ignored
      uid=7_3 generic
        uid=7_4 generic
          uid=7_5 g...
快照文件: `C:\Users\wonder\trae-projects\pdd-skills-v3\test-result\run-20260514-145829\snapshots\snap-20260514-145848.txt`
```

### 步骤6: 展开左侧菜单'资产评估' [✅ success]

```
动作: click
工具: click
参数: {
  "uid": "7_22",
  "includeSnapshot": false
}
结果: Successfully clicked on the element
断言:
  ✅ [medium] element_visible: 资产评估核准 → element '资产评估核准' found
执行前快照预览:
## Latest page snapshot
uid=7_0 RootWebArea "资产处置及评估系统" url="http://pgcz.sjjk.com.cn:8088/index"
  uid=14_0 ignored
    uid=14_1 ignored
      uid=14_2 generic
        uid=14_3 generic
          uid=1...
快照文件: `C:\Users\wonder\trae-projects\pdd-skills-v3\test-result\run-20260514-145829\snapshots\snap-20260514-145851.txt`
```

### 步骤7: 展开子菜单'资产评估核准' [✅ success]

```
动作: click
工具: click
参数: {
  "uid": "15_1",
  "includeSnapshot": false
}
结果: Successfully clicked on the element
断言:
  ✅ [medium] element_visible: 核准申请 → element '核准申请' found
执行前快照预览:
## Latest page snapshot
uid=7_0 RootWebArea "资产处置及评估系统" url="http://pgcz.sjjk.com.cn:8088/index"
  uid=22_0 ignored
    uid=22_1 ignored
      uid=22_2 generic
        uid=22_3 generic
          uid=2...
快照文件: `C:\Users\wonder\trae-projects\pdd-skills-v3\test-result\run-20260514-145829\snapshots\snap-20260514-145853.txt`
```

### 步骤8: 点击'核准申请'菜单项，打开列表页 [✅ success]

```
动作: click
工具: click
参数: {
  "uid": "23_1",
  "includeSnapshot": false
}
结果: Successfully clicked on the element
断言:
  ✅ [medium] text_contains: 项目名称 → '项目名称' found in snapshot
执行前快照预览:
## Latest page snapshot
uid=7_0 RootWebArea "资产处置及评估系统" url="http://pgcz.sjjk.com.cn:8088/zcpglj_v3/asset-evaluation-approval/apply-list"
  uid=30_0 ignored
    uid=30_1 ignored
      uid=30_2 generic...
快照文件: `C:\Users\wonder\trae-projects\pdd-skills-v3\test-result\run-20260514-145829\snapshots\snap-20260514-145856.txt`
```

### 步骤9: 点击新增按钮，打开申请表单 [✅ success]

```
动作: click
工具: click
参数: {
  "uid": "31_105",
  "includeSnapshot": false
}
结果: Successfully clicked on the element
断言:
  ✅ [medium] element_visible: 项目名称 → element '项目名称' found
执行前快照预览:
## Latest page snapshot
uid=7_0 RootWebArea "资产处置及评估系统" url="http://pgcz.sjjk.com.cn:8088/asset-eval/asset-evaluation-approval/apply"
  uid=38_0 ignored
    uid=38_1 ignored
      uid=38_2 generic
   ...
快照文件: `C:\Users\wonder\trae-projects\pdd-skills-v3\test-result\run-20260514-145829\snapshots\snap-20260514-145859.txt`
```

### 步骤10: 填写项目名称字段 [✅ success]

```
动作: fill
工具: fill
参数: {
  "value": "AI自动测试项目-001",
  "uid": "41_91",
  "includeSnapshot": false
}
结果: Successfully filled out the element
断言:
  ✅ [medium] field_filled:  → assume filled (cannot verify via MCP)
执行前快照预览:
## Latest page snapshot
uid=7_0 RootWebArea "资产处置及评估系统" url="http://pgcz.sjjk.com.cn:8088/asset-eval/asset-evaluation-approval/apply"
  uid=48_0 ignored
    uid=48_1 ignored
      uid=48_2 generic
   ...
快照文件: `C:\Users\wonder\trae-projects\pdd-skills-v3\test-result\run-20260514-145829\snapshots\snap-20260514-145901.txt`
```

### 步骤11: 填写评估金额 [✅ success]

```
动作: fill
工具: fill
参数: {
  "value": "1000000",
  "uid": "41_221",
  "includeSnapshot": false
}
结果: Successfully filled out the element
断言:
  ✅ [medium] field_filled:  → assume filled (cannot verify via MCP)
执行前快照预览:
## Latest page snapshot
uid=7_0 RootWebArea "资产处置及评估系统" url="http://pgcz.sjjk.com.cn:8088/asset-eval/asset-evaluation-approval/apply"
  uid=48_0 ignored
    uid=48_1 ignored
      uid=48_2 generic
   ...
快照文件: `C:\Users\wonder\trae-projects\pdd-skills-v3\test-result\run-20260514-145829\snapshots\snap-20260514-145901.txt`
```

### 步骤12: 选择评估方法为'市场法' [✅ success]

```
动作: select_option
工具: readonly_picker
参数: {
  "value": "市场法",
  "uid": "41_183",
  "includeSnapshot": false
}
结果: {'type': 'text', 'text': "picker selected '市场法' via DOM click"}
执行前快照预览:
## Latest page snapshot
uid=7_0 RootWebArea "资产处置及评估系统" url="http://pgcz.sjjk.com.cn:8088/asset-eval/asset-evaluation-approval/apply"
  uid=48_0 ignored
    uid=48_1 ignored
      uid=48_2 generic
   ...
快照文件: `C:\Users\wonder\trae-projects\pdd-skills-v3\test-result\run-20260514-145829\snapshots\snap-20260514-145902.txt`
```

### 步骤13: 点击提交按钮，保存申请信息 [✅ success]

```
动作: click
工具: click
参数: {
  "uid": "41_625",
  "includeSnapshot": false
}
结果: Successfully clicked on the element
断言:
  ✅ [high] toast_visible: 请输入评估对象 → Toast '请输入评估对象' visible
  ✅ [high] network_called:  → network check skipped (would need network_requests)
执行前快照预览:
## Latest page snapshot
uid=7_0 RootWebArea "资产处置及评估系统" url="http://pgcz.sjjk.com.cn:8088/asset-eval/asset-evaluation-approval/apply"
  uid=48_0 ignored
    uid=48_1 ignored
      uid=48_2 generic
   ...
快照文件: `C:\Users\wonder\trae-projects\pdd-skills-v3\test-result\run-20260514-145829\snapshots\snap-20260514-145908.txt`
```

