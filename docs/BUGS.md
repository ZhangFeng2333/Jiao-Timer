# BUGS

| ID | 等级 | 现象 | 根因 | 修复 | 状态 |
|---|---|---|---|---|---|
| B1 | P0 | 所有阶段切换只播报「运动，3，秒」这类同步句，没有「第一组，第一轮，开始」 | `engine.tick()` 跨阶段循环里先 `crossed += 1` 再 `enterStep(..., crossed > 0)`，导致第一次也进入 resync 分支 | 改为 `crossed > 1`；单次跨一个阶段为正常播报，跨多个阶段才 resync | 已修复并回归（audio/engine 单测 + 浏览器实测） |
| B2 | P1 | 跨多阶段恢复时，恢复后首个 tick 可能补播「仲有十秒」 | resync 标记按「阶段进入时刻」的剩余时间计算，而不是当前时刻 | 新增 `markPastCues(now)`，用真实当前时间标记已越过的提醒节点 | 已修复并回归 |
| B3 | P1 | 快照恢复（刷新后继续）不播报当前状态 | `restore()` 只发 `phase.enter(resync)`，而 resync 分支被清空后无人播报 | `session.resync` 改为携带 `remainingMs` 并产出简短同步播报；`phase.enter(resync)` 不再播报 | 已修复（单测覆盖），待人工确认 |
| B4 | P2 | 单字语音片段过长（num_3 约 1.3s），3-2-1 倒计时会重叠 | edge-tts 输出首尾静音 | `scripts/trim-voice.mjs` 用 ffmpeg silenceremove 裁剪，单字降到约 0.4s | 已修复 |
| B5 | P2 | 5 秒准备阶段同时播「准备训练」+「五秒后开始」会挤占倒计时 | 追加条件为时长 ≥ 6s | 提高到 ≥ 8s 才追加「五秒后开始」 | 已修复 |
| B6 | P3 | 界面文字为繁体，与确认的「界面简体、语音粤语」不一致 | 初版按粤语语境写了繁体 UI | 全量转换 UI 文案为简体；语音片段文本保留粤语 | 已修复 |
| B7 | P3 | 数字输入框外部改值时不同步 | NumberField 只在初始化读 props | 增加 watch(props.modelValue) | 已修复 |
| B8 | P1 | 刷新页面恢复会话后全程无声（音效与语音都没有） | 恢复路径没有用户手势，浏览器自动播放策略把新建的 AudioContext 置于 suspended，`restoreSession()` 也没建上下文 | 新增全局手势解锁（pointerdown/keydown capture 一次）：解锁音频并补播一次当前阶段同步播报；训练页显示「点击屏幕任意处以启用声音」提示 | 已修复并实测（刷新恢复 → 提示出现 → 按键后 ctx state=running，倒计时滴滴声正常） |
| B9 | P3 | 最后 3 秒倒计时只有数字播报，滴滴声太短太轻听不清（用户反馈） | tick 为单响 1100Hz 55ms gain 0.1 | 改为双响 1180Hz 70ms + 80ms（间隔 110ms），gain 0.2 | 已修复 |
| B10 | P3 | 「结束训练」是浅色下划线文字，不够醒目（用户反馈） | 初版按弱化链接处理 | 改为红色实心按钮（--tp-danger 底 + stage-text-light 字），全宽、圆角 16px | 已修复 |

## 待观察

- 无未关闭的 P0/P1。
