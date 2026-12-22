import { readdir, rename, stat } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import path from 'node:path'

const FILTER =
  'silenceremove=start_periods=1:start_silence=0.02:start_threshold=-40dB,areverse,silenceremove=start_periods=1:start_silence=0.02:start_threshold=-40dB,areverse'

function ffmpeg(args) {
  return new Promise((resolve) => {
    const p = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'], shell: true })
    let err = ''
    p.stderr.on('data', (d) => (err += d.toString()))
    p.on('close', (code) => resolve({ code, err }))
  })
}

async function trimFile(file) {
  const tmp = file.replace(/\.mp3$/, '.trim.mp3')
  const res = await ffmpeg([
    '-y', '-v', 'error', '-i', file,
    '-af', FILTER,
    '-ac', '1', '-ar', '24000', '-b:a', '48k',
    tmp
  ])
  if (res.code !== 0) return false
  const st = await stat(tmp)
  if (st.size < 1200) return false
  await rename(tmp, file)
  return true
}

const root = path.resolve('public/audio')
let files = []
const onlyDirs = process.argv.slice(2)
const dirs = (await readdir(root, { withFileTypes: true }))
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .filter((n) => !onlyDirs.length || onlyDirs.includes(n))
for (const sub of dirs) {
  const dir = path.join(root, sub)
  const list = (await readdir(dir)).filter((f) => f.endsWith('.mp3') && !f.includes('.trim.'))
  for (const f of list) files.push(path.join(dir, f))
}
let done = 0
let cursor = 0
async function worker() {
  while (cursor < files.length) {
    const f = files[cursor++]
    await trimFile(f)
    done++
  }
}
await Promise.all(Array.from({ length: 8 }, worker))
console.log('trimmed', done, 'files')
