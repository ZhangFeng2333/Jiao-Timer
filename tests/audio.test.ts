import { describe, expect, it } from 'vitest'
import { CUE_CONFIG, computeStepCues } from '../src/core/cues'
import { cantoneseNumber, durationClips, durationText } from '../src/core/numerals'
import { buildPhaseSequence } from '../src/core/schedule'
import { cueForEvent, clipText, type CueContext } from '../src/core/voices'
import { SFX_SPECS } from '../src/audio/sfx'
import type { EngineEvent } from '../src/core/engine'
import type { PhaseStep } from '../src/core/types'
import { makePlan } from './helpers'

const steps = buildPhaseSequence(makePlan())
const step = (kind: string) => steps.find((s) => s.kind === kind) as PhaseStep

const ctx = (prevKind: string | null, detailed = false, lang: 'yue' | 'zh' = 'yue'): CueContext => ({
  firstStep: false,
  hasPrepOrWarmup: false,
  prevKind,
  detailed,
  lang
})

function enter(s: PhaseStep, resync = false): EngineEvent {
  return { type: 'phase.enter', at: 0, seq: 1, step: s, resync }
}

describe('中文数字与时长', () => {
  it('粤语数字读法', () => {
    expect(cantoneseNumber(1)).toBe('一')
    expect(cantoneseNumber(10)).toBe('十')
    expect(cantoneseNumber(11)).toBe('十一')
    expect(cantoneseNumber(20)).toBe('二十')
    expect(cantoneseNumber(21)).toBe('二十一')
    expect(cantoneseNumber(60)).toBe('六十')
    expect(cantoneseNumber(100)).toBe('一百')
    expect(cantoneseNumber(105)).toBe('一百零五')
  })

  it('时长文本与片段', () => {
    expect(durationText(180)).toBe('三分钟')
    expect(durationText(20)).toBe('二十秒')
    expect(durationText(90)).toBe('一分三十秒')
    expect(durationClips(180)).toEqual(['num_3', 'unit_minute'])
    expect(durationClips(90)).toEqual(['num_1', 'unit_minute', 'num_30', 'unit_second'])
    expect(durationClips(5)).toEqual(['num_5', 'unit_second'])
  })
})

describe('倒计时节点裁剪', () => {
  it('标准模式 20 秒阶段：10/5 提醒 + 3/2/1 倒数', () => {
    const s = { ...step('work'), durationMs: 20000 }
    expect(computeStepCues(s, CUE_CONFIG.standard)).toEqual({ warn: [10, 5], countdown: [3, 2, 1] })
  })

  it('5 秒阶段不再安排「还剩 10 秒」', () => {
    const s = { ...step('work'), durationMs: 5000 }
    expect(computeStepCues(s, CUE_CONFIG.standard)).toEqual({ warn: [], countdown: [3, 2, 1] })
  })

  it('极短阶段只保留可用节点', () => {
    const s = { ...step('work'), durationMs: 3000 }
    expect(computeStepCues(s, CUE_CONFIG.standard)).toEqual({ warn: [], countdown: [2, 1] })
  })

  it('精简模式不安排任何倒数或提醒', () => {
    const s = { ...step('work'), durationMs: 40000 }
    expect(computeStepCues(s, CUE_CONFIG.minimal)).toEqual({ warn: [], countdown: [] })
  })

  it('详细模式额外安排 20 秒提醒', () => {
    const s = { ...step('work'), durationMs: 40000 }
    expect(computeStepCues(s, CUE_CONFIG.detailed)).toEqual({ warn: [20, 10, 5], countdown: [3, 2, 1] })
  })
})

describe('声音事件 → 语音任务映射', () => {
  it('准备阶段：准备音效 + 准备训练', () => {
    const cues = cueForEvent(enter(step('preparation')), ctx(null))
    expect(cues[0].sfx).toBe('prepare')
    expect(cues[0].clips).toEqual(['prep_start'])
    expect(cues[0].text).toBe('準備訓練')
  })

  it('准备结束进入运动：先播训练开始，再报组轮', () => {
    const cues = cueForEvent(enter(step('work')), ctx('preparation'))
    expect(cues.map((c) => c.clips)).toEqual([
      ['session_start'],
      ['group_1', 'round_1', 'word_start']
    ])
    expect(cues[0].text).toBe('訓練開始')
    expect(cues[1].text).toBe('第一組，第一輪，開始')
  })

  it('休息结束进入运动：合并「休息结束 + 第 X 轮开始」', () => {
    const cues = cueForEvent(enter(step('rest')), ctx('work'))
    expect(cues[0].clips[0]).toBe('rest_start')
    const nextWork = { ...step('work'), round: 2 }
    const cues2 = cueForEvent(enter(nextWork), ctx('rest'))
    expect(cues2[0].clips).toEqual(['rest_end', 'round_2', 'word_start'])
  })

  it('组间休息开始/结束播报', () => {
    const cr = cueForEvent(enter(step('cycle-rest')), ctx('work'))
    expect(cr[0].clips).toEqual(['group_1', 'word_complete', 'cycle_rest_start', 'num_4', 'unit_second'])
    const w = cueForEvent(enter({ ...step('work'), cycle: 2, round: 1 }), ctx('cycle-rest'))
    expect(w[0].clips).toEqual(['cycle_rest_end', 'group_2', 'round_1', 'word_start'])
  })

  it('冷却阶段：进入冷却 + 时长播报', () => {
    const cues = cueForEvent(enter(step('cooldown')), ctx('work'))
    expect(cues[0].clips).toEqual(['cooldown_start'])
    expect(cues[1].clips).toEqual(['num_6', 'unit_second'])
  })

  it('训练完成：完成音效 + 训练完成', () => {
    const cues = cueForEvent({ type: 'session.complete', at: 0, seq: 9 }, ctx('cooldown'))
    expect(cues[0].sfx).toBe('complete')
    expect(cues[0].clips).toEqual(['workout_complete'])
  })

  it('剩余时间提醒：标准用短句，详细可报数字秒', () => {
    const warn10 = cueForEvent({ type: 'phase.warn', at: 0, seq: 3, step: step('work'), secondsLeft: 10 }, ctx('work'))
    expect(warn10[0].clips).toEqual(['rem_10'])
    expect(warn10[0].sfx).toBe('warn')
    const warn20 = cueForEvent({ type: 'phase.warn', at: 0, seq: 4, step: step('work'), secondsLeft: 20 }, ctx('work', true))
    expect(warn20[0].clips).toEqual(['rem_20'])
  })

  it('每秒滴答只有声音、不播报', () => {
    const tick = cueForEvent({ type: 'phase.tick', at: 0, seq: 31, step: step('work'), secondsLeft: 17 }, ctx('work'))
    expect(tick.length).toBe(1)
    expect(tick[0].sfx).toBe('tick_sec')
    expect(tick[0].clips).toEqual([])
    expect(tick[0].immediateSfx).toBe(true)
    expect(tick[0].priority).toBeGreaterThan(cueForEvent({ type: 'phase.countdown', at: 0, seq: 32, step: step('work'), secondsLeft: 3 }, ctx('work'))[0].priority)
  })

  it('最后 3 秒：滴答音 + 数字', () => {
    const tick = cueForEvent({ type: 'phase.countdown', at: 0, seq: 5, step: step('work'), secondsLeft: 3 }, ctx('work'))
    expect(tick[0].sfx).toBe('tick')
    expect(tick[0].clips).toEqual(['num_3'])
    expect(tick[0].priority).toBeGreaterThan(warn10Priority())
  })

  it('暂停 / 恢复 / 取消 / 跳过都有独立事件', () => {
    const pause = cueForEvent({ type: 'session.pause', at: 0, seq: 6, step: step('work') }, ctx('work'))
    const resume = cueForEvent({ type: 'session.resume', at: 0, seq: 7, step: step('work') }, ctx('work'))
    const cancel = cueForEvent({ type: 'session.cancel', at: 0, seq: 8, step: step('work') }, ctx('work'))
    expect(pause[0].sfx).toBe('pause')
    expect(resume[0].sfx).toBe('resume')
    expect(cancel[0].sfx).toBe('cancel')
    expect(new Set([pause[0].sfx, resume[0].sfx, cancel[0].sfx]).size).toBe(3)
  })

  it('恢复同步只播一次当前阶段简短播报', () => {
    const s = { ...step('work'), durationMs: 20000 }
    const resyncCues = cueForEvent({ type: 'session.resync', at: 0, seq: 7, step: s, skippedPhases: 2, remainingMs: 20000 }, ctx('rest'))
    expect(resyncCues.length).toBe(1)
    expect(resyncCues[0].clips).toEqual(['word_work', 'num_20', 'unit_second'])
    expect(resyncCues[0].priority).toBe(0)
    // 跨越多个阶段时 phase.enter 不再单独播报，避免与 resync 重复
    expect(cueForEvent(enter(s, true), ctx('rest')).length).toBe(0)
  })

  it('倒计时音效立即播放，不与语音排队', () => {
    const tick = cueForEvent({ type: 'phase.countdown', at: 0, seq: 5, step: step('work'), secondsLeft: 3 }, ctx('work'))
    expect(tick[0].immediateSfx).toBe(true)
    expect(tick[0].sfx).toBe('tick')
  })

  it('倒计时音效沿用「训练已取消」的音高走向（440→220），音量足够穿透语音', () => {
    const tick = SFX_SPECS.tick
    const cancel = SFX_SPECS.cancel
    expect(tick.slice(0, 2).map((t) => t.freq)).toEqual(cancel.slice(0, 2).map((t) => t.freq))
    expect(Math.max(...tick.map((t) => t.gain))).toBeGreaterThanOrEqual(0.4)
    expect(Math.max(...cancel.map((t) => t.gain))).toBeLessThanOrEqual(0.3)
  })

  it('凡带音效的提示都是立即发声（有语音提示必有提示音）', () => {
    const cases: EngineEvent[] = [
      enter(step('preparation')),
      enter(step('rest')),
      { type: 'phase.warn', at: 0, seq: 21, step: step('work'), secondsLeft: 5 },
      { type: 'phase.countdown', at: 0, seq: 22, step: step('work'), secondsLeft: 2 },
      { type: 'session.pause', at: 0, seq: 23, step: step('work') },
      { type: 'session.complete', at: 0, seq: 24 }
    ]
    for (const ev of cases) {
      for (const cue of cueForEvent(ev, ctx('work'))) {
        if (cue.sfx) expect(cue.immediateSfx).toBe(true)
      }
    }
  })

  it('普通话：片段 key 不变，播报文本切为普通话', () => {
    const cues = cueForEvent(enter(step('work')), ctx('preparation', false, 'zh'))
    expect(cues.map((c) => c.clips)).toEqual([
      ['session_start'],
      ['group_1', 'round_1', 'word_start']
    ])
    expect(cues[0].text).toBe('训练开始')
    expect(cues[1].text).toBe('第一组，第一轮，开始')
    const warn = cueForEvent({ type: 'phase.warn', at: 0, seq: 41, step: step('work'), secondsLeft: 10 }, ctx('work', false, 'zh'))
    expect(warn[0].clips).toEqual(['rem_10'])
    expect(warn[0].text).toBe('还有十秒')
  })

  it('clipText 按语言生成本地化文本', () => {
    expect(clipText('prep_start', 'yue')).toBe('準備訓練')
    expect(clipText('prep_start', 'zh')).toBe('准备训练')
    expect(clipText('group_3', 'zh')).toBe('第三组')
    expect(clipText('round_12', 'yue')).toBe('第十二輪')
  })

  it('cue id 以事件序号区分，便于去重', () => {
    const a = cueForEvent({ type: 'phase.countdown', at: 0, seq: 11, step: step('work'), secondsLeft: 2 }, ctx('work'))
    const b = cueForEvent({ type: 'phase.countdown', at: 0, seq: 12, step: step('work'), secondsLeft: 2 }, ctx('work'))
    expect(a[0].id).not.toBe(b[0].id)
  })
})

function warn10Priority() {
  const warn10 = cueForEvent({ type: 'phase.warn', at: 0, seq: 3, step: step('work'), secondsLeft: 10 }, ctx('work'))
  return warn10[0].priority
}
