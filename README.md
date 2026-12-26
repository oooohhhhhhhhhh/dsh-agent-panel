# 模型面板（`@local/dsh-agent-panel`）
让智能体通过 `panel_render` 工具控制会话**右侧栏**中的一块只读面板：由模型决定**是否显示**以及**显示什么**内容。面板内容随会话日志保存，刷新页面、重新打开或 fork 会话后都能恢复。
## 终端用户怎么看
- 打开任意会话后，右侧栏的“添加标签”引导页里会出现 **模型面板** 入口。
- 当智能体调用 `panel_render` 展示内容时，面板标签会自动在右侧栏打开；模型调用 `hide` 时会一并关闭。
- 面板内容只读，用户不需要操作；要更新内容时由智能体再次调用工具整体替换。
## 模型怎么用
工具名：`panel_render`
| 参数 | 说明 |
| --- | --- |
| `action` | 必填，`show` 或 `hide`。`show` 整体替换面板并打开右侧栏；`hide` 隐藏面板并关闭其标签。 |
| `title` | 可选标题（≤120 字符），`null` 或省略表示无标题。 |
| `blocks` | `action=show` 时必填：按顺序渲染的内容区块数组（≤40 个）。 |
支持的区块（`type` 字段区分）：
| `type` | 字段 |
| --- | --- |
| `text` | `text` |
| `heading` | `text`，`level` 为 2 或 3 |
| `list` | `items: string[]`，`ordered?: boolean` |
| `table` | `columns: string[]`，`rows: string[][]`（每行列数必须与列数一致），`caption?` |
| `note` | `text`，`tone` 为 `info` / `success` / `warning` / `error`，`title?` |
| `progress` | `label`，`value` 为 0–1 的小数，`detail?` |
| `checklist` | `items: { text, done? }[]` |
| `metrics` | `items: { label, value, detail? }[]` |
| `code` | `code`，`language?` |
| `divider` | 无 |
## 状态与持久化
- 使用会话投影 `agentPanel`：从已提交会话日志里的工具结果 `presentationMeta`（`{ kind: 'agent-panel', view }`）折叠出当前面板。
- 面板隐藏时为 `null`；显示时为 `{ title, blocks, updatedAt }`。
- 投影 `summary: false`：不进入会话列表摘要，只在打开会话时读取完整值。
- 不额外写存储；卸载插件后投影与工具一并移除，已写进日志的数据不会破坏会话。
## 限制
- 面板中的区块都是只读展示，用户不能在面板内勾选、编辑或点击回传。
- 窄窗口（宽度 ≤768px）下右侧栏会进入全屏模式，模型触发的 `show` 不会自动打开面板，以免遮挡对话；仍可从右侧栏引导页手动打开。
- 隐藏面板会关闭该会话中所有 `agent-panel` 标签页；重新 `show` 会再次打开。
