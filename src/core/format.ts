export function formatClock(totalSeconds: number): string {
  const t = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const s = t % 60
  const pad = (n: number) => (n < 10 ? '0' + n : String(n))
  return h > 0 ? h + ':' + pad(m) + ':' + pad(s) : pad(m) + ':' + pad(s)
}

export function formatDurationMs(ms: number): string {
  return formatClock(ms / 1000)
}

export function formatDateTime(ts: number): string {
  const d = new Date(ts)
  const pad = (n: number) => (n < 10 ? '0' + n : String(n))
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
}

export function phaseIcon(kind: string): string {
  switch (kind) {
    case 'preparation':
      return '⏱'
    case 'warmup':
      return '🔥'
    case 'work':
      return '💪'
    case 'rest':
      return '☕'
    case 'cycle-rest':
      return '⏸'
    case 'cooldown':
      return '🧘'
    default:
      return '•'
  }
}
