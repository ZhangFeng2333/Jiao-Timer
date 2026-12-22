# 代码审查记录

## 2026-12-22 第一轮（实现完成后的自查）

范围：src/core/*、src/audio/*、src/store/app.ts、src/features/*

### 模块职责
- [x] core 不依赖 DOM/浏览器 API（engine、schedule、cues、voices 均为纯逻辑，可用 node 环境单测）
- [x] 声音事件只由引擎事件流产生，UI 不直接触发播报（除设置页试听）
- [x] store 是唯一协调者，UI 无本地副本状态（live 为只读投影）

### 重复状态检查
- [x] 阶段/剩余时间只在 engine 内维护；store.live 每 120ms 从引擎投影，不反向写入
- [x] 上一阶段 kind（`lastKind`）仅用于播报上下文，不参与计时判断

### 竞态与幂等
- [x] 单循环（setInterval 120ms）驱动 tick，无多个 interval 同时推进同一 Session
- [x] 事件带自增 seq，音频层用 `seq:用途` 作为去重 id
- [x] 阶段越界用 while 循环一次跨越，且每次进入下一阶段的起点是上一阶段 deadline（无漂移）
- [x] `start/pause/resume/skip` 都有状态前置判断，重复调用无副作用

### 资源与清理
- [x] `stopCurrent()` 会 stop 已启动的 AudioBufferSourceNode；播放有 onended + 超时兜底
- [x] 所有 setTimeout/interval 有清理路径（toastTimer、loop、visibilitychange 监听）
- [x] 音频解码有缓存与 in-flight 去重（`loading` map），避免重复 fetch
- [x] localStorage 读写全部 try/catch，写入失败不影响训练
- [x] Wake Lock 仅在可见时申请，完成/取消/离开时释放

### 未处理异常
- [x] `unlock()`、`playSfx`、`fallbackSpeak`、`decodeAudioData` 全部 catch
- [x] `importData` 对非法 JSON 与校验失败方案有兜底与提示

### 依赖
- [x] 生产依赖只有 vue；无 UI 库、无音频库
- [x] 类型全部显式（strict + noUnusedLocals，`vue-tsc --noEmit` 通过）

### 遗留风险（已记录）
- [ ] 徽章对比色内联在 PlayerView（待实机采样后改为令牌）
- [ ] 片段 key 上限 20 组/轮，超出回退系统 TTS
- [ ] `hasClips` 与 `cueForEvent` 的文本/片段双轨存在轻微重复（文本仅用于降级与测试）

### 结论
通过。无 P0/P1 问题遗留。
