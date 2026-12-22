import { spawn } from 'node:child_process'
import { mkdir, writeFile, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'

const DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九']
function num(n) {
  if (n < 10) return DIGITS[n]
  if (n < 20) return '十' + (n % 10 ? DIGITS[n % 10] : '')
  const tens = Math.floor(n / 10)
  const rest = n % 10
  return DIGITS[tens] + '十' + (rest ? DIGITS[rest] : '')
}

const PHRASES = {
  prep_start: '準備訓練',
  prep_5: '五秒後開始',
  session_start: '訓練開始',
  warmup_start: '開始熱身',
  rest_start: '開始休息',
  rest_end: '休息結束',
  cycle_rest_start: '組間休息',
  cycle_rest_end: '組間休息結束',
  cooldown_start: '所有組已完成，進入冷卻階段',
  workout_complete: '訓練完成，全部結束',
  paused: '已暫停',
  resumed: '繼續訓練',
  cancelled: '訓練已取消',
  skipped: '已跳過',
  rem_5: '仲有五秒',
  rem_10: '仲有十秒',
  rem_15: '仲有十五秒',
  rem_20: '仲有二十秒',
  rem_30: '仲有三十秒',
  word_start: '開始',
  word_complete: '完成',
  word_work: '運動',
  word_rest: '休息',
  word_cooldown: '冷卻',
  unit_second: '秒',
  unit_minute: '分鐘'
}

const clips = { ...PHRASES }
for (let i = 1; i <= 60; i++) clips['num_' + i] = num(i)
for (let i = 1; i <= 20; i++) clips['group_' + i] = '第' + num(i) + '組'
for (let i = 1; i <= 20; i++) clips['round_' + i] = '第' + num(i) + '輪'

const VOICES = {
  female: process.env.VOICE_FEMALE || 'zh-HK-HiuGaaiNeural',
  male: process.env.VOICE_MALE || 'zh-HK-WanLungNeural'
}

const outRoot = path.resolve('public/audio')
const only = process.argv.slice(2)

function synth(voice, text, out) {
  return new Promise((resolve) => {
    const args = ['--voice', voice, '--text', text, '--write-media', out, '--rate=+6%']
    const p = spawn('edge-tts', args, { stdio: ['ignore', 'ignore', 'pipe'], shell: true })
    let err = ''
    p.stderr.on('data', (d) => (err += d.toString()))
    p.on('close', (code) => resolve({ code, err }))
  })
}

async function run() {
  const jobs = []
  for (const [gender, voice] of Object.entries(VOICES)) {
    const dir = path.join(outRoot, gender)
    await mkdir(dir, { recursive: true })
    for (const [key, text] of Object.entries(clips)) {
      if (only.length && !only.includes(key)) continue
      const out = path.join(dir, key + '.mp3')
      if (existsSync(out)) {
        const st = await stat(out)
        if (st.size > 800) continue
      }
      jobs.push({ gender, voice, key, text, out })
    }
  }
  console.log('待生成片段：', jobs.length)
  let done = 0
  const failed = []
  const CONCURRENCY = 8
  let cursor = 0
  async function worker() {
    while (cursor < jobs.length) {
      const job = jobs[cursor++]
      const res = await synth(job.voice, job.text, job.out)
      done++
      if (res.code !== 0) failed.push(job)
      else if (done % 20 === 0) console.log('进度', done + '/' + jobs.length)
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker))
  if (failed.length) {
    console.log('失败片段：', failed.length, failed.slice(0, 5).map((f) => f.key))
  }
  const manifest = { generatedAt: new Date().toISOString(), voices: {} }
  for (const gender of Object.keys(VOICES)) manifest.voices[gender] = Object.keys(clips)
  await writeFile(path.join(outRoot, 'manifest.json'), JSON.stringify(manifest, null, 2))
  console.log('manifest 已写入，共', Object.keys(clips).length, '个片段 x', Object.keys(VOICES).length, '个音色')
}

run()
