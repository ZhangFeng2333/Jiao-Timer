import { buildPhaseSequence } from './schedule'
import { computeStepCues, CUE_CONFIG, type CueConfig, type StepCues } from './cues'
import type { EngineStatus, PhaseStep, TimerStatus, WorkoutPlan } from './types'

export interface Clock {
  now(): number
}

/**
 * 单调时钟，但返回值是 epoch 毫秒（可与持久化快照比较）。
 * 运行期间不受用户修改系统时间影响。
 */
export function createClock(): Clock {
  const offset = Date.now() - performance.now()
  return { now: () => performance.now() + offset }
}

export class FakeClock implements Clock {
  t: number
  constructor(start = 1_700_000_000_000) {
    this.t = start
  }
  now() {
    return this.t
  }
  advance(ms: number) {
    this.t += ms
  }
}

export type EngineEvent =
  | { type: 'session.start'; at: number; seq: number; step: PhaseStep }
  | { type: 'phase.enter'; at: number; seq: number; step: PhaseStep; resync: boolean }
  | { type: 'phase.exit'; at: number; seq: number; step: PhaseStep; reason: 'time' | 'skip'; silent: boolean }
  | { type: 'phase.warn'; at: number; seq: number; step: PhaseStep; secondsLeft: number }
  | { type: 'phase.countdown'; at: number; seq: number; step: PhaseStep; secondsLeft: number }
  | { type: 'phase.tick'; at: number; seq: number; step: PhaseStep; secondsLeft: number }
  | { type: 'session.pause'; at: number; seq: number; step: PhaseStep }
  | { type: 'session.resume'; at: number; seq: number; step: PhaseStep }
  | { type: 'session.skip'; at: number; seq: number; step: PhaseStep }
  | { type: 'session.restartPhase'; at: number; seq: number; step: PhaseStep }
  | { type: 'session.cancel'; at: number; seq: number; step: PhaseStep }
  | { type: 'session.complete'; at: number; seq: number }
  | { type: 'session.resync'; at: number; seq: number; step: PhaseStep; skippedPhases: number; remainingMs: number }

export type EngineEventUnion = EngineEvent
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never
export type EngineEventInput = DistributiveOmit<EngineEvent, 'seq' | 'at'> & { at?: number }

export interface SessionSnapshot {
  version: 1
  sessionId: string
  planId: string
  plan: WorkoutPlan
  status: EngineStatus
  previousStatus: TimerStatus | null
  phaseIndex: number
  phaseEnteredAt: number
  phaseDeadline: number
  remainingAtPause: number
  workoutStartedAt: number
  completedAt: number | null
  lastUpdatedAt: number
  eventSeq: number
}

let sessionCounter = 0

export class WorkoutEngine {
  readonly plan: WorkoutPlan
  readonly sessionId: string
  readonly sequence: PhaseStep[]
  private clock: Clock
  private _status: EngineStatus = 'idle'
  private _previousStatus: TimerStatus | null = null
  private _index = 0
  private _phaseEnteredAt = 0
  private _deadline = 0
  private _remainingAtPause = 0
  private _workoutStartedAt = 0
  private _completedAt: number | null = null
  private _lastUpdatedAt = 0
  private _seq = 0
  private _events: EngineEvent[] = []
  private _cues: StepCues = { warn: [], countdown: [] }
  private _fired = new Set<number>()
  private _lastTickSecond = 0
  private _cueConfig: CueConfig

  constructor(plan: WorkoutPlan, clock: Clock, cueConfig: CueConfig = CUE_CONFIG.standard) {
    this.plan = { ...plan }
    this.clock = clock
    this.sequence = buildPhaseSequence(plan)
    this.sessionId = `s${Date.now().toString(36)}${(sessionCounter += 1).toString(36)}`
    this._cueConfig = cueConfig
  }

  setCueConfig(config: CueConfig) {
    this._cueConfig = config
    this._cues = this.current ? computeStepCues(this.current, config) : { warn: [], countdown: [] }
  }

  get status(): TimerStatus {
    if (this._status === 'running') return this.current ? this.current.kind : 'completed'
    return this._status
  }

  get engineStatus(): EngineStatus {
    return this._status
  }

  get previousStatus(): TimerStatus | null {
    return this._previousStatus
  }

  get current(): PhaseStep | undefined {
    return this.sequence[this._index]
  }

  get index(): number {
    return this._index
  }

  get phaseDeadline(): number {
    return this._deadline
  }

  get phaseEnteredAt(): number {
    return this._phaseEnteredAt
  }

  get remainingAtPause(): number {
    return this._remainingAtPause
  }

  get workoutStartedAt(): number {
    return this._workoutStartedAt
  }

  get completedAt(): number | null {
    return this._completedAt
  }

  get eventSeq(): number {
    return this._seq
  }

  get isActive(): boolean {
    return this._status === 'running' || this._status === 'paused'
  }

  takeEvents(): EngineEvent[] {
    const out = this._events
    this._events = []
    return out
  }

  private emit(e: EngineEventInput): void {
    const at = e.at ?? this.clock.now()
    this._seq += 1
    this._events.push({ ...e, seq: this._seq, at } as EngineEvent)
  }

  start(now = this.clock.now()): void {
    if (this._status === 'running' || this._status === 'paused') return
    this._status = 'running'
    this._index = 0
    this._workoutStartedAt = now
    this._completedAt = null
    this._previousStatus = null
    this._fired.clear()
    if (!this.sequence.length) {
      this.complete(now)
      return
    }
    this.enterStep(0, now, false)
    this.emit({ type: 'session.start', at: now, step: this.current! })
    this._lastUpdatedAt = now
  }

  private enterStep(i: number, now: number, resync: boolean): void {
    this._index = i
    const step = this.sequence[i]
    this._phaseEnteredAt = now
    this._deadline = now + step.durationMs
    this._cues = computeStepCues(step, this._cueConfig)
    this._fired.clear()
    this._lastTickSecond = 0
    this.emit({ type: 'phase.enter', at: now, step, resync })
    this._lastUpdatedAt = now
  }

  /** 把已经越过的提醒节点标记为已处理，避免恢复/跳变后补播旧倒计时 */
  private markPastCues(now: number): void {
    this._lastTickSecond = Math.floor(Math.max(0, now - this._phaseEnteredAt) / 1000)
    const remainingSec = Math.max(0, (this._deadline - now) / 1000)
    for (const t of [...this._cues.warn, ...this._cues.countdown]) {
      if (t >= remainingSec) this._fired.add(t)
    }
  }

  tick(now = this.clock.now()): void {
    if (this._status !== 'running') return
    const step = this.current
    if (!step) return

    if (this._deadline <= now) {
      let crossed = 0
      while (this._status === 'running' && this._deadline <= now && this.current) {
        const leaving = this.current
        this.emit({ type: 'phase.exit', at: this._deadline, step: leaving, reason: 'time', silent: crossed > 0 })
        crossed += 1
        if (this._index + 1 >= this.sequence.length) {
          this.complete(Math.max(this._deadline, now))
          return
        }
        this.enterStep(this._index + 1, this._deadline, crossed > 1)
      }
      if (crossed > 0 && this._status === 'running') {
        this.markPastCues(now)
        if (crossed > 1) {
          this.emit({
            type: 'session.resync',
            step: this.current!,
            skippedPhases: crossed - 1,
            remainingMs: Math.max(0, this._deadline - now)
          })
        }
      }
      this._lastUpdatedAt = now
      return
    }

    this.emitSecondTick(step, now)
    this.emitDueCues(step, now)
  }

  /** 运动（或全程）每秒滴答：整秒边界触发，最后 3 秒交给加强版倒计时提示音 */
  private emitSecondTick(step: PhaseStep, now: number): void {
    const mode = this._cueConfig.tickEvery
    const enabled = mode === 'all' || (mode === 'work' && step.kind === 'work')
    if (!enabled) return
    const elapsedSec = Math.floor(Math.max(0, now - this._phaseEnteredAt) / 1000)
    if (elapsedSec <= this._lastTickSecond) return
    this._lastTickSecond = elapsedSec
    const remainingSec = Math.round((this._deadline - now) / 1000)
    if (remainingSec <= 0) return
    if (remainingSec <= 3) return
    this.emit({ type: 'phase.tick', step, secondsLeft: remainingSec })
  }

  private emitDueCues(step: PhaseStep, now: number): void {
    const remainingMs = this._deadline - now
    const due: Array<{ seconds: number; kind: 'warn' | 'countdown' }> = []
    for (const t of this._cues.countdown) {
      if (!this._fired.has(t) && remainingMs <= t * 1000) due.push({ seconds: t, kind: 'countdown' })
    }
    for (const t of this._cues.warn) {
      if (!this._fired.has(t) && remainingMs <= t * 1000) due.push({ seconds: t, kind: 'warn' })
    }
    if (!due.length) return
    // 一次 tick 内跨过多个节点（例如后台节流）时，只保留最接近结束的那一个
    due.sort((a, b) => a.seconds - b.seconds)
    for (const d of due) this._fired.add(d.seconds)
    const pick = due[0]
    if (pick.kind === 'countdown') {
      this.emit({ type: 'phase.countdown', step, secondsLeft: pick.seconds })
    } else {
      this.emit({ type: 'phase.warn', step, secondsLeft: pick.seconds })
    }
  }

  private complete(now: number): void {
    this._status = 'completed'
    this._completedAt = now
    this._remainingAtPause = 0
    this._lastUpdatedAt = now
    this.emit({ type: 'session.complete', at: now })
  }

  pause(now = this.clock.now()): void {
    if (this._status !== 'running') return
    const step = this.current
    if (!step) return
    this._status = 'paused'
    this._previousStatus = step.kind
    this._remainingAtPause = Math.max(0, Math.min(this._deadline - now, step.durationMs))
    this.emit({ type: 'session.pause', at: now, step })
    this._lastUpdatedAt = now
  }

  resume(now = this.clock.now()): void {
    if (this._status !== 'paused') return
    const step = this.current
    if (!step) return
    this._status = 'running'
    this._deadline = now + this._remainingAtPause
    this._phaseEnteredAt = this._deadline - step.durationMs
    this._previousStatus = null
    this.emit({ type: 'session.resume', at: now, step })
    this._lastUpdatedAt = now
  }

  skip(now = this.clock.now()): void {
    if (!this.isActive) return
    const leaving = this.current
    if (!leaving) return
    const wasPaused = this._status === 'paused'
    this.emit({ type: 'session.skip', at: now, step: leaving })
    this.emit({ type: 'phase.exit', at: now, step: leaving, reason: 'skip', silent: true })
    if (this._index + 1 >= this.sequence.length) {
      if (wasPaused) this._status = 'running'
      this.complete(now)
      return
    }
    if (wasPaused) {
      this.enterStep(this._index + 1, now, false)
      this._status = 'paused'
      this._remainingAtPause = this.current!.durationMs
    } else {
      this.enterStep(this._index + 1, now, false)
    }
    this._lastUpdatedAt = now
  }

  restartPhase(now = this.clock.now()): void {
    if (!this.isActive) return
    const step = this.current
    if (!step) return
    this._cues = computeStepCues(step, this._cueConfig)
    this._fired.clear()
    this._lastTickSecond = 0
    if (this._status === 'paused') {
      this._remainingAtPause = step.durationMs
      this._deadline = now + step.durationMs
    } else {
      this._phaseEnteredAt = now
      this._deadline = now + step.durationMs
    }
    this.emit({ type: 'session.restartPhase', at: now, step })
    this._lastUpdatedAt = now
  }

  cancel(now = this.clock.now()): void {
    if (!this.isActive) return
    const step = this.current
    if (!step) return
    this._status = 'cancelled'
    this._lastUpdatedAt = now
    this.emit({ type: 'session.cancel', at: now, step })
  }

  reset(): void {
    this._status = 'idle'
    this._previousStatus = null
    this._index = 0
    this._deadline = 0
    this._phaseEnteredAt = 0
    this._remainingAtPause = 0
    this._fired.clear()
    this._events = []
  }

  remainingMs(now = this.clock.now()): number {
    if (this._status === 'paused') return this._remainingAtPause
    if (this._status !== 'running') return 0
    const step = this.current
    if (!step) return 0
    return Math.max(0, this._deadline - now)
  }

  elapsedMs(now = this.clock.now()): number {
    if (!this._workoutStartedAt) return 0
    const end = this._completedAt ?? now
    return Math.max(0, end - this._workoutStartedAt)
  }

  snapshot(now = this.clock.now()): SessionSnapshot {
    return {
      version: 1,
      sessionId: this.sessionId,
      planId: this.plan.id,
      plan: { ...this.plan },
      status: this._status,
      previousStatus: this._previousStatus,
      phaseIndex: this._index,
      phaseEnteredAt: this._phaseEnteredAt,
      phaseDeadline: this._deadline,
      remainingAtPause: this._remainingAtPause,
      workoutStartedAt: this._workoutStartedAt,
      completedAt: this._completedAt,
      lastUpdatedAt: this._lastUpdatedAt || now,
      eventSeq: this._seq
    }
  }

  /** 从快照恢复。返回的引擎已按当前时间重新对齐（可能需要跨越多个阶段）。 */
  static restore(snapshot: SessionSnapshot, clock: Clock, cueConfig: CueConfig = CUE_CONFIG.standard): WorkoutEngine {
    const engine = new WorkoutEngine(snapshot.plan, clock, cueConfig)
    engine._status = snapshot.status
    engine._previousStatus = snapshot.previousStatus
    engine._index = Math.min(Math.max(snapshot.phaseIndex, 0), Math.max(engine.sequence.length - 1, 0))
    engine._phaseEnteredAt = snapshot.phaseEnteredAt
    engine._deadline = snapshot.phaseDeadline
    engine._remainingAtPause = snapshot.remainingAtPause
    engine._workoutStartedAt = snapshot.workoutStartedAt
    engine._completedAt = snapshot.completedAt
    engine._lastUpdatedAt = snapshot.lastUpdatedAt
    engine._seq = snapshot.eventSeq
    engine._cues = engine.current ? computeStepCues(engine.current, cueConfig) : { warn: [], countdown: [] }
    engine._fired.clear()
    if (engine._status === 'running') {
      engine._cues = engine.current ? computeStepCues(engine.current, cueConfig) : { warn: [], countdown: [] }
      const now = clock.now()
      if (engine._deadline <= now) {
        engine.tick(now)
        if (engine._status === 'running') {
          engine.emit({
            type: 'session.resync',
            at: now,
            step: engine.current!,
            skippedPhases: 0,
            remainingMs: Math.max(0, engine._deadline - now)
          })
        }
      } else {
        engine.markPastCues(now)
        engine.emit({
          type: 'session.resync',
          at: now,
          step: engine.current!,
          skippedPhases: 0,
          remainingMs: Math.max(0, engine._deadline - now)
        })
      }
    }
    return engine
  }
}
