import { durationClips, durationText, cantoneseNumber } from './numerals'
import type { EngineEvent } from './engine'
import type { PhaseStep } from './types'

export type SfxName =
  | 'prepare'
  | 'warmup'
  | 'work'
  | 'rest'
  | 'cycrest'
  | 'cooldown'
  | 'tick'
  | 'tick_sec'
  | 'warn'
  | 'complete'
  | 'pause'
  | 'resume'
  | 'skip'
  | 'cancel'

export interface CueItem {
  id: string
  priority: number
  sfx?: SfxName
  /** 音效到点立即播放，不排队等语音（倒计时滴答用，保证打点准时） */
  immediateSfx?: boolean
  clips: string[]
  text: string
  phaseIndex: number
}

export type VoiceLanguage = 'yue' | 'zh' | 'guilin'

/** 粤语短句音频片段表（key → 粤语文本） */
export const CLIP_TEXT_YUE: Record<string, string> = {
  prep_start: '準備訓練',
  prep_5: '五秒後開始',
  session_start: '訓練開始',
  warmup_start: '開始熱身',
  rest_start: '開始休息',
  rest_end: '休息結束',
  cycle_rest_start: '組間休息',
  cycle_rest_end: '組間休息結束',
  cooldown_start: '所有組已完成，進入冷卻階段',
  workout_complete: '訓練完成，全部結束',
  paused: '已暫停',
  resumed: '繼續訓練',
  cancelled: '訓練已取消',
  skipped: '已跳過',
  rem_5: '仲有五秒',
  rem_10: '仲有十秒',
  rem_15: '仲有十五秒',
  rem_20: '仲有二十秒',
  rem_30: '仲有三十秒',
  word_start: '開始',
  word_complete: '完成',
  word_work: '運動',
  word_rest: '休息',
  word_cooldown: '冷卻',
  unit_second: '秒',
  unit_minute: '分鐘'
}

/** 普通话短句音频片段表（同一批 key） */
export const CLIP_TEXT_ZH: Record<string, string> = {
  prep_start: '准备训练',
  prep_5: '五秒后开始',
  session_start: '训练开始',
  warmup_start: '开始热身',
  rest_start: '开始休息',
  rest_end: '休息结束',
  cycle_rest_start: '组间休息',
  cycle_rest_end: '组间休息结束',
  cooldown_start: '所有组已完成，进入冷却阶段',
  workout_complete: '训练完成，全部结束',
  paused: '已暂停',
  resumed: '继续训练',
  cancelled: '训练已取消',
  skipped: '已跳过',
  rem_5: '还有五秒',
  rem_10: '还有十秒',
  rem_15: '还有十五秒',
  rem_20: '还有二十秒',
  rem_30: '还有三十秒',
  word_start: '开始',
  word_complete: '完成',
  word_work: '运动',
  word_rest: '休息',
  word_cooldown: '冷却',
  unit_second: '秒',
  unit_minute: '分钟'
}

export const CLIP_TEXT = CLIP_TEXT_YUE

export function clipText(clip: string, lang: VoiceLanguage = 'yue'): string {
  const yue = lang === 'yue'
  const table = yue ? CLIP_TEXT_YUE : CLIP_TEXT_ZH
  if (table[clip]) return table[clip]
  const n = Number(clip.split('_')[1])
  if (clip.startsWith('num_')) return cantoneseNumber(n)
  if (clip.startsWith('group_')) return `第${cantoneseNumber(n)}${yue ? '組' : '组'}`
  if (clip.startsWith('round_')) return `第${cantoneseNumber(n)}${yue ? '輪' : '轮'}`
  return ''
}

export function groupClip(n: number): string | null {
  return n >= 1 && n <= 20 ? `group_${n}` : null
}

export function roundClip(n: number): string | null {
  return n >= 1 && n <= 20 ? `round_${n}` : null
}

function clipsText(clips: string[], lang: VoiceLanguage): string {
  return clips.map((c) => clipText(c, lang)).join('，')
}

const P = { critical: 0, important: 1, warning: 2, tick: 3, second: 4 }

export interface CueContext {
  firstStep: boolean
  hasPrepOrWarmup: boolean
  prevKind: string | null
  detailed: boolean
  lang?: VoiceLanguage
}

/**
 * 引擎事件 → 声音任务（纯函数，便于测试）。
 * 声音事件矩阵见 docs/AUDIO_DESIGN.md。
 */
export function cueForEvent(ev: EngineEvent, ctx: CueContext): CueItem[] {
  const phaseIndex = 'step' in ev ? ev.step.index : -1
  const mk = (id: string, priority: number, sfx: SfxName | undefined, clips: string[]): CueItem => ({
    id: `${ev.seq}:${id}`,
    priority,
    sfx,
    // 带音效的提示一律「音效立即响、语音稍后跟」：有语音提示的地方一定有提示音
    immediateSfx: !!sfx,
    clips,
    text: clipsText(clips, ctx.lang || 'yue'),
    phaseIndex
  })

  switch (ev.type) {
    case 'phase.enter': {
      const step = ev.step
      const out: CueItem[] = []
      if (ev.resync) {
        // 跨越多个阶段的恢复：由 session.resync 统一播报一次，避免重复
        return out
      }
      if (step.kind === 'preparation') {
        out.push(mk('prepare', P.critical, 'prepare', ['prep_start']))
        if (step.durationMs >= 8000) out.push(mk('prepare5', P.important, undefined, ['prep_5']))
      } else if (step.kind === 'warmup') {
        out.push(mk('warmup', P.critical, 'warmup', ['warmup_start']))
      } else if (step.kind === 'work') {
        const g = groupClip(step.cycle)
        const r = roundClip(step.round)
        const body = [...(g ? [g] : []), ...(r ? [r] : []), 'word_start']
        if (ctx.firstStep || ctx.prevKind === 'preparation' || ctx.prevKind === 'warmup') {
          out.push(mk('start', P.critical, ctx.prevKind === 'warmup' ? 'warmup' : 'prepare', ['session_start']))
          out.push(mk('work', P.critical, 'work', body))
        } else if (ctx.prevKind === 'rest') {
          out.push(mk('work', P.critical, 'work', ['rest_end', ...(r ? [r] : []), 'word_start']))
        } else if (ctx.prevKind === 'cycle-rest') {
          out.push(mk('work', P.critical, 'work', ['cycle_rest_end', ...body]))
        } else {
          out.push(mk('work', P.critical, 'work', body))
        }
      } else if (step.kind === 'rest') {
        out.push(
          mk('rest', P.critical, 'rest', ['rest_start', ...durationClips(Math.round(step.durationMs / 1000))])
        )
      } else if (step.kind === 'cycle-rest') {
        const g = groupClip(step.cycle)
        out.push(
          mk('cycrest', P.critical, 'cycrest', [
            ...(g ? [g] : []),
            'word_complete',
            'cycle_rest_start',
            ...durationClips(Math.round(step.durationMs / 1000))
          ])
        )
      } else if (step.kind === 'cooldown') {
        out.push(mk('cooldown', P.critical, 'cooldown', ['cooldown_start']))
        out.push(mk('cooldownDur', P.important, undefined, durationClips(Math.round(step.durationMs / 1000))))
      }
      return out
    }
    case 'phase.warn': {
      const s = ev.secondsLeft
      const phrase = `rem_${s}`
      const clips = (ctx.lang === 'yue' ? CLIP_TEXT_YUE : CLIP_TEXT_ZH)[phrase]
        ? ctx.detailed || s === 5 || s === 10
          ? [phrase]
          : [`num_${s}`, 'unit_second']
        : [`num_${s}`, 'unit_second']
      return [mk(`warn${s}`, P.warning, 'warn', clips)]
    }
    case 'phase.countdown': {
      return [mk(`tick${ev.secondsLeft}`, P.tick, 'tick', [`num_${ev.secondsLeft}`])]
    }
    case 'phase.tick': {
      // 每秒滴答：只有声音，不播报
      return [mk(`sec${ev.secondsLeft}`, P.second, 'tick_sec', [])]
    }
    case 'session.pause':
      return [mk('pause', P.critical, 'pause', ['paused'])]
    case 'session.resume':
      return [mk('resume', P.critical, 'resume', ['resumed'])]
    case 'session.skip':
      return [mk('skip', P.important, 'skip', ['skipped'])]
    case 'session.restartPhase':
      return []
    case 'session.cancel':
      return [mk('cancel', P.critical, 'cancel', ['cancelled'])]
    case 'session.complete':
      return [mk('complete', P.critical, 'complete', ['workout_complete'])]
    case 'session.resync': {
      const step = ev.step
      const word = phaseWordClip(step.kind)
      const seconds = Math.max(1, Math.round(ev.remainingMs / 1000))
      return [mk('resync', P.critical, undefined, [word, ...durationClips(seconds)])]
    }
    case 'phase.exit':
    case 'session.start':
      return []
    default:
      return []
  }
}

function phaseWordClip(kind: PhaseStep['kind']): string {
  switch (kind) {
    case 'work':
      return 'word_work'
    case 'rest':
      return 'word_rest'
    case 'cycle-rest':
      return 'cycle_rest_start'
    case 'cooldown':
      return 'word_cooldown'
    case 'preparation':
      return 'prep_start'
    default:
      return 'warmup_start'
  }
}

export function describeStep(step: PhaseStep): string {
  return `${step.kind} c${step.cycle} r${step.round} ${durationText(step.durationMs / 1000)}`
}
