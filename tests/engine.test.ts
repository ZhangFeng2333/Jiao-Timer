import { describe, expect, it } from 'vitest'
import { FakeClock, WorkoutEngine } from '../src/core/engine'
import { CUE_CONFIG } from '../src/core/cues'
import { makePlan } from './helpers'

function setup(overrides = {}) {
  const clock = new FakeClock()
  const plan = makePlan(overrides)
  const engine = new WorkoutEngine(plan, clock, CUE_CONFIG.standard)
  return { clock, plan, engine }
}

describe('计时引擎与状态机', () => {
  it('自动推进完整流程并按时间精确切换阶段', () => {
    const { clock, engine } = setup()
    engine.start()
    const kinds: string[] = []
    for (const e of engine.takeEvents()) if (e.type === 'phase.enter') kinds.push(e.step.kind)
    // 逐秒推进 39 秒
    for (let i = 0; i < 39; i++) {
      clock.advance(1000)
      engine.tick()
      for (const e of engine.takeEvents()) if (e.type === 'phase.enter') kinds.push(e.step.kind)
    }
    expect(engine.engineStatus).toBe('completed')
    expect(kinds).toEqual([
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
    expect(engine.completedAt! - engine.workoutStartedAt).toBe(39000)
  })

  it('暂停冻结剩余时间，恢复后按剩余时间继续', () => {
    const { clock, engine } = setup()
    engine.start()
    clock.advance(2000)
    engine.pause()
    expect(engine.status).toBe('paused')
    const remaining = engine.remainingMs()
    expect(remaining).toBe(1000)
    clock.advance(60000)
    expect(engine.remainingMs()).toBe(1000)
    engine.resume()
    expect(engine.remainingMs()).toBe(1000)
    clock.advance(1000)
    engine.tick()
    expect(engine.current!.kind).toBe('work')
  })

  it('暂停时恰好到达阶段终点：恢复后立刻进入下一阶段', () => {
    const { clock, engine } = setup()
    engine.start()
    clock.advance(3000)
    engine.pause()
    expect(engine.remainingMs()).toBe(0)
    engine.resume()
    clock.advance(1)
    engine.tick()
    expect(engine.current!.kind).toBe('work')
  })

  it('跳过当前阶段进入下一合法阶段，最后一阶段跳过后完成', () => {
    const { engine } = setup({ preparationSeconds: 0, cooldownSeconds: 0, roundsPerCycle: 1, cycles: 1 })
    engine.start()
    expect(engine.current!.kind).toBe('work')
    engine.skip()
    expect(engine.engineStatus).toBe('completed')
  })

  it('重来当前阶段重置为完整时长', () => {
    const { clock, engine } = setup()
    engine.start()
    clock.advance(2000)
    engine.restartPhase()
    expect(engine.remainingMs()).toBe(3000)
  })

  it('取消后不再推进并记录 cancelled', () => {
    const { clock, engine } = setup()
    engine.start()
    clock.advance(1000)
    engine.cancel()
    expect(engine.status).toBe('cancelled')
    clock.advance(5000)
    engine.tick()
    expect(engine.status).toBe('cancelled')
    expect(engine.remainingMs()).toBe(0)
  })

  it('后台恢复跨越多个阶段：只播报一次同步，不补播历史倒计时', () => {
    const { clock, engine } = setup()
    engine.start()
    engine.takeEvents()
    // 模拟标签页被冻结 12 秒：3(prep)+5(work)+3(rest)+1 = 12 → 进入第三轮 work（cycle1 round2）
    clock.advance(12000)
    engine.tick()
    const events = engine.takeEvents()
    const enters = events.filter((e) => e.type === 'phase.enter')
    const countdowns = events.filter((e) => e.type === 'phase.countdown' || e.type === 'phase.warn')
    expect(engine.current!.kind).toBe('work')
    expect(enters.length).toBe(3)
    expect(enters[enters.length - 1].resync).toBe(true)
    expect(countdowns.length).toBe(0)
    expect(events.some((e) => e.type === 'session.resync')).toBe(true)
  })

  it('阶段结束事件幂等：同一时刻重复 tick 不会重复进入阶段', () => {
    const { clock, engine } = setup()
    engine.start()
    engine.takeEvents()
    clock.advance(3000)
    engine.tick()
    const first = engine.takeEvents().filter((e) => e.type === 'phase.enter').length
    engine.tick()
    engine.tick()
    const again = engine.takeEvents().filter((e) => e.type === 'phase.enter').length
    expect(first).toBe(1)
    expect(again).toBe(0)
  })

  it('快速重复 start / pause 不产生多实例推进', () => {
    const { clock, engine } = setup()
    engine.start()
    engine.start()
    engine.pause()
    engine.pause()
    clock.advance(500)
    engine.tick()
    expect(engine.engineStatus).toBe('paused')
    engine.resume()
    engine.resume()
    clock.advance(3000)
    engine.tick()
    expect(engine.current!.kind).toBe('work')
  })

  it('极短阶段（1 秒）能正确推进', () => {
    const clock = new FakeClock()
    const plan = makePlan({ preparationSeconds: 1, workSeconds: 1, restSeconds: 1, roundsPerCycle: 2, cycles: 1, cycleRestSeconds: 0, cooldownSeconds: 0 })
    const engine = new WorkoutEngine(plan, clock, CUE_CONFIG.standard)
    engine.start()
    for (let i = 0; i < 4; i++) {
      clock.advance(1000)
      engine.tick()
    }
    expect(engine.engineStatus).toBe('completed')
  })

  it('最后 3 秒倒计时按节点触发且不重复', () => {
    const clock = new FakeClock()
    const plan = makePlan({ preparationSeconds: 0, workSeconds: 10, restSeconds: 0, roundsPerCycle: 1, cycles: 1, cycleRestSeconds: 0, cooldownSeconds: 0 })
    const engine = new WorkoutEngine(plan, clock, CUE_CONFIG.standard)
    engine.start()
    const ticks: number[] = []
    for (let i = 0; i < 10; i++) {
      clock.advance(1000)
      engine.tick()
      for (const e of engine.takeEvents()) if (e.type === 'phase.countdown') ticks.push(e.secondsLeft)
    }
    expect(ticks).toEqual([3, 2, 1])
  })

  it('运动阶段每秒滴答：从开始数到剩 4 秒，最后 3 秒交给加强倒计时提示音', () => {
    const clock = new FakeClock()
    const plan = makePlan({ preparationSeconds: 0, workSeconds: 8, restSeconds: 0, roundsPerCycle: 1, cycles: 1, cycleRestSeconds: 0, cooldownSeconds: 0 })
    const engine = new WorkoutEngine(plan, clock, { ...CUE_CONFIG.standard, tickEvery: 'work' })
    engine.start()
    engine.takeEvents()
    const ticks: number[] = []
    for (let i = 0; i < 8; i++) {
      clock.advance(1000)
      engine.tick()
      for (const e of engine.takeEvents()) if (e.type === 'phase.tick') ticks.push(e.secondsLeft)
    }
    expect(ticks).toEqual([7, 6, 5, 4])
  })

  it('每秒滴答默认只作用于运动阶段，准备/休息阶段不响', () => {
    const clock = new FakeClock()
    const plan = makePlan({ preparationSeconds: 3, workSeconds: 5, restSeconds: 3, roundsPerCycle: 2, cycles: 1, cycleRestSeconds: 0, cooldownSeconds: 0 })
    const engine = new WorkoutEngine(plan, clock, { ...CUE_CONFIG.standard, tickEvery: 'work' })
    engine.start()
    engine.takeEvents()
    const byKind: Record<string, number> = {}
    for (let i = 0; i < 19; i++) {
      clock.advance(1000)
      engine.tick()
      for (const e of engine.takeEvents()) {
        if (e.type === 'phase.tick') byKind[e.step.kind] = (byKind[e.step.kind] || 0) + 1
      }
    }
    expect(byKind.preparation || 0).toBe(0)
    expect(byKind.rest || 0).toBe(0)
    expect(byKind.work).toBeGreaterThan(0)
  })

  it('tickEvery=all 时休息阶段也每秒滴答；off 时全程不滴答', () => {
    const clockA = new FakeClock()
    const plan = makePlan({ preparationSeconds: 0, workSeconds: 5, restSeconds: 5, roundsPerCycle: 2, cycles: 1, cycleRestSeconds: 0, cooldownSeconds: 0 })
    const a = new WorkoutEngine(plan, clockA, { ...CUE_CONFIG.standard, tickEvery: 'all' })
    a.start()
    a.takeEvents()
    let restTicks = 0
    for (let i = 0; i < 15; i++) {
      clockA.advance(1000)
      a.tick()
      for (const e of a.takeEvents()) if (e.type === 'phase.tick' && e.step.kind === 'rest') restTicks += 1
    }
    expect(restTicks).toBeGreaterThan(0)

    const clockB = new FakeClock()
    const b = new WorkoutEngine(plan, clockB, { ...CUE_CONFIG.standard, tickEvery: 'off' })
    b.start()
    b.takeEvents()
    let any = 0
    for (let i = 0; i < 15; i++) {
      clockB.advance(1000)
      b.tick()
      for (const e of b.takeEvents()) if (e.type === 'phase.tick') any += 1
    }
    expect(any).toBe(0)
  })

  it('快照与恢复：暂停状态可完整还原', () => {
    const { clock, engine } = setup()
    engine.start()
    clock.advance(2000)
    engine.pause()
    const snap = engine.snapshot()
    const restored = WorkoutEngine.restore(snap, clock, CUE_CONFIG.standard)
    expect(restored.status).toBe('paused')
    expect(restored.current!.kind).toBe('preparation')
    expect(restored.remainingMs()).toBe(1000)
  })

  it('快照恢复：运行中跨过全部阶段则直接完成', () => {
    const { clock, engine } = setup()
    engine.start()
    clock.advance(4000)
    const snap = engine.snapshot()
    clock.advance(120000)
    const restored = WorkoutEngine.restore(snap, clock, CUE_CONFIG.standard)
    expect(restored.engineStatus).toBe('completed')
  })

  it('方案快照隔离：训练中使用副本，不受后续编辑影响', () => {
    const { engine, plan } = setup()
    plan.workSeconds = 999
    expect(engine.plan.workSeconds).toBe(5)
  })
})
