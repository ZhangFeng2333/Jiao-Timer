import type { PhaseKind, PhaseStep, WorkoutPlan } from './types'
import { t } from '../i18n'

export const PLAN_DEFAULT: Omit<WorkoutPlan, 'id' | 'name' | 'createdAt' | 'updatedAt'> = {
  preparationSeconds: 5,
  warmupSeconds: 0,
  workSeconds: 40,
  restSeconds: 20,
  roundsPerCycle: 4,
  cycles: 3,
  cycleRestSeconds: 60,
  cooldownSeconds: 180
}

const MAX_VALUE = 99 * 3600
const MAX_ROUNDS = 99
const MAX_CYCLES = 99

export function validatePlan(plan: WorkoutPlan): string[] {
  const errors: string[] = []
  if (!plan.name || !plan.name.trim()) errors.push(t('err.nameEmpty'))
  if (plan.name && plan.name.trim().length > 40) errors.push(t('err.nameLong'))
  const seconds: Array<[string, number]> = [
    ['phase.preparation', plan.preparationSeconds],
    ['phase.warmup', plan.warmupSeconds],
    ['phase.work', plan.workSeconds],
    ['phase.rest', plan.restSeconds],
    ['phase.cycle-rest', plan.cycleRestSeconds],
    ['phase.cooldown', plan.cooldownSeconds]
  ]
  for (const [key, v] of seconds) {
    const label = t(key)
    if (!Number.isFinite(v) || !Number.isInteger(v)) errors.push(t('err.intSec', { label }))
    else if (v < 0) errors.push(t('err.negSec', { label }))
    else if (v > MAX_VALUE) errors.push(t('err.maxSec', { label }))
  }
  if (plan.workSeconds <= 0) errors.push(t('err.workZero'))
  if (!Number.isInteger(plan.roundsPerCycle) || plan.roundsPerCycle < 1 || plan.roundsPerCycle > MAX_ROUNDS)
    errors.push(t('err.roundsRange', { max: MAX_ROUNDS }))
  if (!Number.isInteger(plan.cycles) || plan.cycles < 1 || plan.cycles > MAX_CYCLES)
    errors.push(t('err.cyclesRange', { max: MAX_CYCLES }))
  return errors
}

export function buildPhaseSequence(plan: WorkoutPlan): PhaseStep[] {
  const steps: PhaseStep[] = []
  const push = (kind: PhaseKind, seconds: number, cycle: number, round: number) => {
    if (seconds <= 0) return
    steps.push({
      index: steps.length,
      kind,
      durationMs: seconds * 1000,
      cycle,
      round,
      totalCycles: plan.cycles,
      totalRounds: plan.roundsPerCycle
    })
  }

  push('preparation', plan.preparationSeconds, 0, 0)
  push('warmup', plan.warmupSeconds, 0, 0)

  for (let cycle = 1; cycle <= plan.cycles; cycle++) {
    for (let round = 1; round <= plan.roundsPerCycle; round++) {
      push('work', plan.workSeconds, cycle, round)
      if (round < plan.roundsPerCycle) push('rest', plan.restSeconds, cycle, round)
    }
    if (cycle < plan.cycles) push('cycle-rest', plan.cycleRestSeconds, cycle, plan.roundsPerCycle)
  }

  push('cooldown', plan.cooldownSeconds, plan.cycles, 0)
  return steps
}

export function totalDurationMs(plan: WorkoutPlan): number {
  const total =
    plan.preparationSeconds +
    plan.warmupSeconds +
    plan.cycles * plan.roundsPerCycle * plan.workSeconds +
    plan.cycles * Math.max(plan.roundsPerCycle - 1, 0) * plan.restSeconds +
    Math.max(plan.cycles - 1, 0) * plan.cycleRestSeconds +
    plan.cooldownSeconds
  return total * 1000
}

export function sequenceDurationMs(steps: PhaseStep[]): number {
  return steps.reduce((sum, s) => sum + s.durationMs, 0)
}

export function createPlan(
  overrides: Partial<WorkoutPlan> = {},
  id: string = newId(),
  now: number = Date.now()
): WorkoutPlan {
  return {
    id,
    name: '我的训练',
    ...PLAN_DEFAULT,
    ...overrides,
    createdAt: now,
    updatedAt: now
  }
}

let counter = 0
export function newId(): string {
  counter += 1
  const rand = Math.random().toString(36).slice(2, 8)
  return `p${Date.now().toString(36)}${counter.toString(36)}${rand}`
}
