const DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九']
const UNITS = ['', '十', '百', '千']

/** 粤语书面数字（与普通话数字读法一致）：1-9999 */
export function cantoneseNumber(n: number): string {
  if (!Number.isFinite(n)) return ''
  n = Math.floor(Math.abs(n))
  if (n === 0) return '零'
  if (n > 9999) return String(n)
  if (n < 20) return n < 10 ? DIGITS[n] : '十' + (n % 10 ? DIGITS[n % 10] : '')
  const digits: number[] = []
  let rest = n
  for (let i = 0; i < 4; i++) {
    digits.unshift(rest % 10)
    rest = Math.floor(rest / 10)
  }
  let out = ''
  let zeroPending = false
  for (let i = 0; i < 4; i++) {
    const d = digits[i]
    if (d === 0) {
      if (out) zeroPending = true
      continue
    }
    if (zeroPending) {
      out += '零'
      zeroPending = false
    }
    out += DIGITS[d] + UNITS[3 - i]
  }
  // 一十二 → 十二
  if (out.startsWith('一十')) out = out.slice(1)
  return out
}

/** 拆分为「分/秒」结构 */
export function splitDuration(totalSeconds: number): { minutes: number; seconds: number } {
  const t = Math.max(0, Math.floor(totalSeconds))
  return { minutes: Math.floor(t / 60), seconds: t % 60 }
}

/** 粤语口播时长文本：180 → 三分钟；20 → 二十秒；90 → 一分三十秒 */
export function durationText(totalSeconds: number): string {
  const { minutes, seconds } = splitDuration(totalSeconds)
  if (minutes && !seconds) return `${cantoneseNumber(minutes)}分钟`
  if (minutes) return `${cantoneseNumber(minutes)}分${cantoneseNumber(seconds)}秒`
  return `${cantoneseNumber(seconds)}秒`
}

/** 时长对应的音频片段 key 序列 */
export function durationClips(totalSeconds: number): string[] {
  const { minutes, seconds } = splitDuration(totalSeconds)
  const clips: string[] = []
  if (minutes && !seconds) return [`num_${minutes}`, 'unit_minute']
  if (minutes) clips.push(`num_${minutes}`, 'unit_minute')
  if (seconds) clips.push(`num_${seconds}`, 'unit_second')
  return clips
}
