# Handoff

## 2026-12-22 14:02 追加（0.1.1，用户第一轮人工测试后）

已按用户反馈完成三项（均已浏览器实测 + 提交 bc1ea11）：

1. 倒计时改「滴滴」双响：sfx tick = 1180Hz × 2（70ms/80ms，间隔 110ms，gain 0.2）
2. 「结束训练」改为红色实心按钮（.cancel-btn，--tp-danger 底 + 白字，全宽）
3. 顺手修复真问题：刷新恢复会话后无声（浏览器自动播放策略）
   → initApp 注册一次性 pointerdown/keydown 捕获解锁音频 + 补播当前阶段同步播报；
     训练页显示「点击屏幕任意处以启用声音」

下一步仍是：用户继续人工测试 + 补实机截图校正设计令牌。

## 2026-12-22 14:10 追加（0.1.2，用户第二轮反馈）

- 倒计时音色改为「训练已取消」同款（440→220 正弦双音）
- 倒计时音效 immediateSfx：dispatch 时立即 playSfx，不进语音队列
  （根因：滴答排在「仲有五秒」长句后，实测被推迟 1~1.5s）
- 实测 3/2/1 落在剩余 3.03s / 2.03s / 1.08s；41 个单测通过；构建通过
- 提交：6a296c5

## 2026-12-22 14:20 追加（0.1.3，用户第三轮反馈：运动倒计时还是没声音）

排查结论：不是逻辑不触发（实测振荡器按 3.1s/2.0s/1.08s 精确触发），而是
0.1.2 的 tick 是 440/220Hz 纯正弦 gain 0.26，与「三/二/一」语音同一瞬间起播，
在笔记本/手机小喇叭上被语音完全掩蔽。

本轮改动（提交 37732a4）：
1. tick 改三角波 + 880Hz 短泛音，gain 0.45（同音高走向 440→220，保持“取消音效”辨识）
2. 数字语音延后 220ms 入队，不盖滴答
3. 设置页加「试听倒计时滴答」按钮；显示版本号 0.1.3（便于确认页面已刷新）
4. 训练页在「提示音效关闭」时给出明确提示（可能就是这个开关被关了）

若用户仍无声音，先确认：设置页版本是否为 0.1.3；「试听倒计时滴答」是否响；
「提示音效」开关是否打开。

## 2026-12-22 14:40 追加（0.1.4，用户反馈：iPhone 浏览器训练全程无声）

桌面 Chrome 一切正常，iPhone 上「试听滴答能响」但训练全哑。已加诊断能力 + iOS 加固，等用户回传数据：

- 设置页底部「声音诊断」：三开关状态 / AudioContext state / decoded 数 / 最近 10 条播报
- /diag.html 自检页（LAN: http://192.168.2.90:5180/diag.html）
- 加固：ensureRunning + 挂起延迟重试、decodeAudioData 回调兼容 + 3s 超时、preload 并发 4、手势补 touch 事件
- 首要怀疑：iPhone 上「总声音/提示音效」开关是关的（试听走 testSfx 不受开关影响）
- 提交 96553c4

## 2026-12-22 14:50 追加（0.1.5）

用户回传的 /diag.html 输出其实是**桌面 Chrome**（UA: Windows NT / Chrome 162），桌面链路全绿：
点击内发声 ✓、3 秒后发声 ✓、解码 mp3 ✓、时钟在走 ✓。所以桌面端仍听不到滴答，
只剩一个高概率解释：设置里「提示音效」或「末尾 3 秒倒数」被关（试听按钮走 testSfx 不受开关影响）。

本轮改动：
- 训练页/诊断面板把两个开关与倒数开关显式红字显示；新增「自检播报（训练同路径）」按钮
- iPhone：解锁手势内播放 0.25s 静音 <audio>（public/audio/silence.mp3）切换 iOS 音频会话类别
- 「上下文 suspended 就丢音」的 bug：playSfx 改为最多重试 6×90ms
- 手势解锁持久化（不再移除监听），上下文重新 running 时补播一次
- iPhone 端仍需用户实测回传 诊断面板 截图

## 2026-12-22 15:00 追加（0.1.6）

用户补充线索：「有声音提示就会有倒计时音效」→ 说明听不到的是“没有语音时的纯粹滴答”，
且高度怀疑是开关态问题（试听绕过开关）。

本轮：
- `mk()` 统一 immediateSfx：所有带音效的提示都「音效立即 + 语音延后 0.22s」
- 训练页常驻显示「音效开 · 语音开 · 倒数开」，任一关闭即红字 + 「一键修复声音」按钮
- 设置页诊断区「一键修复声音并试响」：强制全开 → 解锁 → 立即响一声滴答
- 42 个单测通过；桌面实测振荡器序列正常；提交 b769dc4

下一步等用户：0.1.6 刷新后看训练页那行是黑字还是红字、点一键修复有没有响。

## 2026-12-22 15:10 追加（0.2.0，用户澄清需求）

**之前的理解偏差**：用户说的「运动倒计时音效」= 运动阶段**全程每秒滴答**（20 秒就响 20 声数到 0），
不是只有最后 3 秒的倒计时提示音。已按新需求实现：

- engine 新增 `phase.tick` 事件：整秒边界触发，剩 ≤3 秒时交给 `phase.countdown`
- 新音效 `tick_sec`（880Hz 三角 60ms gain 0.28），优先级 P4（低于 3/2/1）
- 设置项 `tickEvery`: off / work（默认）/ all，设置页下拉可选
- 实测 12 秒运动段：每秒 880Hz 单响 + 10/5 秒警告 + 最后 3 秒 440/220/880 加强音
- 46 个单测通过；提交 d752f2b

## 2026-12-22 15:13 追加（0.2.1）

- 结束训练去掉确认弹窗，点一次直接结束（overlay 训练已取消）
- 冷却阶段顶部按钮文案变「结束训练并返回」，点击 = 取消会话 + 清快照 + 回列表
- 实测：冷却中点击返回 → 首页无“训练进行中”横幅、jt.session 已清除
- 46 单测通过；提交 81897a1

## 2026-12-22 15:30 追加（0.3.0，新增普通话语音包）

用户真机确认：安卓机 + iPhone 声音正常。

- 片段目录改为 `public/audio/{yue,zh}-{female,male}/`，共 504 个 mp3（3.4MB）
- 新增 zh-CN 音色：zh-female=XiaoxiaoNeural，zh-male=YunxiNeural；文本表 CLIP_TEXT_ZH
- 设置新增 `language: yue|zh`（默认 yue），audioEngine 用 `voiceKey = lang-gender` 找片段
- 设置页新增「语音语言」下拉；训练页摘要行首显示语言
- 生成脚本支持多语言（scripts/gen-voice.mjs TEXTS/VOICES），trim 脚本支持目录过滤
- 注意：edge-tts 并发 8 时会偶发 0 字节文件，脚本已按 size<800 重试；批量生成后要检查 `find -size -2k`
- 实测：切普通话后 preload 走 zh-female，诊断日志显示「[prepare] 准备训练」
- 46 单测通过；提交见下

## 2026-12-22 16:10 追加（0.4.0，界面双语 + 浅色主题）

- 新增 `src/i18n.ts`：key → [中文, 粤语] 文案表；`t(key, params)` + `uiLocale`
- 设置新增 `uiLocale`（默认 zh），五页面 + store 提示 + 表单校验文案全部走 t()
- 语音语言选项改名「中文 / 粤语」（内部仍是 zh / yue 片段集）
- Light 主题：tokens.css 增加 prefers-color-scheme: light 覆盖（阶段彩度不变），
  player 的 theme-dim 在浅色下改用 text-primary，index.html 加 color-scheme + 双 theme-color
- 实测：系统浅色下首页/暂停页截图核对通过；切 zh→yue 界面文案即时切换
- 注意：本次会话期间另一个并行会话提交了 Cloudflare 部署配置（wrangler.jsonc、
  pnpm-workspace.yaml、package.json、pnpm-lock），我未改动它们；顺手把 .idea/ 从库中移除并加进 .gitignore
- 48 单测通过；提交 7ecbaa5 / 6ef68d3

## 2026-12-22 16:40 追加（0.4.1，主题切换）

- 设置新增 `theme: system|light|dark`（默认 system），设置页下拉可选
- store 的 applyTheme() 写 html[data-theme]，并监听 prefers-color-scheme 变化
- tokens.css 用 :root[data-theme='light'] 覆盖中性色；深色保持原值不变
- 实测：系统浅色下默认取 light；强制 dark → body #080808；强制 light → #f2f2f5；设置持久化
- 48 单测通过；版本号 0.4.1

## Current objective

Stage A（Web）已实现并通过自动化测试与前台人工脚本验证，等待**用户人工测试**；
收集视觉/听感反馈与 Timer Plus 实机截图后完成设计令牌校正与差异修复。

## Completed in this work session

- 从零建立项目：Vite + Vue 3 + TS + Vitest，git 仓库与分支 feature/web-stage-a
- 领域模型、阶段序列生成、总时长公式、参数校验
- 计时引擎与状态机（含跨阶段恢复、快照、幂等事件）
- 声音系统：原创合成音效 13 种 + 粤语片段 126×2 + 优先级队列
- 五个页面 + 设计令牌 + 简体界面
- 39 个单元测试；浏览器实测 24 秒短计划全流程通过
- 全部 docs（本文件等 15 个）

## Files changed（主要）

    package.json vite.config.ts vitest.config.ts tsconfig.json index.html
    src/main.ts src/App.vue
    src/core/{types,schedule,numerals,cues,engine,voices,format}.ts
    src/audio/{sfx,audioEngine}.ts
    src/storage/localStore.ts
    src/store/app.ts
    src/components/NumberField.vue
    src/features/{HomeView,EditorView,PlayerView,SettingsView,HistoryView}.vue
    src/styles/{tokens,base}.css
    scripts/{gen-voice,trim-voice}.mjs
    tests/{helpers.ts,schedule.test.ts,engine.test.ts,audio.test.ts}
    public/audio/{female,male}/*.mp3 + manifest.json
    docs/* （15 个文档）

## Commands executed and results

| 命令 | 结果 |
|---|---|
| `pnpm install` | 成功（esbuild 构建脚本被 pnpm 忽略，但 @esbuild/win32-x64 已就位，vite 正常） |
| `pnpm gen:voice` | 252 个 mp3 生成 + 静音裁剪，合计约 1.9MB |
| `pnpm test` | 3 文件 39 用例通过 |
| `vue-tsc --noEmit` | 通过 |
| `node ./node_modules/vite/bin/vite.js build` | 成功（js 115.67kB / css 12.51kB） |
| `npx vite --port 5180 --host` | 启动成功，浏览器实测通过 |

## Tests and review

- 自动化：见 docs/TEST_REPORT.md（全绿）
- 代码审查：见 docs/REVIEW_LOG.md（通过，无 P0/P1 遗留）

## Bugs found / fixed / remaining

7 个 Bug 全部修复并回归（见 docs/BUGS.md，B1 为 P0）。
无未关闭 P0/P1。

## Decisions made

见 docs/DECISIONS.md（D1~D11）。关键：语音用预生成片段（方案 A）、界面简体 + 语音粤语、
时间戳驱动计时、事件纯函数映射。

## Blockers / required user input

1. Timer Plus 实机截图（首页 / 新建 / 训练各阶段 / 暂停 / 完成 / 设置）→ 校正 DESIGN_TOKENS
2. 人耳听感验收（音效强度、语速、片段拼接）
3. 真机/手机视口与 Safari、Firefox 实测记录

## Exact next action

1. `cd D:\project\jiao-timer && pnpm dev` → 打开 http://localhost:5180
2. 按 docs/TEST_REPORT.md 第 4 节逐项人工测试，把问题写入 docs/BUGS.md
3. 收到截图后更新 docs/DESIGN_TOKENS.md（记录变更前/后 HEX 与采样区域），
   并修正 docs/UI_REFERENCE.md 差异清单
4. 全部验收通过后把 docs/PROJECT_STATE.md 改成 `Web accepted: true`，再讨论 Stage B

## Warnings: do not redo / do not change

- 不要改回运行时 TTS 或浏览器 speechSynthesis 作为主路径
- 不要把界面文案改回繁体（语音片段文本除外，那是粤语播报用）
- 不要在 Stage A 引入 iOS 原生模块
- 不要引入 UI 组件库替换手写 CSS
