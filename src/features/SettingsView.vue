<template>
  <div class="screen">
    <div class="topbar">
      <button class="icon-btn" @click="goHome">←</button>
      <h1>设置</h1>
    </div>

    <p class="group-title">声音</p>
    <div class="card list">
      <label class="item">
        <span>总声音开关</span>
        <input type="checkbox" :checked="s.soundEnabled" @change="onToggle('soundEnabled', $event)" />
      </label>
      <label class="item">
        <span>提示音效</span>
        <input type="checkbox" :checked="s.sfxEnabled" @change="onToggle('sfxEnabled', $event)" />
      </label>
      <label class="item">
        <span>语音播报</span>
        <input type="checkbox" :checked="s.speechEnabled" @change="onToggle('speechEnabled', $event)" />
      </label>
      <label class="item">
        <span>最后 3 秒倒数（报数字 + 加强提示音）</span>
        <input type="checkbox" :checked="s.countdownEnabled" @change="onToggle('countdownEnabled', $event)" />
      </label>
      <label class="item">
        <span>每秒滴答</span>
        <select class="select" :value="s.tickEvery" @change="onTickEvery">
          <option value="off">关闭</option>
          <option value="work">仅运动阶段</option>
          <option value="all">全程（含休息/冷却）</option>
        </select>
      </label>
      <label class="item">
        <span>播报模式</span>
        <select class="select" :value="s.speechMode" @change="onMode">
          <option value="minimal">精简（只报阶段）</option>
          <option value="standard">标准（预设）</option>
          <option value="detailed">详细（更多提醒）</option>
        </select>
      </label>
      <label class="item">
        <span>语音语言</span>
        <select class="select" :value="s.language" @change="onLanguage">
          <option value="yue">粤语</option>
          <option value="zh">普通话</option>
        </select>
      </label>
      <label class="item">
        <span>语音音色</span>
        <select class="select" :value="s.voice" @change="onVoice">
          <option value="female">女声</option>
          <option value="male">男声</option>
        </select>
      </label>
      <div class="item test-row">
        <button class="btn btn-ghost small" @click="trySfx">试听音效</button>
        <button class="btn btn-ghost small" @click="trySpeech">试听语音</button>
      </div>
      <div class="item test-row">
        <button class="btn btn-ghost small" @click="tryTick">试听倒计时滴答</button>
      </div>
    </div>

    <p class="group-title">训练预设值（新建方案时使用）</p>
    <div class="card list">
      <NumberField label="准备" unit="秒" :model-value="d.preparationSeconds" @update:model-value="(v) => saveDefaults({ preparationSeconds: v })" :max="3600" />
      <NumberField label="热身" unit="秒" :model-value="d.warmupSeconds" @update:model-value="(v) => saveDefaults({ warmupSeconds: v })" :max="3600" />
      <NumberField label="运动" unit="秒" :model-value="d.workSeconds" @update:model-value="(v) => saveDefaults({ workSeconds: v })" :min="1" :max="3600" />
      <NumberField label="休息" unit="秒" :model-value="d.restSeconds" @update:model-value="(v) => saveDefaults({ restSeconds: v })" :max="3600" />
      <NumberField label="每组轮数" unit="轮" :model-value="d.roundsPerCycle" @update:model-value="(v) => saveDefaults({ roundsPerCycle: v })" :min="1" :max="99" />
      <NumberField label="组数" unit="组" :model-value="d.cycles" @update:model-value="(v) => saveDefaults({ cycles: v })" :min="1" :max="99" />
      <NumberField label="组间休息" unit="秒" :model-value="d.cycleRestSeconds" @update:model-value="(v) => saveDefaults({ cycleRestSeconds: v })" :max="3600" />
      <NumberField label="冷却" unit="秒" :model-value="d.cooldownSeconds" @update:model-value="(v) => saveDefaults({ cooldownSeconds: v })" :max="3600" />
    </div>

    <p class="group-title">其他</p>
    <div class="card list">
      <label class="item">
        <span>振动回馈（支援时）</span>
        <input type="checkbox" :checked="s.vibration" @change="onToggle('vibration', $event)" />
      </label>
      <label class="item">
        <span>训练时屏幕常亮（Wake Lock）</span>
        <input type="checkbox" :checked="s.keepAwake" @change="onToggle('keepAwake', $event)" />
      </label>
      <div class="item test-row">
        <button class="btn btn-ghost small" @click="doExport">导出备份 JSON</button>
        <button class="btn btn-ghost small" @click="pickImport">导入备份</button>
        <input ref="fileInput" type="file" accept="application/json,.json" class="hidden-file" @change="onImportFile" />
      </div>
      <div class="item test-row">
        <button class="btn btn-danger small" @click="doClear">清除本机数据</button>
      </div>
    </div>

    <p class="group-title">声音诊断（手机上排查用）</p>
    <div class="card list diag">
      <div class="item">
        <span>三个开关（总/音效/语音）</span>
        <b class="mono" :class="{ bad: !(s.soundEnabled && s.sfxEnabled) }">
          {{ s.soundEnabled ? '开' : '关' }} / {{ s.sfxEnabled ? '开' : '关' }} / {{ s.speechEnabled ? '开' : '关' }}
        </b>
      </div>
      <div class="item">
        <span>每秒滴答 / 播报模式</span>
        <b class="mono" :class="{ bad: s.tickEvery === 'off' }">{{ s.tickEvery }} / {{ s.speechMode }}</b>
      </div>
      <div class="item">
        <span>倒数开关 / 播报模式</span>
        <b class="mono" :class="{ bad: !s.countdownEnabled }">{{ s.countdownEnabled ? '开' : '关' }} / {{ s.speechMode }}</b>
      </div>
      <div class="item"><span>设备 / 媒体会话解锁</span><b class="mono">{{ diag.ua }} / {{ diag.mediaUnlocked ? '已解锁' : '未解锁' }}</b></div>
      <div class="item"><span>音频上下文</span><b class="mono">{{ diag.ctxState }}</b></div>
      <div class="item"><span>采样率 / 时钟</span><b class="mono">{{ diag.sampleRate }} / {{ diag.currentTime }}s</b></div>
      <div class="item"><span>片段清单 / 已解码</span><b class="mono">{{ diag.manifestOk ? 'OK' : '失败' }} / {{ diag.decoded }}</b></div>
      <div class="item"><span>音色 / 队列 / 播放中</span><b class="mono">{{ diag.voice }} / {{ diag.queue }} / {{ diag.playing || '-' }}</b></div>
      <div class="diag-log">
        <div v-for="(l, i) in state.audioLog" :key="i" class="mono tiny">{{ l }}</div>
        <div v-if="!state.audioLog.length" class="tiny">暂无播报记录（开一轮训练后回来看）</div>
      </div>
      <div class="item test-row">
        <button class="btn btn-primary small" @click="fixAudio">一键修复声音并试响</button>
      </div>
      <div class="item test-row">
        <button class="btn btn-ghost small" @click="selfTest">自检播报（训练同路径）</button>
        <button class="btn btn-ghost small" @click="refreshDiag">刷新诊断</button>
      </div>
      <div class="item test-row">
        <a class="btn btn-ghost small" href="/diag.html" target="_blank">打开自检页</a>
      </div>
    </div>

    <p class="tiny about">
      Jiao Timer 0.3.0 · Stage A (Web 第一版)<br />
      语音为预生成的音频片段（粤语/普通话各一套，离线可播）。<br />
      浏览器在锁屏/后台时可能节流或停止计时与播放，这是 Web 平台的限制，iOS 原生版本（Stage B）另行处理。
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue'
import NumberField from '../components/NumberField.vue'
import { state, saveSettings, saveDefaults, clearAllData, exportData, importData, goHome, showToast, selfTestCue, fixAudioNow } from '../store/app'
import { audioEngine } from '../audio/audioEngine'

import type { AppSettings } from '../storage/localStore'

const s = computed(() => state.settings)
const d = computed(() => state.settings.defaults)
const fileInput = ref<HTMLInputElement | null>(null)

function onToggle(key: 'soundEnabled' | 'sfxEnabled' | 'speechEnabled' | 'countdownEnabled' | 'vibration' | 'keepAwake', ev: Event) {
  saveSettings({ [key]: (ev.target as HTMLInputElement).checked } as Partial<AppSettings>)
}

function onTickEvery(ev: Event) {
  saveSettings({ tickEvery: (ev.target as HTMLSelectElement).value as AppSettings['tickEvery'] })
}

function onMode(ev: Event) {
  saveSettings({ speechMode: (ev.target as HTMLSelectElement).value as AppSettings['speechMode'] })
}

function onLanguage(ev: Event) {
  audioEngine.unlock()
  saveSettings({ language: (ev.target as HTMLSelectElement).value as AppSettings['language'] })
}

function onVoice(ev: Event) {
  audioEngine.unlock()
  saveSettings({ voice: (ev.target as HTMLSelectElement).value as AppSettings['voice'] })
}

function trySfx() {
  audioEngine.unlock()
  audioEngine.testSfx('work')
}

const diag = ref(audioEngine.diagnostics())

function fixAudio() {
  fixAudioNow()
  refreshDiag()
}

function selfTest() {
  selfTestCue()
  refreshDiag()
}

function refreshDiag() {
  diag.value = audioEngine.diagnostics()
}

let diagTimer: number | null = null

onMounted(() => {
  diagTimer = window.setInterval(() => {
    diag.value = audioEngine.diagnostics()
  }, 800)
})

onUnmounted(() => {
  if (diagTimer) window.clearInterval(diagTimer)
})

function tryTick() {
  audioEngine.unlock()
  audioEngine.testSfx('tick')
}

function trySpeech() {
  audioEngine.unlock()
  if (!audioEngine.ready) {
    showToast('语音片段尚未载入')
    return
  }
  audioEngine.enqueue({
    id: 'test-' + Date.now(),
    priority: 0,
    sfx: 'work',
    clips: ['session_start'],
    text: '训练开始',
    phaseIndex: 9999
  })
}

function doExport() {
  const data = exportData()
  const blob = new Blob([data], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'jiao-timer-backup-' + new Date().toISOString().slice(0, 10) + '.json'
  a.click()
  URL.revokeObjectURL(url)
  showToast('已导出备份')
}

function pickImport() {
  fileInput.value?.click()
}

function onImportFile(ev: Event) {
  const file = (ev.target as HTMLInputElement).files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    importData(String(reader.result || ''))
    ;(ev.target as HTMLInputElement).value = ''
  }
  reader.readAsText(file)
}

function doClear() {
  if (window.confirm('确定清除全部本机资料（方案、设置、记录）？')) clearAllData()
}
</script>

<style scoped>
.group-title {
  margin: 14px 2px 8px;
  font-size: 13px;
  color: var(--tp-text-secondary);
  letter-spacing: 0.4px;
}

.list {
  padding: 0 14px;
}

.item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 13px 0;
  font-size: 15px;
  border-bottom: 1px solid var(--tp-border);
}

.item:last-child {
  border-bottom: none;
}

.item input[type='checkbox'] {
  width: 20px;
  height: 20px;
  accent-color: var(--tp-action-primary);
}

.select {
  background: var(--tp-app-bg);
  border: 1px solid var(--tp-border);
  border-radius: 8px;
  padding: 7px 10px;
  font-size: 14px;
}

.test-row {
  gap: 10px;
}

.small {
  padding: 9px 14px;
  font-size: 13px;
  flex: 1;
}

.diag .item {
  align-items: center;
}

.diag .bad {
  color: var(--tp-danger);
}

.mono {
  font-family: var(--tp-tabular);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.diag-log {
  padding: 10px 0;
  border-bottom: 1px solid var(--tp-border);
  display: flex;
  flex-direction: column;
  gap: 3px;
  max-height: 150px;
  overflow-y: auto;
}

.diag-log .mono {
  text-align: left;
  color: var(--tp-text-secondary);
}

a.btn {
  text-decoration: none;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--tp-text-primary);
}

.hidden-file {
  display: none;
}

.about {
  margin-top: 22px;
  line-height: 1.7;
  text-align: center;
}
</style>
