import type { WorkoutPlan } from '../core/types'
import type { SessionSnapshot } from '../core/engine'
import { PLAN_DEFAULT } from '../core/schedule'
import type { SpeechMode, TickEvery } from '../core/cues'
import type { VoiceGender, VoiceLanguage } from '../audio/audioEngine'

const KEYS = {
  plans: 'jt.plans.v1',
  settings: 'jt.settings.v1',
  session: 'jt.session.v1',
  history: 'jt.history.v1',
  meta: 'jt.meta.v1'
}

export interface PlanDefaults {
  preparationSeconds: number
  warmupSeconds: number
  workSeconds: number
  restSeconds: number
  roundsPerCycle: number
  cycles: number
  cycleRestSeconds: number
  cooldownSeconds: number
}

export interface AppSettings {
  version: 1
  soundEnabled: boolean
  sfxEnabled: boolean
  speechEnabled: boolean
  countdownEnabled: boolean
  speechMode: SpeechMode
  /** 每秒滴答范围：off / work（仅运动）/ all（全程） */
  tickEvery: TickEvery
  /** 语音语言：yue 粤语（默认）/ zh 普通话 / guilin 桂林话 */
  language: VoiceLanguage
  /** 界面语言：zh 中文（默认）/ yue 粤语 */
  uiLocale: 'zh' | 'yue'
  /** 主题：system 跟随系统（默认）/ light / dark */
  theme: 'system' | 'light' | 'dark'
  voice: VoiceGender
  vibration: boolean
  keepAwake: boolean
  defaults: PlanDefaults
}

export const DEFAULT_SETTINGS: AppSettings = {
  version: 1,
  soundEnabled: true,
  sfxEnabled: true,
  speechEnabled: true,
  countdownEnabled: true,
  speechMode: 'standard',
  tickEvery: 'work',
  language: 'yue',
  uiLocale: 'zh',
  theme: 'system',
  voice: 'female',
  vibration: false,
  keepAwake: true,
  defaults: { ...PLAN_DEFAULT }
}

export interface HistoryRecord {
  id: string
  planId: string
  planName: string
  startedAt: number
  endedAt: number
  status: 'completed' | 'cancelled'
  plannedSeconds: number
  elapsedSeconds: number
}

export interface Meta {
  lastPlanId: string | null
  lastUpdatedAt: number
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* 存储不可用时静默降级，不影响训练流程 */
  }
}

export const localStore = {
  loadPlans(): WorkoutPlan[] {
    const plans = read<WorkoutPlan[]>(KEYS.plans, [])
    return Array.isArray(plans) ? plans.filter((p) => p && typeof p.id === 'string') : []
  },
  savePlans(plans: WorkoutPlan[]): void {
    write(KEYS.plans, plans)
  },
  loadSettings(): AppSettings {
    const s = read<Partial<AppSettings>>(KEYS.settings, {})
    return {
      ...DEFAULT_SETTINGS,
      ...s,
      defaults: { ...DEFAULT_SETTINGS.defaults, ...(s.defaults || {}) }
    }
  },
  saveSettings(settings: AppSettings): void {
    write(KEYS.settings, settings)
  },
  loadSnapshot(): SessionSnapshot | null {
    const snap = read<SessionSnapshot | null>(KEYS.session, null)
    if (!snap || snap.version !== 1 || !snap.plan || !snap.plan.id) return null
    return snap
  },
  saveSnapshot(snapshot: SessionSnapshot): void {
    write(KEYS.session, snapshot)
  },
  clearSnapshot(): void {
    try {
      localStorage.removeItem(KEYS.session)
    } catch {
      /* ignore */
    }
  },
  loadHistory(): HistoryRecord[] {
    const list = read<HistoryRecord[]>(KEYS.history, [])
    return Array.isArray(list) ? list : []
  },
  saveHistory(list: HistoryRecord[]): void {
    write(KEYS.history, list.slice(0, 100))
  },
  loadMeta(): Meta {
    return read<Meta>(KEYS.meta, { lastPlanId: null, lastUpdatedAt: 0 })
  },
  saveMeta(meta: Meta): void {
    write(KEYS.meta, meta)
  },
  clearAll(): void {
    try {
      Object.values(KEYS).forEach((k) => localStorage.removeItem(k))
    } catch {
      /* ignore */
    }
  }
}
