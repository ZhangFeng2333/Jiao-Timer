# Tasks

## 已完成

- [x] T1 环境审查（Node 22.21 / pnpm 11.4 / edge-tts 7.3.1 / ffmpeg 可用）
- [x] T2 文档骨架 + PROJECT_BRIEF.md 入库
- [x] T3 技术栈选型与 install（Vite 6 + Vue 3.5 + TS 5.9 + Vitest 2）
- [x] T4 WorkoutPlan / PhaseStep / TimerStatus 类型
- [x] T5 buildPhaseSequence + totalDurationMs + validatePlan
- [x] T6 计时引擎：start/pause/resume/skip/restartPhase/cancel/reset
- [x] T7 事件流 + seq 去重键 + 跨阶段恢复（resync）
- [x] T8 快照序列化与恢复
- [x] T9 Web Audio 合成音效 13 种
- [x] T10 粤语片段表 126 key × 2 音色，edge-tts 生成 + ffmpeg 静音裁剪
- [x] T11 语音队列：优先级/去重/打断/过期清理
- [x] T12 事件 → 语音片段映射（cueForEvent）
- [x] T13 中文数字、时长文本与片段拆分
- [x] T14 localStorage：方案/设置/快照/历史/元数据
- [x] T15 应用状态 store + 播放循环 + 可见性处理 + Wake Lock
- [x] T16 页面：home / editor / player / settings / history
- [x] T17 设计令牌 tokens.css + 简体中文界面
- [x] T18 单测 39 个（schedule / engine / audio）
- [x] T19 浏览器端 24 秒短计划全流程实测
- [x] T20 构建验证 vite build

## 待办

- [ ] T21 用户人工测试（前台 / 手机视口 / 刷新恢复 / 关闭重开）
- [ ] T22 用实机截图校正 DESIGN_TOKENS 中「待采集」项（cycle-rest / cooldown / warmup / overlay）
- [ ] T23 依据用户反馈修复视觉差异（UI_REFERENCE 差异清单）
- [ ] T24 （可选 P1）PWA 安装能力
- [ ] T25 Stage B iOS 可行性评估（Web 门禁通过后）
