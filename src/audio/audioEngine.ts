import { scheduleSfx } from './sfx'
import type { CueItem, SfxName } from '../core/voices'

export interface AudioSettings {
  soundEnabled: boolean
  sfxEnabled: boolean
  speechEnabled: boolean
}

export type VoiceGender = 'female' | 'male'
export type VoiceLanguage = 'yue' | 'zh' | 'guilin'

export interface ClipManifest {
  voices: Record<string, string[]>
}

interface PlayingEntry {
  item: CueItem
  sources: AudioBufferSourceNode[]
  cancelled: boolean
}

/** 语音队列：单通道、按优先级插队、去重、过期清理、可被高优先级打断 */
export class AudioEngine {
  private ctx: AudioContext | null = null
  private buffers = new Map<string, AudioBuffer>()
  private loading = new Map<string, Promise<AudioBuffer | null>>()
  private manifest: Record<string, string[]> = {}
  private queue: CueItem[] = []
  private playing: PlayingEntry | null = null
  private voice: VoiceGender = 'female'
  private language: VoiceLanguage = 'yue'
  private settings: AudioSettings = { soundEnabled: true, sfxEnabled: true, speechEnabled: true }
  private preloaded = false
  private silentAudio: HTMLAudioElement | null = null
  private mediaUnlocked = false
  ready = false
  unavailableReason: string | null = null

  setSettings(s: AudioSettings): void {
    this.settings = { ...s }
    if (!s.soundEnabled) {
      this.queue = []
      this.stopCurrent()
    }
  }

  setVoice(v: VoiceGender): void {
    if (this.voice === v) return
    this.voice = v
    this.resetBuffers()
  }

  setLanguage(lang: VoiceLanguage): void {
    if (this.language === lang) return
    this.language = lang
    this.resetBuffers()
  }

  private resetBuffers(): void {
    this.buffers.clear()
    this.loading.clear()
    this.preloaded = false
    if (this.ctx && this.ctx.state === 'running') void this.preload()
  }

  /** 片段目录名：yue-female / yue-male / zh-female / zh-male / guilin-female */
  private voiceKey(): string {
    if (this.language === 'guilin') return 'guilin-female'
    return this.language + '-' + this.voice
  }

  async init(manifestUrl = '/audio/manifest.json'): Promise<void> {
    try {
      const res = await fetch(manifestUrl)
      const data = (await res.json()) as ClipManifest
      this.manifest = data.voices || {}
      this.ready = true
    } catch {
      this.unavailableReason = '无法载入语音片段清单'
      this.ready = false
    }
  }

  /** 必须在用户手势里调用，解锁音频上下文 */
  /** 必须在用户手势里同步调用，解锁音频上下文（iOS 要求发生在点击/触摸回调内） */
  unlock(): boolean {
    try {
      if (!this.ctx) {
        const Ctor: typeof AudioContext | undefined =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!Ctor) {
          this.unavailableReason = '此浏览器不支持 Web Audio'
          return false
        }
        this.ctx = new Ctor()
        this.ctx.addEventListener('statechange', () => {
          if (this.ctx && this.ctx.state === 'running' && !this.preloaded) void this.preload()
        })
      }
      if (this.ctx.state !== 'running') void this.ctx.resume()
      this.unlockMediaSession()
      if (!this.preloaded) void this.preload()
      return true
    } catch {
      this.unavailableReason = '音频初始化失败'
      return false
    }
  }

  /**
   * iOS Safari：Web Audio 走的是 ambient 类音频会话，被静音拨片/部分系统策略直接静音。
   * 在用户手势里播放一个极短的静音 <audio> 元素，可以把音频会话切到 playback 类，
   * 之后 Web Audio（振荡器 + 解码片段）才能正常出声。桌面浏览器无副作用。
   */
  private unlockMediaSession(): void {
    try {
      if (!this.silentAudio) {
        const a = document.createElement('audio')
        a.setAttribute('playsinline', 'true')
        a.preload = 'auto'
        a.src = '/audio/silence.mp3'
        a.volume = 0.01
        this.silentAudio = a
      }
      const p = this.silentAudio.play()
      if (p && typeof p.then === 'function') {
        p.then(() => {
          this.mediaUnlocked = true
        }).catch(() => {
          this.mediaUnlocked = false
        })
      }
    } catch {
      /* 平台不支持则忽略 */
    }
  }

  /** 必须由用户手势触发的解锁（某些 iOS 版本首次手势后仍需补一次） */
  mediaSessionUnlocked(): boolean {
    return this.mediaUnlocked
  }

  /** 确保上下文在运行：iOS 切后台/来电/静音后 state 会变成 suspended 或 interrupted */
  private async ensureRunning(timeoutMs = 400): Promise<boolean> {
    const ctx = this.ctx
    if (!ctx) return false
    if (ctx.state === 'running') return true
    try {
      await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, timeoutMs))])
    } catch {
      /* 忽略 */
    }
    return (ctx.state as AudioContextState) === 'running'
  }

  /** 诊断信息（设置页展示，便于手机端排查） */
  diagnostics(): {
    ctxState: string
    sampleRate: number
    currentTime: number
    manifestOk: boolean
    decoded: number
    voice: string
    queue: number
    playing: string | null
    mediaUnlocked: boolean
    ua: string
  } {
    const ctx = this.ctx
    return {
      ctxState: ctx ? ctx.state : 'none',
      sampleRate: ctx ? ctx.sampleRate : 0,
      currentTime: ctx ? Math.round(ctx.currentTime * 10) / 10 : 0,
      manifestOk: this.ready,
      decoded: this.buffers.size,
      voice: this.voiceKey(),
      queue: this.queue.length,
      playing: this.playing ? this.playing.item.text : null,
      mediaUnlocked: this.mediaUnlocked,
      ua: navigator.userAgent.includes('iPhone') ? 'iPhone' : navigator.userAgent.includes('Android') ? 'Android' : 'Desktop'
    }
  }

  async resumeContext(): Promise<void> {
    if (this.ctx && this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume()
      } catch {
        /* 某些浏览器需用户手势才能恢复 */
      }
    }
  }

  get hasContext(): boolean {
    return !!this.ctx
  }

  private clipUrl(key: string): string | null {
    const list = this.manifest[this.voiceKey()] || []
    if (!list.includes(key)) return null
    return '/audio/' + this.voiceKey() + '/' + key + '.mp3'
  }

  /** 片段是否全部存在于当前音色的片段清单中 */
  hasClips(clips: string[]): boolean {
    const list = this.manifest[this.voiceKey()] || []
    return clips.length > 0 && clips.every((k) => list.includes(k))
  }

  async preload(): Promise<void> {
    if (this.preloaded || !this.ctx) return
    this.preloaded = true
    const keys = [...(this.manifest[this.voiceKey()] || [])]
    let cursor = 0
    const worker = async () => {
      while (cursor < keys.length) {
        const key = keys[cursor++]
        await this.getBuffer(key)
      }
    }
    await Promise.all(Array.from({ length: 4 }, worker))
  }

  /** decodeAudioData 兼容：旧 Safari 只支持回调形式 */
  private decode(ctx: AudioContext, data: ArrayBuffer): Promise<AudioBuffer | null> {
    return new Promise((resolve) => {
      let settled = false
      const done = (b: AudioBuffer | null) => {
        if (settled) return
        settled = true
        resolve(b)
      }
      try {
        const maybe = ctx.decodeAudioData(data, (b) => done(b), () => done(null))
        if (maybe && typeof (maybe as Promise<AudioBuffer>).then === 'function') {
          ;(maybe as Promise<AudioBuffer>).then((b) => done(b)).catch(() => done(null))
        }
      } catch {
        done(null)
      }
      setTimeout(() => done(null), 3000)
    })
  }

  private async getBuffer(key: string): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(key)
    if (cached) return cached
    const ctx = this.ctx
    if (!ctx) return null
    const pending = this.loading.get(key)
    if (pending) return pending
    const url = this.clipUrl(key)
    if (!url) return null
    const promise = (async () => {
      try {
        const res = await fetch(url)
        if (!res.ok) return null
        const data = await res.arrayBuffer()
        const buffer = await this.decode(ctx, data)
        if (!buffer) return null
        this.buffers.set(key, buffer)
        return buffer
      } catch {
        return null
      } finally {
        this.loading.delete(key)
      }
    })()
    this.loading.set(key, promise)
    return promise
  }

  playSfx(name: SfxName): void {
    if (!this.settings.soundEnabled || !this.settings.sfxEnabled) return
    // 上下文挂起时逐次重试（iOS 常需要几百毫秒才真正 running），不再丢掉声音
    const tryPlay = (attempt: number) => {
      const ctx = this.ctx
      if (!ctx) return
      if (ctx.state === 'running') {
        try {
          scheduleSfx(ctx, name)
        } catch {
          /* 音效失败不影响训练流程 */
        }
        return
      }
      if (ctx.state === 'suspended' || ctx.state === 'interrupted') void ctx.resume()
      if (attempt < 6) window.setTimeout(() => tryPlay(attempt + 1), 90)
    }
    tryPlay(0)
  }

  testSfx(name: SfxName): void {
    if (!this.ctx) return
    try {
      scheduleSfx(this.ctx, name)
    } catch {
      /* ignore */
    }
  }

  /** 阶段切换：清除旧阶段低优先级待播事件 */
  onPhaseChange(phaseIndex: number): void {
    this.queue = this.queue.filter((item) => item.phaseIndex >= phaseIndex || item.priority === 0)
    if (this.playing && this.playing.item.phaseIndex < phaseIndex && this.playing.item.priority > 0) {
      this.stopCurrent()
    }
  }

  stopCurrent(): void {
    if (!this.playing) return
    this.playing.cancelled = true
    for (const src of this.playing.sources) {
      try {
        src.stop()
      } catch {
        /* 已停止 */
      }
    }
  }

  clearAll(): void {
    this.queue = []
    this.stopCurrent()
  }

  enqueue(item: CueItem): void {
    if (!this.settings.soundEnabled) return
    if (this.queue.some((q) => q.id === item.id)) return
    const hasSpeech = item.clips.length > 0 && this.settings.speechEnabled
    const hasSfx = !!item.sfx && this.settings.sfxEnabled
    if (!hasSpeech && !hasSfx) return

    if (this.playing && item.priority < this.playing.item.priority) this.stopCurrent()
    this.queue.push(item)
    if (this.queue.length > 6) {
      this.queue.sort((a, b) => a.priority - b.priority)
      this.queue = this.queue.slice(0, 6)
    }
    void this.pump()
  }

  private nextItem(): CueItem | null {
    if (!this.queue.length) return null
    let bestIdx = 0
    for (let i = 1; i < this.queue.length; i++) {
      if (this.queue[i].priority < this.queue[bestIdx].priority) bestIdx = i
    }
    const picked = this.queue.splice(bestIdx, 1)
    return picked[0] ?? null
  }

  private async pump(): Promise<void> {
    if (this.playing) return
    const item = this.nextItem()
    if (!item) return
    const entry: PlayingEntry = { item, sources: [], cancelled: false }
    this.playing = entry
    try {
      await this.ensureRunning()
      if (item.sfx && this.settings.sfxEnabled) this.playSfx(item.sfx)
      if (this.settings.speechEnabled && item.clips.length && this.ctx) {
        await this.playClips(entry, item.clips)
      }
    } catch {
      /* 语音异常不得影响状态机 */
    } finally {
      if (this.playing === entry) this.playing = null
    }
    if (this.queue.length) void this.pump()
  }

  private async playClips(entry: PlayingEntry, clips: string[]): Promise<void> {
    const ctx = this.ctx
    if (!ctx) return
    for (const key of clips) {
      if (entry.cancelled) return
      const buffer = await this.getBuffer(key)
      if (entry.cancelled) return
      if (!buffer) continue
      await new Promise<void>((resolve) => {
        const src = ctx.createBufferSource()
        src.buffer = buffer
        const gain = ctx.createGain()
        src.connect(gain).connect(ctx.destination)
        entry.sources.push(src)
        let done = false
        const finish = () => {
          if (done) return
          done = true
          resolve()
        }
        src.onended = finish
        setTimeout(finish, buffer.duration * 1000 + 400)
        src.start()
      })
      await new Promise((r) => setTimeout(r, 30))
    }
  }

  /** 语音片段缺失时的降级：浏览器 TTS（若系统有中文/粤语语音） */
  fallbackSpeak(text: string): void {
    if (!text) return
    try {
      const synth = window.speechSynthesis
      if (!synth) return
      const utter = new SpeechSynthesisUtterance(text)
      utter.lang = this.language === 'yue' ? 'zh-HK' : 'zh-CN'
      utter.rate = 1.05
      const voices = synth
        .getVoices()
        .filter((v) => /zh[-_]HK|zh[-_]CN|Chinese|中文|粤|粤/i.test(v.lang + v.name))
      if (voices.length) utter.voice = voices[0]
      synth.cancel()
      synth.speak(utter)
    } catch {
      /* ignore */
    }
  }
}

export const audioEngine = new AudioEngine()
