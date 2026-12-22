import type { PhaseStep } from './types'

export type SpeechMode = 'minimal' | 'standard' | 'detailed'

export type TickEvery = 'off' | 'work' | 'all'

export interface CueConfig {
  mode: SpeechMode
  warnAt: number[]
  countdown: number[]
  /** 每秒滴答范围：off 关闭 / work 仅运动阶段 / all 全程 */
  tickEvery: TickEvery
}

export const CUE_CONFIG: Record<SpeechMode, CueConfig> = {
  minimal: { mode: 'minimal', warnAt: [], countdown: [], tickEvery: 'work' },
  standard: { mode: 'standard', warnAt: [10, 5], countdown: [3, 2, 1], tickEvery: 'work' },
  detailed: { mode: 'detailed', warnAt: [20, 10, 5], countdown: [3, 2, 1], tickEvery: 'all' }
}

export interface StepCues {
  warn: number[]
  countdown: number[]
}

/**
 * 根据阶段时长裁剪提醒节点：阶段太短时不安排「还剩 X 秒」，
 * 避免阶段刚开始就播报或播报长句挤掉阶段切换。
 */
export function computeStepCues(step: PhaseStep, config: CueConfig): StepCues {
  const durationSec = step.durationMs / 1000
  const countdown = config.countdown.filter((t) => t < durationSec - 0.4)
  const warn = config.warnAt.filter((t) => t < durationSec - 0.4 && !countdown.includes(t))
  return {
    warn: warn.sort((a, b) => b - a),
    countdown: countdown.sort((a, b) => b - a)
  }
}
