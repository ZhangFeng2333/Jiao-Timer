# 实现报告

## 已实现模块

| 模块 | 文件 | 说明 |
|---|---|---|
| 类型 | src/core/types.ts | WorkoutPlan / PhaseStep / TimerStatus / 阶段标签 |
| 阶段序列 | src/core/schedule.ts | buildPhaseSequence / totalDurationMs / validatePlan / createPlan |
| 数字与时长 | src/core/numerals.ts | 中文数字、时长文本、时长片段拆分 |
| 提醒裁剪 | src/core/cues.ts | 三种播报模式的提醒节点表与裁剪规则 |
| 计时引擎 | src/core/engine.ts | 状态机、deadline 计时、事件流、快照与恢复、FakeClock |
| 声音映射 | src/core/voices.ts | 片段表、引擎事件 → 语音任务（纯函数） |
| 格式化 | src/core/format.ts | 时钟、时长、日期、阶段图标 |
| 音效 | src/audio/sfx.ts | 13 种振荡器合成音效规格 + 调度 |
| 语音播放 | src/audio/audioEngine.ts | 片段加载解码、优先级队列、打断、降级 TTS |
| 持久化 | src/storage/localStore.ts | 方案/设置/快照/历史/元数据（带版本键） |
| 应用状态 | src/store/app.ts | 初始化、恢复、播放循环、控制动作、导入导出 |
| 页面 | src/features/*.vue | home / editor / player / settings / history |
| 组件 | src/components/NumberField.vue | 数字步进输入 |
| 令牌 | src/styles/tokens.css | 全部颜色与尺寸变量 |
| 语音生成 | scripts/gen-voice.mjs + trim-voice.mjs | edge-tts 批量合成 + 静音裁剪 |

## 关键实现点

- 计时：`Clock.now()` = performance.now() + offset（单调、epoch 表达）；阶段只存 deadline。
- 跨阶段：while 循环跨越，进入下一阶段起点 = 上一阶段 deadline；一次跨越多阶段只播最后一次并 resync。
- 语音：片段预生成（1.9MB），Web Audio 解码；队列单通道、优先级、去重、打断、过期清理。
- 恢复：快照 700ms 落盘 + 状态变化立即落盘；启动 `restoreSession()` 重算并同步播报一次。
- 生命周期：visibilitychange 重算、AudioContext 恢复、Wake Lock 申请/释放。

## 运行结果

- 单测 39/39 通过；构建成功；浏览器 24 秒短计划实测：阶段顺序正确、elapsedMs 24000、
  播报序列 25 条符合预期、126 片段解码成功、控制台无错误。

## 未完成 / 待补

- 实机截图校正（令牌占位项）
- 人耳听感验收
- Safari / Firefox / 移动端实测
- PWA 安装（P1 可选，未做）
- Stage B iOS（未开始）
