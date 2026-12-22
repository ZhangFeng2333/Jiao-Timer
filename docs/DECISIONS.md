# Decisions

## D1 技术栈：Vite + Vue 3 + TypeScript + Vitest（无 UI 组件库）
理由：需求文档建议；本机已有 pnpm；组件库主题会与 Timer Plus 视觉冲突；
纯核心逻辑可脱离 DOM 做单测。
代价：手写 CSS 与控件（NumberField / 开关 / 遮罩）。

## D2 语音方案 = 预生成音频片段（方案 A，用户确认）
- 片段：126 个 key（26 短句 + 60 数字 + 20 組 + 20 輪）× 2 音色
- 生成：edge-tts（zh-HK-HiuGaaiNeural / zh-HK-WanLungNeural）+ ffmpeg 静音裁剪
- 运行时：Web Audio 解码播放，离线可用、零延迟
- 降级：片段缺失（如轮数 > 20）时用 speechSynthesis(zh-HK) 兜底
理由：训练提示对延迟敏感；动态合成（本机 TTS 服务）每次 300ms~1s，会滞后并阻塞队列；
浏览器 speechSynthesis 音色不可控。
代价：动态组合句子有轻微拼接感（如「第」「一組」「第」「三輪」「開始」之间 30ms 间隔）；
超过 20 组/轮 会回退到系统 TTS。

## D3 界面简体中文 + 语音粤语（用户确认）
片段文本用粤语书面语（準備訓練 / 仲有十秒 / 組間休息），界面与提示用简体。

## D4 计时以 deadline 表达，不使用递减计数器
`Clock` 接口返回 epoch 毫秒但由 `performance.now()` 驱动（单调），
既免疫系统时间调整，又能持久化比较。跨阶段用 deadline 传递，不累积漂移。

## D5 状态唯一来源 = core/engine 的 WorkoutEngine
UI 只读 store 的 live 投影；音频只消费引擎事件；快照只从引擎 snapshot 生成。

## D6 事件 → 语音的映射放在纯函数 cueForEvent
便于单测与未来 iOS 复用；片段策略（合并播报）集中在 voices.ts。

## D7 阶段切换时合并播报
Rest→Work 合并为「休息結束，第二輪，開始」；Cycle Rest→Work 合并为
「組間休息結束，第二組，第一輪，開始」。依据需求书 7.2 中「或与休息开始合并播报」的允许项。

## D8 语音队列策略
单通道；P0 可打断；同 id 去重；队列上限 6；阶段切换清理旧阶段低优先级项；
过期事件（跨越阶段后已越过的提醒节点）直接标记为已处理，不补播。

## D9 localStorage 分键存储并带版本号
数据量小（方案 < 10KB），IndexedDB 属于过度设计。

## D10 不做 PWA / Service Worker（Stage A 范围外）
需求 6.2 明确 Service Worker 不能作为后台音频进程，避免误导。

## D11 图标与音效原创
音效全部用 Web Audio 振荡器合成（SFX_SPECS 表）；未使用任何第三方音频素材。
App 图标/品牌不使用 Timer Plus 资源（当前未做图标，见 BLOCKERS）。
