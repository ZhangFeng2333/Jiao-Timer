# Project State

- Current stage: Stage A / Web
- Current phase: Phase 0-7 已完成，Phase 8（验收门禁）进行中
- Current branch: feature/web-stage-a
- Web accepted: false（等待用户人工测试与实机截图校正）
- iOS stage started: false
- Last updated: 2026-12-22 16:10

## Overall progress

已完成：
- Phase 0 环境审查与仓库准备（Node 22 / pnpm 11 / 本机 edge-tts 7.3.1 + ffmpeg）
- Phase 1 UI 参考采集：仅有 App Store 公开截图作为参考，**缺用户实机截图**
- Phase 2 领域模型与阶段序列生成器 + 校验（core/types.ts, core/schedule.ts）
- Phase 3 Timer Engine 与状态机（core/engine.ts，含 pause/resume/skip/restart/cancel/快照恢复）
- Phase 4 Audio Engine 与粤语语音（13 种合成音效 + 126 片段 × 2 音色预生成 mp3 + 单通道优先级队列）
- Phase 5 Web 本机运行与生命周期（visibilitychange 重算、快照恢复、Wake Lock、JSON 导出导入）
- Phase 6 UI：home / editor / player / settings / history 五个页面
- Phase 7 集成与回归：39 个单测全绿，浏览器端 24 秒短计划全流程实测通过

进行中：
- Phase 8：代码审查记录、UI 视觉逐项对照（缺实机截图）、用户人工测试

未开始：
- Stage B iOS

## Verified facts（有执行证据）

- `pnpm test`：3 个测试文件 39 个用例全部通过
- `pnpm build`：vite build 成功（dist/assets/index-*.js 115.67 kB / css 12.51 kB）
- 浏览器（Chrome，http://localhost:5180）实测 24 秒短计划：
  - 阶段顺序 preparation → work → rest → work → cycle-rest → work → rest → work → cooldown → completed
  - 完成时 elapsedMs = 24000（与计划总时长 24000 一致）
  - 音频上下文 running，126 个片段全部 decode 成功
  - 播报序列见 docs/TEST_REPORT.md（含「第一組，第一輪，開始」「組間休息結束，第二組，第一輪，開始」等）
- 界面文字为简体中文；语音片段为粤语（zh-HK 音色）
- 用户第一轮人工测试反馈：除两处优化外「非常完美」（2026-12-22）
- 用户真机验证（2026-12-22 15:15）：安卓机与 iPhone 声音均正常
- 0.3.0：新增普通话语音包（zh-female / zh-male，126 key），设置页可切换语言
- 0.1.1 优化已实测：倒计时滴滴双响（captured 1180Hz 成对触发）、结束训练红色实心按钮、
  刷新恢复后手势解锁（按键后 ctx.state=running、提示消失）

## Current blockers

- 缺 Timer Plus 真机逐页截图 → 颜色与布局只能按商店宣传图实现，DESIGN_TOKENS.md 中多项标记为「待采集」
- 声音只能验证到「片段被正确入队 + 解码成功」，人耳听感需用户验收

## Latest test status

- Command: `pnpm test`
- Result: 39 passed / 0 failed
- Known failures: 无

## Next single task

- 用户人工测试（`pnpm dev` → http://localhost:5180），收集视觉/听感反馈，补充实机截图后校正设计令牌

## Do not redo

- 不要把语音改成运行时合成（已确认方案 A：预生成片段）
- 不要把界面文字改回繁体（已确认简体中文界面 + 粤语语音）
- 不要在 Stage A 做 iOS 原生模块
