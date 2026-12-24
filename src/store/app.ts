import { reactive } from 'vue'
import { createClock, WorkoutEngine, type EngineEvent } from '../core/engine'
import { CUE_CONFIG } from '../core/cues'
import { buildPhaseSequence, newId, totalDurationMs, validatePlan, createPlan } from '../core/schedule'
import type { PhaseKind, TimerStatus, WorkoutPlan } from '../core/types'
import { cueForEvent, type CueContext, type CueItem } from '../core/voices'
import { audioEngine } from '../audio/audioEngine'
import { setUiLocale, t } from '../i18n'
import {
  DEFAULT_SETTINGS,
  localStore,
  type AppSettings,
  type HistoryRecord,
  type Meta
} from '../storage/localStore'

export type ViewName = 'home' | 'editor' | 'player' | 'settings' | 'history'

export interface LiveState {
  active: boolean
  status: TimerStatus
  phaseKind: PhaseKind | null
  stepIndex: number
  stepCount: number
  remainingMs: number
  phaseDurationMs: number
  cycle: number
  round: number
  totalCycles: number
  totalRounds: number
  nextKind: PhaseKind | null
  nextDurationMs: number
  nextCycle: number
  nextRound: number
  elapsedMs: number
  totalMs: number
  planName: string
  planId: string
  audioNote: string
}

export const state = reactive({
  view: 'home' as ViewName,
  plans: [] as WorkoutPlan[],
  editing: null as WorkoutPlan | null,
  editingIsNew: false,
  settings: { ...DEFAULT_SETTINGS } as AppSettings,
  history: [] as HistoryRecord[],
  meta: { lastPlanId: null, lastUpdatedAt: 0 } as Meta,
  toast: '',
  notice: '',
  audioHint: '',
  audioLog: [] as string[],
  live: {
    active: false,
    status: 'idle',
    phaseKind: null,
    stepIndex: 0,
    stepCount: 0,
    remainingMs: 0,
    phaseDurationMs: 0,
    cycle: 0,
    round: 0,
    totalCycles: 0,
    totalRounds: 0,
    nextKind: null,
    nextDurationMs: 0,
    nextCycle: 0,
    nextRound: 0,
    elapsedMs: 0,
    totalMs: 0,
    planName: '',
    planId: '',
    audioNote: ''
  } as LiveState
})

let engine: WorkoutEngine | null = null
let loop: number | null = null
let lastPersist = 0
let lastKind: PhaseKind | null = null
let toastTimer: number | null = null
let wakeLock: WakeLockSentinel | null = null

export function cueConfigFor(s: AppSettings) {
  const base = CUE_CONFIG[s.speechMode] || CUE_CONFIG.standard
  const config = { ...base, tickEvery: s.tickEvery || base.tickEvery }
  if (s.countdownEnabled) return config
  return { ...config, countdown: [] }
}

function showToast(text: string, ms = 2200) {
  state.toast = text
  if (toastTimer) window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    state.toast = ''
  }, ms)
}

let themeWatcherBound = false

/** 解析并应用主题：system 时跟随 prefers-color-scheme */
export function applyTheme(): void {
  const mode = state.settings.theme || 'system'
  const prefersLight =
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: light)').matches
      : false
  const resolved = mode === 'system' ? (prefersLight ? 'light' : 'dark') : mode
  document.documentElement.dataset.theme = resolved
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', resolved === 'light' ? '#f2f2f5' : '#080808')
  if (!themeWatcherBound && window.matchMedia) {
    themeWatcherBound = true
    const mq = window.matchMedia('(prefers-color-scheme: light)')
    const handler = () => {
      if ((state.settings.theme || 'system') === 'system') applyTheme()
    }
    if (mq.addEventListener) mq.addEventListener('change', handler)
    else if (mq.addListener) mq.addListener(handler)
  }
}

export function initApp(): void {
  state.settings = localStore.loadSettings()
  applyTheme()
  setUiLocale(state.settings.uiLocale || 'zh')
  state.plans = localStore.loadPlans()
  state.history = localStore.loadHistory()
  state.meta = localStore.loadMeta()
  if (!state.plans.length) {
    const seed = createPlan({ name: '我的训练' })
    state.plans = [seed]
    localStore.savePlans(state.plans)
  }
  applyAudioSettings()
  void audioEngine.init().then(() => {
    if (!audioEngine.ready) state.live.audioNote = audioEngine.unavailableReason || '语音片段不可用'
  })
  document.addEventListener('visibilitychange', onVisibilityChange)
  attachGestureUnlock()
  restoreSession()
  startLoop()
}

/** 浏览器自动播放限制：刷新恢复的会话没有用户手势，音频上下文处于挂起状态。
 *  用户任意一次点击/按键后解锁音频，并补播一次当前阶段同步播报。 */
function attachGestureUnlock(): void {
  const events = ['pointerdown', 'touchstart', 'touchend', 'click', 'keydown'] as const
  let lastKick = 0
  const handler = () => {
    const now = Date.now()
    if (now - lastKick < 400) return
    lastKick = now
    const wasRunning = audioEngine.diagnostics().ctxState === 'running'
    const ok = audioEngine.unlock()
    if (!ok) return
    window.setTimeout(() => {
      const running = audioEngine.diagnostics().ctxState === 'running'
      if (!running) {
        if (state.settings.soundEnabled) state.audioHint = t('pl.unlock')
        return
      }
      state.audioHint = ''
      if (!wasRunning && engine && engine.isActive) playSyncCue()
    }, 260)
  }
  for (const ev of events) window.addEventListener(ev, handler, true)
}

function playSyncCue(): void {
  if (!engine) return
  const step = engine.current
  if (!step) return
  const cues: CueItem[] = cueForEvent(
    {
      type: 'session.resync',
      at: Date.now(),
      seq: engine.eventSeq + 1000000,
      step,
      skippedPhases: 0,
      remainingMs: engine.remainingMs()
    },
    {
      firstStep: false,
      hasPrepOrWarmup: false,
      prevKind: null,
      detailed: state.settings.speechMode === 'detailed',
      lang: state.settings.language || 'yue'
    }
  )
  for (const cue of cues) dispatchCue(cue)
}

function applyAudioSettings(): void {
  const s = state.settings
  audioEngine.setSettings({
    soundEnabled: s.soundEnabled,
    sfxEnabled: s.sfxEnabled,
    speechEnabled: s.speechEnabled
  })
  audioEngine.setLanguage(s.language || 'yue')
  audioEngine.setVoice(s.voice)
}

export function saveSettings(patch: Partial<AppSettings>): void {
  state.settings = { ...state.settings, ...patch, version: 1 }
  localStore.saveSettings(state.settings)
  if (patch.uiLocale) setUiLocale(patch.uiLocale)
  if (patch.theme) applyTheme()
  applyAudioSettings()
}

export function saveDefaults(patch: Partial<AppSettings['defaults']>): void {
  state.settings = {
    ...state.settings,
    defaults: { ...state.settings.defaults, ...patch }
  }
  localStore.saveSettings(state.settings)
}

function persistPlans(): void {
  localStore.savePlans(state.plans)
}

export function setPlans(plans: WorkoutPlan[]): void {
  state.plans = plans
  persistPlans()
}

export function openEditor(planId?: string): void {
  if (planId) {
    const found = state.plans.find((p) => p.id === planId)
    if (found) {
      state.editing = { ...found }
      state.editingIsNew = false
      state.view = 'editor'
      return
    }
  }
  state.editing = createPlan({ name: '新训练', ...state.settings.defaults }, newId(), Date.now())
  state.editingIsNew = true
  state.view = 'editor'
}

export function updateEditing(patch: Partial<WorkoutPlan>): void {
  if (!state.editing) return
  state.editing = { ...state.editing, ...patch }
}

export function saveEditing(): boolean {
  const plan = state.editing
  if (!plan) return false
  const errors = validatePlan(plan)
  if (errors.length) {
    showToast(errors[0])
    return false
  }
  const now = Date.now()
  const saved: WorkoutPlan = { ...plan, updatedAt: now }
  const idx = state.plans.findIndex((p) => p.id === saved.id)
  if (idx >= 0) state.plans.splice(idx, 1, saved)
  else state.plans.unshift(saved)
  persistPlans()
  state.editing = null
  state.view = 'home'
  showToast(t('toast.saved'))
  return true
}

export function duplicatePlan(planId: string): void {
  const src = state.plans.find((p) => p.id === planId)
  if (!src) return
  const copy: WorkoutPlan = {
    ...src,
    id: newId(),
    name: src.name + ' 副本',
    createdAt: Date.now(),
    updatedAt: Date.now()
  }
  state.plans.unshift(copy)
  persistPlans()
  showToast(t('toast.copied'))
}

export function deletePlan(planId: string): void {
  state.plans = state.plans.filter((p) => p.id !== planId)
  persistPlans()
  if (state.meta.lastPlanId === planId) {
    state.meta = { ...state.meta, lastPlanId: null }
    localStore.saveMeta(state.meta)
  }
  showToast(t('toast.deleted'))
}

/* ---------- 训练会话控制 ---------- */

function pushHistory(status: 'completed' | 'cancelled'): void {
  if (!engine) return
  const now = Date.now()
  const record: HistoryRecord = {
    id: newId(),
    planId: engine.plan.id,
    planName: engine.plan.name,
    startedAt: engine.workoutStartedAt,
    endedAt: engine.completedAt ?? now,
    status,
    plannedSeconds: Math.round(totalDurationMs(engine.plan) / 1000),
    elapsedSeconds: Math.round(engine.elapsedMs(now) / 1000)
  }
  state.history = [record, ...state.history].slice(0, 100)
  localStore.saveHistory(state.history)
}

function logAudio(text: string): void {
  const now = new Date()
  const pad = (n: number) => (n < 10 ? '0' + n : String(n))
  const stamp = pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds())
  state.audioLog = [stamp + ' ' + text, ...state.audioLog].slice(0, 10)
}

function dispatchCue(cue: CueItem): void {
  const settings = state.settings
  logAudio((cue.sfx ? '[' + cue.sfx + '] ' : '') + cue.text)
  if (cue.priority <= 1 && settings.vibration && navigator.vibrate) {
    try {
      navigator.vibrate(cue.priority === 0 ? 140 : 70)
    } catch {
      /* ignore */
    }
  }
  const usable = audioEngine.ready && audioEngine.hasClips(cue.clips)
  if (cue.immediateSfx && cue.sfx) {
    // 倒计时音效立即发声；数字语音延后 220ms，避免把滴答声盖住
    audioEngine.playSfx(cue.sfx)
    if (usable) {
      const item: CueItem = { ...cue, sfx: undefined }
      window.setTimeout(() => audioEngine.enqueue(item), 220)
    } else if (settings.soundEnabled && settings.speechEnabled && cue.clips.length) {
      window.setTimeout(() => audioEngine.fallbackSpeak(cue.text), 220)
    }
    return
  }
  if (usable) {
    audioEngine.enqueue(cue)
    return
  }
  if (cue.sfx) audioEngine.playSfx(cue.sfx)
  if (settings.soundEnabled && settings.speechEnabled && cue.clips.length) {
    audioEngine.fallbackSpeak(cue.text)
  }
}

function handleEvents(events: EngineEvent[]): void {
  for (const ev of events) {
    if ('step' in ev) audioEngine.onPhaseChange(ev.step.index)
    const ctx: CueContext = {
      firstStep: 'step' in ev ? ev.step.index === 0 : false,
      hasPrepOrWarmup: false,
      prevKind: lastKind,
      detailed: state.settings.speechMode === 'detailed',
      lang: state.settings.language || 'yue'
    }
    for (const cue of cueForEvent(ev, ctx)) dispatchCue(cue)
    if (ev.type === 'phase.enter') lastKind = ev.step.kind
    if (ev.type === 'session.complete') {
      pushHistory('completed')
      localStore.clearSnapshot()
      releaseWakeLock()
    }
    if (ev.type === 'session.cancel') {
      pushHistory('cancelled')
      localStore.clearSnapshot()
      releaseWakeLock()
    }
  }
}

function updateLive(): void {
  const live = state.live
  if (!engine) {
    live.active = false
    live.status = 'idle'
    live.phaseKind = null
    return
  }
  const step = engine.current
  live.status = engine.status
  live.active = engine.isActive
  live.stepIndex = engine.index
  live.stepCount = engine.sequence.length
  live.phaseKind = step ? step.kind : null
  live.remainingMs = engine.remainingMs()
  live.phaseDurationMs = step ? step.durationMs : 0
  live.cycle = step ? step.cycle : 0
  live.round = step ? step.round : 0
  live.totalCycles = engine.plan.cycles
  live.totalRounds = engine.plan.roundsPerCycle
  const next = engine.sequence[engine.index + 1]
  live.nextKind = next ? next.kind : null
  live.nextDurationMs = next ? next.durationMs : 0
  live.nextCycle = next ? next.cycle : 0
  live.nextRound = next ? next.round : 0
  live.elapsedMs = engine.elapsedMs()
  live.totalMs = totalDurationMs(engine.plan)
  live.planName = engine.plan.name
  live.planId = engine.plan.id
}

function persistNow(): void {
  if (!engine) return
  if (engine.isActive) {
    localStore.saveSnapshot(engine.snapshot())
    lastPersist = Date.now()
  }
}

function startLoop(): void {
  if (loop !== null) return
  loop = window.setInterval(() => {
    if (!engine) return
    if (engine.engineStatus === 'running') {
      engine.tick()
      handleEvents(engine.takeEvents())
    }
    updateLive()
    if (engine.isActive) {
      const running = audioEngine.diagnostics().ctxState === 'running'
      if (state.settings.soundEnabled && !running && !state.audioHint) {
        state.audioHint = t('pl.unlock')
      } else if (running && state.audioHint && state.audioHint.startsWith('点一下屏幕')) {
        state.audioHint = ''
      }
    }
    if (engine.isActive && Date.now() - lastPersist > 700) persistNow()
  }, 120)
}

function stopLoopIfIdle(): void {
  if (!engine || (engine.engineStatus !== 'running' && engine.engineStatus !== 'paused')) {
    if (loop !== null) {
      window.clearInterval(loop)
      loop = null
    }
    engine = null
  }
}

export function startWorkout(plan: WorkoutPlan): void {
  const ok = audioEngine.unlock()
  if (!ok) state.live.audioNote = audioEngine.unavailableReason || '音频不可用'
  if (!audioEngine.ready) void audioEngine.init()
  if (!loop) startLoop()
  engine = new WorkoutEngine(plan, createClock(), cueConfigFor(state.settings))
  lastKind = null
  state.live.totalMs = totalDurationMs(plan)
  state.live.stepCount = engine.sequence.length
  state.live.planName = plan.name
  state.live.planId = plan.id
  state.view = 'player'
  state.notice = ''
  engine.start()
  state.live.active = true
  handleEvents(engine.takeEvents())
  updateLive()
  persistNow()
  requestWakeLock()
  state.meta = { lastPlanId: plan.id, lastUpdatedAt: Date.now() }
  localStore.saveMeta(state.meta)
}

export function togglePause(): void {
  if (!engine) return
  if (engine.engineStatus === 'running') engine.pause()
  else if (engine.engineStatus === 'paused') engine.resume()
  handleEvents(engine.takeEvents())
  updateLive()
  persistNow()
}

export function skipPhase(): void {
  if (!engine) return
  engine.skip()
  handleEvents(engine.takeEvents())
  updateLive()
  persistNow()
  stopLoopIfIdle()
}

export function restartPhase(): void {
  if (!engine) return
  engine.restartPhase()
  handleEvents(engine.takeEvents())
  updateLive()
  persistNow()
}

export function cancelWorkout(): void {
  if (!engine) return
  engine.cancel()
  handleEvents(engine.takeEvents())
  audioEngine.clearAll()
  updateLive()
}

export function closePlayer(): void {
  audioEngine.clearAll()
  state.audioHint = ''
  if (engine && !engine.isActive) engine = null
  state.notice = ''
  state.view = 'home'
  updateLive()
  stopLoopIfIdle()
}

export function goHome(): void {
  state.view = 'home'
}

export function openSettings(): void {
  state.view = 'settings'
}

export function openHistory(): void {
  state.view = 'history'
}

export function restoreSession(): void {
  const snap = localStore.loadSnapshot()
  if (!snap) return
  if (snap.status !== 'running' && snap.status !== 'paused') {
    localStore.clearSnapshot()
    return
  }
  const restored = WorkoutEngine.restore(snap, createClock(), cueConfigFor(state.settings))
  engine = restored
  lastKind = snap.phaseIndex > 0 ? restored.sequence[snap.phaseIndex - 1]?.kind ?? null : null
  if (!loop) startLoop()
  state.live.totalMs = totalDurationMs(restored.plan)
  state.live.stepCount = restored.sequence.length
  state.live.planName = restored.plan.name
  state.view = 'player'
  state.live.active = restored.isActive
  updateLive()
  handleEvents(restored.takeEvents())
  updateLive()
  if (restored.isActive) {
    state.notice = t('pl.resumeHint')
    if (state.settings.soundEnabled) state.audioHint = t('pl.unlock')
    requestWakeLock()
  }
}

/* ---------- 浏览器生命周期 ---------- */

async function requestWakeLock(): Promise<void> {
  if (!state.settings.keepAwake) return
  try {
    const nav = navigator as Navigator & { wakeLock?: { request: (t: string) => Promise<WakeLockSentinel> } }
    if (nav.wakeLock && document.visibilityState === 'visible') {
      wakeLock = await nav.wakeLock.request('screen')
    }
  } catch {
    /* 平台不支持或未授权，忽略 */
  }
}

function releaseWakeLock(): void {
  try {
    void wakeLock?.release()
  } catch {
    /* ignore */
  }
  wakeLock = null
}

function onVisibilityChange(): void {
  if (document.visibilityState === 'hidden') {
    if (engine && engine.isActive) {
      engine.tick()
      handleEvents(engine.takeEvents())
      persistNow()
    }
    return
  }
  void audioEngine.resumeContext()
  if (engine && engine.engineStatus === 'running') {
    engine.tick()
    handleEvents(engine.takeEvents())
    updateLive()
    persistNow()
  }
  if (engine && engine.isActive) void requestWakeLock()
}

/* ---------- 数据导出 / 导入 ---------- */

export function exportData(): string {
  return JSON.stringify(
    {
      app: 'Jiao Timer',
      exportedAt: new Date().toISOString(),
      plans: state.plans,
      settings: state.settings,
      history: state.history
    },
    null,
    2
  )
}

export function importData(json: string): boolean {
  try {
    const data = JSON.parse(json) as { plans?: WorkoutPlan[]; settings?: AppSettings; history?: HistoryRecord[] }
    if (!data || !Array.isArray(data.plans)) {
      showToast(t('toast.planFormat'))
      return false
    }
    const valid = data.plans.filter((p) => p && typeof p.id === 'string' && !validatePlan(p).length)
    state.plans = valid
    localStore.savePlans(state.plans)
    if (data.settings) saveSettings(data.settings)
    if (Array.isArray(data.history)) {
      state.history = data.history
      localStore.saveHistory(state.history)
    }
    showToast(t('toast.imported', { n: valid.length }))
    return true
  } catch {
    showToast(t('toast.planParsed'))
    return false
  }
}

export function clearAllData(): void {
  if (engine && engine.isActive) cancelWorkout()
  localStore.clearAll()
  state.plans = []
  state.history = []
  state.settings = { ...DEFAULT_SETTINGS }
  state.meta = { lastPlanId: null, lastUpdatedAt: 0 }
  const seed = createPlan({ name: '我的训练' })
  state.plans = [seed]
  localStore.savePlans(state.plans)
  localStore.saveSettings(state.settings)
  applyAudioSettings()
  showToast(t('toast.cleared'))
}

/** 一键修复声音：强制打开全部声音开关 + 解锁音频 + 立即响一声滴答 */
export function fixAudioNow(): void {
  saveSettings({
    soundEnabled: true,
    sfxEnabled: true,
    speechEnabled: true,
    countdownEnabled: true,
    tickEvery: state.settings.tickEvery === 'off' ? 'work' : state.settings.tickEvery
  })
  audioEngine.unlock()
  window.setTimeout(() => {
    audioEngine.playSfx('tick')
    logAudio(t('toast.fixed'))
  }, 260)
  showToast(t('toast.fixed'))
}

/** 声音开关摘要（训练页常驻显示） */
export function audioStateSummary(): string {
  const s = state.settings
  const tickLabel = s.tickEvery === 'off' ? t('common.off') : s.tickEvery === 'all' ? t('sum.tickAll') : t('sum.tickWork')
  const langKey = s.language === 'yue' ? 'sum.langYue' : s.language === 'guilin' ? 'sum.langGuilin' : 'sum.langZh'
  return (
    t(langKey) +
    ' · ' + t('sum.sfx', { state: s.sfxEnabled ? t('common.on') : t('common.off') }) +
    ' · ' + t('sum.speech', { state: s.speechEnabled ? t('common.on') : t('common.off') }) +
    ' · ' + t('sum.cd', { state: s.countdownEnabled ? t('common.on') : t('common.off') }) +
    ' · ' + t('sum.tick', { state: tickLabel })
  )
}

/** 是否有任意声音开关被关闭 */
export function anyAudioSwitchOff(): boolean {
  const s = state.settings
  return !s.soundEnabled || !s.sfxEnabled || !s.countdownEnabled || s.tickEvery === 'off'
}

/** 设置页诊断用：把一条真实的倒计时播报推过训练同一条路径 */
export function selfTestCue(): void {
  audioEngine.unlock()
  const step = { index: 0, kind: 'work' as const, durationMs: 3000, cycle: 1, round: 1, totalCycles: 1, totalRounds: 1 }
  const cues = cueForEvent(
    { type: 'phase.countdown', at: Date.now(), seq: 9000000 + Math.floor(Math.random() * 1000), step, secondsLeft: 3 },
    { firstStep: false, hasPrepOrWarmup: false, prevKind: null, detailed: false, lang: state.settings.language || 'yue' }
  )
  for (const cue of cues) dispatchCue(cue)
  showToast(t('toast.selfTest'))
}

export function previewSequences(plan: WorkoutPlan) {
  return buildPhaseSequence(plan)
}

export { showToast }
