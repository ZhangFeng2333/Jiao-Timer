import type { SfxName } from '../core/voices'

export interface Tone {
  freq: number
  startMs: number
  durMs: number
  type: OscillatorType
  gain: number
}

/**
 * 原创合成音效（不使用任何第三方音频素材）。
 * 每个事件有可辨识的音高/节奏特征，见 docs/AUDIO_DESIGN.md。
 */
export const SFX_SPECS: Record<SfxName, Tone[]> = {
  prepare: [
    { freq: 660, startMs: 0, durMs: 130, type: 'triangle', gain: 0.28 },
    { freq: 880, startMs: 150, durMs: 190, type: 'triangle', gain: 0.3 }
  ],
  warmup: [
    { freq: 523, startMs: 0, durMs: 120, type: 'triangle', gain: 0.26 },
    { freq: 784, startMs: 130, durMs: 170, type: 'triangle', gain: 0.28 }
  ],
  work: [
    { freq: 988, startMs: 0, durMs: 90, type: 'square', gain: 0.16 },
    { freq: 1319, startMs: 100, durMs: 210, type: 'square', gain: 0.16 }
  ],
  rest: [
    { freq: 440, startMs: 0, durMs: 160, type: 'sine', gain: 0.3 },
    { freq: 330, startMs: 180, durMs: 240, type: 'sine', gain: 0.3 }
  ],
  cycrest: [
    { freq: 587, startMs: 0, durMs: 90, type: 'triangle', gain: 0.26 },
    { freq: 392, startMs: 110, durMs: 90, type: 'triangle', gain: 0.26 },
    { freq: 587, startMs: 230, durMs: 150, type: 'triangle', gain: 0.26 }
  ],
  cooldown: [
    { freq: 330, startMs: 0, durMs: 320, type: 'sine', gain: 0.26 },
    { freq: 262, startMs: 340, durMs: 420, type: 'sine', gain: 0.24 }
  ],
  // 倒计时：与「训练已取消」同音高（440→220），改用三角波 + 提高音量，
  // 否则纯正弦在手机/笔记本小喇叭上会被同时播报的数字语音完全盖住。
  tick: [
    { freq: 440, startMs: 0, durMs: 125, type: 'triangle', gain: 0.45 },
    { freq: 220, startMs: 155, durMs: 230, type: 'triangle', gain: 0.45 },
    { freq: 880, startMs: 0, durMs: 90, type: 'triangle', gain: 0.22 }
  ],
  // 每秒滴答：短、轻，能听清但不吵
  tick_sec: [{ freq: 880, startMs: 0, durMs: 60, type: 'triangle', gain: 0.28 }],
  warn: [
    { freq: 1046, startMs: 0, durMs: 80, type: 'square', gain: 0.14 },
    { freq: 1046, startMs: 110, durMs: 80, type: 'square', gain: 0.14 }
  ],
  complete: [
    { freq: 523, startMs: 0, durMs: 130, type: 'triangle', gain: 0.28 },
    { freq: 659, startMs: 150, durMs: 130, type: 'triangle', gain: 0.28 },
    { freq: 784, startMs: 300, durMs: 130, type: 'triangle', gain: 0.28 },
    { freq: 1047, startMs: 450, durMs: 420, type: 'triangle', gain: 0.3 }
  ],
  pause: [
    { freq: 494, startMs: 0, durMs: 110, type: 'sine', gain: 0.26 },
    { freq: 330, startMs: 130, durMs: 160, type: 'sine', gain: 0.26 }
  ],
  resume: [
    { freq: 330, startMs: 0, durMs: 110, type: 'sine', gain: 0.26 },
    { freq: 587, startMs: 130, durMs: 170, type: 'sine', gain: 0.28 }
  ],
  skip: [{ freq: 700, startMs: 0, durMs: 90, type: 'triangle', gain: 0.22 }],
  cancel: [
    { freq: 440, startMs: 0, durMs: 150, type: 'sine', gain: 0.24 },
    { freq: 220, startMs: 170, durMs: 230, type: 'sine', gain: 0.22 }
  ]
}

export function scheduleSfx(ctx: AudioContext, name: SfxName, at = ctx.currentTime): void {
  const tones = SFX_SPECS[name] || []
  for (const tone of tones) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = tone.type
    osc.frequency.setValueAtTime(tone.freq, at)
    const start = at + tone.startMs / 1000
    const end = start + tone.durMs / 1000
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(tone.gain, start + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, end)
    osc.connect(gain).connect(ctx.destination)
    osc.start(start)
    osc.stop(end + 0.02)
  }
}
