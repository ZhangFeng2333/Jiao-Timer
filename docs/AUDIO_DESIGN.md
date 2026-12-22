# 声音设计（AUDIO_DESIGN）

## 总则

- 声音系统独立于 UI：事件只来自状态机（`WorkoutEngine`），不由页面刷新产生。
- 音效与语音独立开关：关语音不关音效，关音效不关语音，关总开关则队列清空并停止当前播放。
- 播放顺序：先短音效，紧接着语音片段序列；状态机不等待语音结束。
- 队列不阻塞计时：`enqueue` 同步返回，播放异步进行，异常被吞掉（不得影响状态机）。

## 音效（原创，Web Audio 振荡器合成，见 src/audio/sfx.ts）

| 事件 | 音色特征 | 说明 |
|---|---|---|
| prepare | 三角波 660→880Hz 两段上行 | 训练开始 / 准备 |
| warmup | 三角波 523→784Hz | 热身开始 |
| work | 方波 988+1319Hz 明亮高音 | 运动开始 |
| rest | 正弦 440→330Hz 低沉双音 | 普通休息 |
| cycrest | 三角波 587-392-587Hz 三音节奏 | 组间休息，与 rest 明显不同 |
| cooldown | 正弦 330→262Hz 长音柔和 | 冷却 |
| tick | 三角波 440→220Hz（125ms + 230ms，gain 0.45）+ 880Hz 短泛音（90ms，gain 0.22） | 倒计时滴答：音高走向同「训练已取消」，但波形与音量加强以确保被语音掩蔽时仍可辨 |
| warn | 方波 1046Hz 双响 | 剩余时间提醒（与 tick 不同） |
| complete | 523→659→784→1047Hz | 训练完成 |
| pause / resume | 494→330 / 330→587Hz | 下行/上行短音 |
| skip | 三角波 700Hz 单响 | 跳过 |
| cancel | 440→220Hz 下行 | 取消 |

## 语音片段（预生成）

四套音色：`yue-female`(zh-HK-HiuGaaiNeural) / `yue-male`(zh-HK-WanLungNeural) /
`zh-female`(zh-CN-XiaoxiaoNeural) / `zh-male`(zh-CN-YunxiNeural)，
目录 `public/audio/{yue,zh}-{female,male}/*.mp3`，每套 126 个 key，共 504 个（约 3.4MB）。

126 个 key：26 短句 + num_1..60 + group_1..20 + round_1..20。
两种语言的 key 完全相同，只有文本不同（粤语表 CLIP_TEXT_YUE / 普通话表 CLIP_TEXT_ZH，
见 src/core/voices.ts）。粤语文本示例：

准备训练 / 五秒后开始 / 训练开始 / 开始热身 / 开始休息 / 休息结束 / 组间休息 /
组间休息结束 / 所有组已完成，进入冷却阶段 / 训练完成，全部结束 / 已暂停 / 继续训练 /
训练已取消 / 已跳过 / 仲有五秒 / 仲有十秒 / 仲有十五秒 / 仲有二十秒 / 仲有三十秒 /
开始 / 完成 / 运动 / 休息 / 冷却 / 秒 / 分钟 + 数字与「第 N 组 / 第 N 轮」。

生成：`scripts/gen-voice.mjs`（edge-tts，rate +6%）→ `scripts/trim-voice.mjs`
（ffmpeg silenceremove 去首尾静音，24kHz 单声道 48kbps）。裁剪后单字约 0.4s、
短句 0.8~3.5s。合计约 1.9MB。

## 事件矩阵（引擎事件 → 音效 + 语音）

| 事件 | 触发条件 | 音效 | 语音（片段 key） | 优先级 |
|---|---|---|---|---|
| `phase.enter:preparation` | 训练开始 | prepare | prep_start；时长 ≥ 8s 追加 prep_5 | P0 |
| `phase.enter:warmup` | 进入热身 | warmup | warmup_start | P0 |
| `phase.enter:work`（首轮/紧接准备或热身） | 正式开练 | prepare/warmup | session_start + [group_N, round_N, word_start] | P0 |
| `phase.enter:work`（紧接 rest） | 休息结束 | work | rest_end + round_N + word_start | P0 |
| `phase.enter:work`（紧接 cycle-rest） | 组间休息结束 | work | cycle_rest_end + group_N + round_N + word_start | P0 |
| `phase.enter:rest` | 进入普通休息 | rest | rest_start + 时长片段 | P0 |
| `phase.enter:cycle-rest` | 进入组间休息 | cycrest | group_N + word_complete + cycle_rest_start + 时长 | P0 |
| `phase.enter:cooldown` | 进入冷却 | cooldown | cooldown_start，随后单独播报时长 | P0/P1 |
| `phase.warn` | 剩余 10/5（详细模式 20/15/30） | warn | rem_10 / rem_5（无对应短句时用 num_N + unit_second） | P2 |
| `phase.tick` | 运动（或全程）每个整秒，剩 > 3 秒 | tick_sec（880Hz 60ms，gain 0.28，立即） | 无 | P4 |
| `phase.countdown` | 剩余 3/2/1 | tick（**立即发声**，不进队列） | num_3 / num_2 / num_1 | 音效即时 / 语音 P3 |
| `session.pause` | 用户暂停 | pause | paused | P0 |
| `session.resume` | 用户继续 | resume | resumed | P0 |
| `session.skip` | 用户跳过 | skip | skipped（下一阶段播报由 phase.enter 给出） | P1 |
| `session.restartPhase` | 重来本阶段 | 无 | 无 | — |
| `session.cancel` | 取消训练 | cancel | cancelled | P0 |
| `session.complete` | 全部阶段结束 | complete | workout_complete | P0 |
| `session.resync` | 页面恢复 / 跨越多个阶段 | 无 | 阶段词 + 剩余时长（一次） | P0 |

关闭语音后只剩音效；关闭音效后只剩语音；两者都关则 `enqueue` 直接返回。

## 每秒滴答（规则）

- 引擎在整秒边界发出 `phase.tick`，`secondsLeft` 为当前剩余整秒。
- 范围由设置 `tickEvery` 决定：`off` / `work`（默认，仅运动阶段）/ `all`（全程）。
- 剩余 ≤ 3 秒时不再发 `phase.tick`，改由 `phase.countdown`（加强提示音 + 数字）接管，避免重复。
- 标签页被节流时，一个 tick 内只补发一次，不会连成一片。

## 提醒节点裁剪（core/cues.ts）

`computeStepCues(step, config)`：
- 标准模式 warnAt=[10,5]，countdown=[3,2,1]；详细 warnAt=[20,10,5]；精简全空。
- 任何节点 t 必须满足 `t < 时长 - 0.4`，否则该阶段不安排该节点
  （5 秒阶段不会出现「仲有十秒」）。
- 被 countdown 占用的秒数不重复出现在 warn 里。

## 队列与过期规则（src/audio/audioEngine.ts）

0. 所有带音效的提示都是 `immediateSfx = true`（由 `cueForEvent` 的 `mk()` 统一设置）：
   音效在 dispatch 时直接 `playSfx()`，不排队、不等待当前语音；语音延后 220ms 再入队，
   避免与滴答同时起播互相掩蔽。原因：队列里若正在播「仲有五秒」这类长句，
   滴答会被推迟 1~1.5s；同时起播又会让纯低频正弦被语音盖住。
1. 单通道播放，队列按优先级取出（同优先级保持入队顺序）。
2. 同 `id` 已在队列则丢弃（id = 事件 seq + 用途，天然去重）。
3. 队列上限 6，超出时按优先级截断。
4. 新项优先级高于当前播放项 → 打断当前。
5. `onPhaseChange(phaseIndex)`：丢弃 `phaseIndex` 更小且优先级 > 0 的排队项，
   正在播放的低优先级项被打断；P0 播报不受影响。
6. 恢复/跨阶段：引擎把已越过的提醒节点标记为已处理，不补播历史倒计时，
   只发一次 `session.resync`。

## 音频解锁（浏览器自动播放策略）

- 会话开始：点击「开始」即用户手势，直接 `unlock()` 建上下文并预加载。
- 刷新恢复：没有手势，新建的 AudioContext 会是 suspended。应用在 `initApp()` 注册一次性
  `pointerdown` / `keydown` 捕获监听：用户任意一次操作即解锁音频，并补播一次当前阶段同步播报；
  训练页同时显示「点击屏幕任意处以启用声音」。实测解锁后 ctx.state = running。

## 降级

- 片段清单加载失败 / 片段缺失（如轮数 > 20）→ 用 `speechSynthesis` 选 zh-HK 语音朗读文本；
- 无 Web Audio → 状态机与 UI 正常，播报不可用并在训练页显示提示；
- 语音播放异常一律 catch，不影响阶段推进。

## Web 平台限制（诚实声明）

- 标签页隐藏/冻结、浏览器退出后不能保证继续播放语音；恢复时只做一次同步播报。
- iOS 锁屏持续语音属 Stage B，需原生 AVAudioSession + 后台音频权限。

## 待用户验收

- 人耳听感（音效是否刺耳、语速是否合适、拼接是否自然）；
- 各浏览器实际表现需记录到 TEST_REPORT.md。
