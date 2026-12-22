export type PhaseKind = 'preparation' | 'warmup' | 'work' | 'rest' | 'cycle-rest' | 'cooldown'

export interface WorkoutPlan {
  id: string
  name: string
  preparationSeconds: number
  warmupSeconds: number
  workSeconds: number
  restSeconds: number
  roundsPerCycle: number
  cycles: number
  cycleRestSeconds: number
  cooldownSeconds: number
  createdAt: number
  updatedAt: number
}

export interface PhaseStep {
  index: number
  kind: PhaseKind
  durationMs: number
  cycle: number
  round: number
  totalCycles: number
  totalRounds: number
}

export type TimerStatus =
  | 'idle'
  | 'preparation'
  | 'warmup'
  | 'work'
  | 'rest'
  | 'cycle-rest'
  | 'cooldown'
  | 'paused'
  | 'completed'
  | 'cancelled'

export type EngineStatus = 'idle' | 'running' | 'paused' | 'completed' | 'cancelled'

export const PHASE_LABEL: Record<PhaseKind, string> = {
  preparation: '准备',
  warmup: '热身',
  work: '运动',
  rest: '休息',
  'cycle-rest': '组间休息',
  cooldown: '冷却'
}

