# Jiao Timer

私人间歇训练计时器（产品与交互参考 Timer Plus – Workouts Timer）。
Stage A：本机 Web 版本，Vite + Vue 3 + TypeScript，无 UI 组件库，手写 CSS + CSS 变量。

## 快速开始

    pnpm install
    pnpm dev          # http://localhost:5180
    pnpm test         # vitest 单元测试
    pnpm build        # 类型检查 + 生产构建（产物在 dist/）
    pnpm preview      # 预览构建产物 http://localhost:5181

Node >= 20，pnpm 11。

## 功能（Stage A）

- 训练方案：新建 / 编辑 / 复制 / 删除 / 本地保存（localStorage）
- 阶段：Preparation、Warm-up（可选）、Work、Rest、Round、Cycle、Cycle Rest、Cooldown、Completed
- 计时引擎：基于时间戳的阶段边界（非装饰性递减计数器），暂停冻结剩余时间，后台恢复重算
- 控制：开始 / 暂停 / 继续 / 跳过 / 重来本阶段 / 结束训练
- 声音：Web Audio 原创合成音效 + 预生成语音片段（粤语/普通话 × 女声/男声，共 504 个 mp3，离线可播）
- 每秒滴答：运动阶段每秒一声，可选关闭/仅运动/全程
- 设置：总声音 / 音效 / 语音 / 最后 3 秒倒数 独立开关；播报模式（精简/标准/详细）；音色（女声/男声）；训练预设值；振动；Wake Lock；JSON 导出导入；清除数据
- 训练记录：最近 100 条（完成 / 中途结束）
- 语言：界面中/粤双语可切换（设置 → 界面语言）；语音中文/粤语可切换
- 主题：深色 / 浅色 / 跟随系统（设置 → 主题）

## 语音片段

语音为**预生成音频片段**（edge-tts；粤语 zh-HK-HiuGaaiNeural / zh-HK-WanLungNeural，
普通话 zh-CN-XiaoxiaoNeural / zh-CN-YunxiNeural），存放在 `public/audio/{yue,zh}-{female,male}/*.mp3`，
运行时由 Web Audio 解码播放，不需要联网。设置里可切换语言与音色。

重新生成（需要本机装好 edge-tts 与 ffmpeg）：

    pnpm gen:voice

片段表见 `scripts/gen-voice.mjs`（126 个 key × 4 套音色），映射规则见 `src/core/voices.ts`。

## 目录

    src/core       领域模型、阶段序列生成、计时引擎（纯逻辑，可单测）
    src/audio      Web Audio 音效合成、片段播放与语音队列
    src/storage    localStorage 持久化（方案/设置/训练快照/历史）
    src/store      应用状态机与播放循环（唯一真状态来源）
    src/features   页面：home / editor / player / settings / history
    scripts        语音片段生成与裁剪
    tests          vitest 单测（39 个）
    docs           项目文档（状态、决策、设计令牌、音频设计、测试报告等）

## 平台限制（必须知晓）

- 浏览器会节流后台定时器，标签页被冻结或浏览器退出后**不保证**继续计时与播放语音；
  页面恢复时会按时间戳重算当前阶段并只播报一次简洁同步，不会补播历史倒计时。
- iOS 锁屏/后台持续语音属于 Stage B 原生版本，Web 版不宣称已达成。
- Wake Lock 为可选辅助（受浏览器与授权影响）。

## 设计文档入口

- 状态与下一步：`docs/PROJECT_STATE.md`、`docs/HANDOFF.md`
- 需求原文：`docs/PROJECT_BRIEF.md`
- 颜色令牌：`docs/DESIGN_TOKENS.md`
- 声音设计：`docs/AUDIO_DESIGN.md`
- 测试与缺陷：`docs/TEST_REPORT.md`、`docs/BUGS.md`
