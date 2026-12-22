import { describe, expect, it } from 'vitest'
import { buildPhaseSequence, sequenceDurationMs, totalDurationMs, validatePlan } from '../src/core/schedule'
import { makePlan } from './helpers'

describe('阶段序列', () => {
  it('任务书 12.1 样例：顺序、阶段数、总时长完全一致', () => {
    const plan = makePlan()
    const steps = buildPhaseSequence(plan)
    expect(steps.map((s) => s.kind)).toEqual([
      'preparation',
      'work',
      'rest',
      'work',
      'cycle-rest',
      'work',
      'rest',
      'work',
      'cooldown'
    ])
    expect(steps.map((s) => `${s.kind}:${s.cycle}:${s.round}`)).toEqual([
      'preparation:0:0',
      'work:1:1',
      'rest:1:1',
      'work:1:2',
      'cycle-rest:1:2',
      'work:2:1',
      'rest:2:1',
      'work:2:2',
      'cooldown:2:0'
    ])
    expect(sequenceDurationMs(steps)).toBe(39000)
    expect(totalDurationMs(plan)).toBe(39000)
  })

  it('最后一轮后不进入普通 Rest，最后一组后不进入 Cycle Rest', () => {
    const steps = buildPhaseSequence(makePlan())
    const restAfterLastRoundWork = steps.filter((s) => s.kind === 'rest' && s.round === 2)
    expect(restAfterLastRoundWork.length).toBe(0)
    const cycleRestOfLastCycle = steps.filter((s) => s.kind === 'cycle-rest' && s.cycle === 2)
    expect(cycleRestOfLastCycle.length).toBe(0)
  })

  it('单组单轮：无 Rest、无 Cycle Rest', () => {
    const plan = makePlan({ roundsPerCycle: 1, cycles: 1, preparationSeconds: 0, cooldownSeconds: 0 })
    const steps = buildPhaseSequence(plan)
    expect(steps.map((s) => s.kind)).toEqual(['work'])
    expect(sequenceDurationMs(steps)).toBe(totalDurationMs(plan))
  })

  it('可选阶段为 0 时跳过', () => {
    const plan = makePlan({ preparationSeconds: 0, warmupSeconds: 0, cooldownSeconds: 0, cycleRestSeconds: 0 })
    const steps = buildPhaseSequence(plan)
    expect(steps.some((s) => s.kind === 'preparation')).toBe(false)
    expect(steps.some((s) => s.kind === 'cooldown')).toBe(false)
    expect(steps.some((s) => s.kind === 'cycle-rest')).toBe(false)
    expect(sequenceDurationMs(steps)).toBe(totalDurationMs(plan))
  })

  it('Warm-up 只执行一次且在所有 Cycle 之前', () => {
    const steps = buildPhaseSequence(makePlan({ warmupSeconds: 8 }))
    expect(steps.filter((s) => s.kind === 'warmup').length).toBe(1)
    expect(steps[0].kind).toBe('preparation')
    expect(steps[1].kind).toBe('warmup')
    expect(sequenceDurationMs(steps)).toBe(totalDurationMs(makePlan({ warmupSeconds: 8 })))
  })

  it('总时长公式与阶段序列时长在多组多轮下保持一致', () => {
    const plan = makePlan({ roundsPerCycle: 4, cycles: 3, cycleRestSeconds: 60, cooldownSeconds: 180 })
    expect(sequenceDurationMs(buildPhaseSequence(plan))).toBe(totalDurationMs(plan))
  })

  it('方案校验：负数 / 非法轮数组数 / 空名称 / 运动为 0', () => {
    expect(validatePlan(makePlan({ workSeconds: -1 })).length).toBeGreaterThan(0)
    expect(validatePlan(makePlan({ roundsPerCycle: 0 })).length).toBeGreaterThan(0)
    expect(validatePlan(makePlan({ cycles: 1.5 })).length).toBeGreaterThan(0)
    expect(validatePlan(makePlan({ name: '   ' })).length).toBeGreaterThan(0)
    expect(validatePlan(makePlan({ workSeconds: 0 })).length).toBeGreaterThan(0)
    expect(validatePlan(makePlan({ preparationSeconds: 0, workSeconds: 1 })).length).toBe(0)
  })
})
