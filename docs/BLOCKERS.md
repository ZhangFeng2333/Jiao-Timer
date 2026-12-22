# Blockers

## 1. 缺 Timer Plus 实机参考截图（影响 UI 高保真验收）

需要用户提供（本机 App 截图即可）：

1. 首页 / 方案列表
2. 新建方案（New Workout）
3. 训练执行：Preparation、Work、Rest、Cycle Rest、Cooldown
4. 暂停（Paused）、完成（Completed）
5. 设置页面
6. （可选）编辑页面、历史/日志页面

影响：`docs/DESIGN_TOKENS.md` 中 cycle-rest / cooldown / warmup / overlay / 徽章对比色
为占位值，标记「待采集」；无法宣称 UI 与参考逐页一致。

## 2. 声音听感需人耳验收

自动化只能验证到：片段正确入队、解码成功、顺序与时机正确。
音效是否刺耳、语速是否合适、拼接是否自然需用户确认。

## 3. Safari / Firefox / 移动端实测未做

本机只验证了 Chrome。需记录浏览器 + 系统 + 语音可用性到 TEST_REPORT.md。

## 4. App 图标未定稿

按需求不复制 Timer Plus 图标；当前未放应用图标（不影响功能），待用户确认风格后再做。
