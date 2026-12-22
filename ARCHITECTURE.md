# 架构说明

## 分层

    UI (features/*.vue)
      ↓ 只读 state / 只调 action
    store (src/store/app.ts)  ← 唯一的会话状态协调者
      ↓
    core: schedule（阶段序列）/ engine（状态机 + 计时）/ cues（提醒节点裁剪）
      ↓                                   ↓ 事件流
    storage（localStorage 快照）        audio（队列 + 音效 + 片段）
      ↓
    platform: Clock（单调时钟，epoch 表达）

## 关键设计

### 1. 阶段序列生成（core/schedule.ts）
`buildPhaseSequence(plan)` 一次性生成全部阶段，UI 与状态机里没有嵌套计数逻辑。
规则：Preparation → Warm-up →（每个 Cycle：Work → [Rest → Work]... → [Cycle Rest]）→ Cooldown。
最后一轮后不产生 Rest，最后一组后不产生 Cycle Rest，时长为 0 的可选阶段直接不产生。
`totalDurationMs(plan)` 与序列时长由单测保证一致。

### 2. 计时引擎（core/engine.ts）
- 时间来源：`Clock.now()`。真实实现 = `performance.now() + offset`，即单调但以 epoch 毫秒返回，
  既不受用户改系统时间影响，又能写进快照跨刷新比较。
- 每个阶段只存 `phaseDeadline`，剩余时间实时算，不做 `--` 递减。
- 跨阶段用循环跨越（`while deadline <= now`），下一阶段的起点是上一阶段的 deadline，
  因此长时间运行不累积漂移。
- 一次 tick 跨过多个阶段（标签页被冻结）时：只对最后一个进入的阶段播报，
  并且把已经越过的提醒节点标记为已处理，随后发出一条 `session.resync`。
- 事件流：`session.start / phase.enter / phase.exit / phase.warn / phase.countdown /
  session.pause / session.resume / session.skip / session.restartPhase / session.cancel /
  session.complete / session.resync`，每条带单调递增 `seq` 作为去重键。
- 状态：`idle | running | paused | completed | cancelled`；对外 `status` 在运行时返回
  当前阶段 kind（`preparation | warmup | work | rest | cycle-rest | cooldown`），
  `paused / completed / cancelled / idle` 与需求书的 TimerStatus 一致。

### 3. 声音映射（core/voices.ts，纯函数）
`cueForEvent(event, ctx)` 把引擎事件翻译为 `CueItem{id, priority, sfx, clips[], text}`。
`clips` 是音频片段 key 序列，`text` 是粤语文本（用于降级 TTS 与测试断言）。
阶段合并策略：Rest 结束进入 Work 合并为一句「休息結束，第二輪，開始」；
Cycle Rest 结束进入 Work 合并为「組間休息結束，第二組，第一輪，開始」。

### 4. 语音播放（audio/audioEngine.ts）
单通道队列：优先级插队（P0 阶段切换 > P1 重要 > P2 剩余时间 > P3 滴答）、
同 id 去重、队列长度上限 6、阶段切换清理旧阶段低优先级项、高优先级可直接打断当前播放。
片段首次 `unlock()`（用户手势）后异步预加载并解码为 AudioBuffer。

### 5. 持久化（storage/localStore.ts）
`jt.plans.v1 / jt.settings.v1 / jt.session.v1 / jt.history.v1 / jt.meta.v1`，全部带版本号。
训练快照每 700ms 落一次，并在页面隐藏/暂停/跳过时立即落盘。
启动时 `restoreSession()` 恢复未完成会话并重新对齐时间。

### 6. 平台适配点（为 Stage B 预留）
- `Clock`：可替换为原生单调时钟
- `AudioEngine`：接口为 `unlock / init / enqueue / playSfx / onPhaseChange / clearAll`，
  iOS 阶段替换为 AVAudioPlayer + AVSpeechSynthesizer 实现
- `localStore`：可替换为 iOS 本地存储
- 事件与语音模板（`EngineEvent`、`cueForEvent`、片段 key）可直接复用
