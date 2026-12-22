import type { WorkoutPlan } from '../src/core/types'
import { createPlan } from '../src/core/schedule'

export function makePlan(overrides: Partial<WorkoutPlan> = {}): WorkoutPlan {
  return createPlan(
    {
      name: 'test',
      preparationSeconds: 3,
      warmupSeconds: 0,
      workSeconds: 5,
      restSeconds: 3,
      roundsPerCycle: 2,
      cycles: 2,
      cycleRestSeconds: 4,
      cooldownSeconds: 6,
      ...overrides
    },
    'plan-test',
    1700000000000
  )
}
