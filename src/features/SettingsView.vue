<template>
  <div class="screen">
    <div class="topbar">
      <button class="icon-btn" @click="goHome">←</button>
      <h1>{{ t('nav.settings') }}</h1>
    </div>

    <div class="card list" style="margin-top: 6px">
      <label class="item">
        <span>{{ t('st.uiLang') }}</span>
        <select class="select" :value="s.uiLocale" @change="onUiLocale">
          <option value="zh">{{ t('st.langZh') }}</option>
          <option value="yue">{{ t('st.langYue') }}</option>
        </select>
      </label>
      <label class="item">
        <span>{{ t('st.theme') }}</span>
        <select class="select" :value="s.theme" @change="onTheme">
          <option value="system">{{ t('st.themeSystem') }}</option>
          <option value="light">{{ t('st.themeLight') }}</option>
          <option value="dark">{{ t('st.themeDark') }}</option>
        </select>
      </label>
    </div>

    <p class="group-title">{{ t('st.sound') }}</p>
    <div class="card list">
      <label class="item">
        <span>{{ t('st.master') }}</span>
        <input type="checkbox" :checked="s.soundEnabled" @change="onToggle('soundEnabled', $event)" />
      </label>
      <label class="item">
        <span>{{ t('st.sfx') }}</span>
        <input type="checkbox" :checked="s.sfxEnabled" @change="onToggle('sfxEnabled', $event)" />
      </label>
      <label class="item">
        <span>{{ t('st.speech') }}</span>
        <input type="checkbox" :checked="s.speechEnabled" @change="onToggle('speechEnabled', $event)" />
      </label>
      <label class="item">
        <span>{{ t('st.cd') }}</span>
        <input type="checkbox" :checked="s.countdownEnabled" @change="onToggle('countdownEnabled', $event)" />
      </label>
      <label class="item">
        <span>{{ t('st.tickEvery') }}</span>
        <select class="select" :value="s.tickEvery" @change="onTickEvery">
          <option value="off">{{ t('st.tickOff') }}</option>
          <option value="work">{{ t('st.tickWork') }}</option>
          <option value="all">{{ t('st.tickAll') }}</option>
        </select>
      </label>
      <label class="item">
        <span>{{ t('st.mode') }}</span>
        <select class="select" :value="s.speechMode" @change="onMode">
          <option value="minimal">{{ t('st.modeMin') }}</option>
          <option value="standard">{{ t('st.modeStd') }}</option>
          <option value="detailed">{{ t('st.modeDet') }}</option>
        </select>
      </label>
      <label class="item">
        <span>{{ t('st.lang') }}</span>
        <select class="select" :value="s.language" @change="onLanguage">
          <option value="yue">{{ t('st.langYue') }}</option>
          <option value="zh">{{ t('st.langZh') }}</option>
          <option value="guilin">{{ t('st.langGuilin') }}</option>
        </select>
      </label>
      <label class="item">
        <span>{{ t('st.voice') }}</span>
        <select class="select" :value="s.voice" :disabled="s.language === 'guilin'" @change="onVoice">
          <option value="female">{{ t('st.voiceF') }}</option>
          <option value="male">{{ t('st.voiceM') }}</option>
        </select>
      </label>
      <div class="item test-row">
        <button class="btn btn-ghost small" @click="trySfx">{{ t('st.trySfx') }}</button>
        <button class="btn btn-ghost small" @click="trySpeech">{{ t('st.trySpeech') }}</button>
      </div>
      <div class="item test-row">
        <button class="btn btn-ghost small" @click="tryTick">{{ t('st.tryTick') }}</button>
      </div>
    </div>

    <p class="group-title">{{ t('st.defaults') }}</p>
    <div class="card list">
      <NumberField :label="t('phase.preparation')" unit="秒" :model-value="d.preparationSeconds" @update:model-value="(v) => saveDefaults({ preparationSeconds: v })" :max="3600" />
      <NumberField :label="t('phase.warmup')" unit="秒" :model-value="d.warmupSeconds" @update:model-value="(v) => saveDefaults({ warmupSeconds: v })" :max="3600" />
      <NumberField :label="t('phase.work')" unit="秒" :model-value="d.workSeconds" @update:model-value="(v) => saveDefaults({ workSeconds: v })" :min="1" :max="3600" />
      <NumberField :label="t('phase.rest')" unit="秒" :model-value="d.restSeconds" @update:model-value="(v) => saveDefaults({ restSeconds: v })" :max="3600" />
      <NumberField :label="t('ed.rounds')" unit="轮" :model-value="d.roundsPerCycle" @update:model-value="(v) => saveDefaults({ roundsPerCycle: v })" :min="1" :max="99" />
      <NumberField :label="t('ed.cycles')" unit="组" :model-value="d.cycles" @update:model-value="(v) => saveDefaults({ cycles: v })" :min="1" :max="99" />
      <NumberField :label="t('phase.cycle-rest')" unit="秒" :model-value="d.cycleRestSeconds" @update:model-value="(v) => saveDefaults({ cycleRestSeconds: v })" :max="3600" />
      <NumberField :label="t('phase.cooldown')" unit="秒" :model-value="d.cooldownSeconds" @update:model-value="(v) => saveDefaults({ cooldownSeconds: v })" :max="3600" />
    </div>

    <p class="group-title">{{ t('st.other') }}</p>
    <div class="card list">
      <label class="item">
        <span>{{ t('st.vib') }}</span>
        <input type="checkbox" :checked="s.vibration" @change="onToggle('vibration', $event)" />
      </label>
      <label class="item">
        <span>{{ t('st.wake') }}</span>
        <input type="checkbox" :checked="s.keepAwake" @change="onToggle('keepAwake', $event)" />
      </label>
      <div class="item test-row">
        <button class="btn btn-ghost small" @click="doExport">{{ t('st.export') }}</button>
        <button class="btn btn-ghost small" @click="pickImport">{{ t('st.import') }}</button>
        <input ref="fileInput" type="file" accept="application/json,.json" class="hidden-file" @change="onImportFile" />
      </div>
      <div class="item test-row">
        <button class="btn btn-danger small" @click="doClear">{{ t('st.clear') }}</button>
      </div>
    </div>

    <p class="group-title">{{ t('st.diagTitle') }}</p>
    <div class="card list diag">
      <div class="item">
        <span>{{ t('st.diagSwitches') }}</span>
        <b class="mono" :class="{ bad: !(s.soundEnabled && s.sfxEnabled) }">
          {{ s.soundEnabled ? t('common.on') : t('common.off') }} / {{ s.sfxEnabled ? t('common.on') : t('common.off') }} / {{ s.speechEnabled ? t('common.on') : t('common.off') }}
        </b>
      </div>
      <div class="item">
        <span>{{ t('st.diagTickMode') }}</span>
        <b class="mono" :class="{ bad: s.tickEvery === 'off' }">{{ s.tickEvery }} / {{ s.speechMode }}</b>
      </div>
      <div class="item">
        <span>{{ t('st.diagCdMode') }}</span>
        <b class="mono" :class="{ bad: !s.countdownEnabled }">{{ s.countdownEnabled ? t('common.on') : t('common.off') }} / {{ s.speechMode }}</b>
      </div>
      <div class="item"><span>{{ t('st.diagDevice') }}</span><b class="mono">{{ diag.ua }} / {{ diag.mediaUnlocked ? t('st.unlocked') : t('st.locked') }}</b></div>
      <div class="item"><span>{{ t('st.diagCtx') }}</span><b class="mono">{{ diag.ctxState }}</b></div>
      <div class="item"><span>{{ t('st.diagRate') }}</span><b class="mono">{{ diag.sampleRate }} / {{ diag.currentTime }}s</b></div>
      <div class="item"><span>{{ t('st.diagClips') }}</span><b class="mono">{{ diag.manifestOk ? t('common.ok') : t('common.fail') }} / {{ diag.decoded }}</b></div>
      <div class="item"><span>{{ t('st.diagPlaying') }}</span><b class="mono">{{ diag.voice }} / {{ diag.queue }} / {{ diag.playing || '-' }}</b></div>
      <div class="diag-log">
        <div v-for="(l, i) in state.audioLog" :key="i" class="mono tiny">{{ l }}</div>
        <div v-if="!state.audioLog.length" class="tiny">{{ t('st.diagNoLog') }}</div>
      </div>
      <div class="item test-row">
        <button class="btn btn-primary small" @click="fixAudio">{{ t('st.diagFix') }}</button>
      </div>
      <div class="item test-row">
        <button class="btn btn-ghost small" @click="selfTest">{{ t('st.diagSelfTest') }}</button>
        <button class="btn btn-ghost small" @click="refreshDiag">{{ t('st.diagRefresh') }}</button>
      </div>
      <div class="item test-row">
        <a class="btn btn-ghost small" href="/diag.html" target="_blank">{{ t('st.diagPage') }}</a>
      </div>
    </div>

    <p class="tiny about">
      {{ t('st.aboutVersion', { v: '0.4.1' }) }}<br />
      {{ t('st.about1') }}<br />
      {{ t('st.about2') }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue'
import NumberField from '../components/NumberField.vue'
import { state, saveSettings, saveDefaults, clearAllData, exportData, importData, goHome, showToast, selfTestCue, fixAudioNow } from '../store/app'
import { audioEngine } from '../audio/audioEngine'
import { t } from '../i18n'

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

function onTheme(ev: Event) {
  saveSettings({ theme: (ev.target as HTMLSelectElement).value as AppSettings['theme'] })
}

function onUiLocale(ev: Event) {
  saveSettings({ uiLocale: (ev.target as HTMLSelectElement).value as AppSettings['uiLocale'] })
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
