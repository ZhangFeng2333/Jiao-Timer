<template>
  <div class="player" :class="themeClass" :style="bgVars">
    <div class="p-top">
      <button class="ghost-btn" @click="toHome">{{ backLabel }}</button>
      <span class="plan-name">{{ live.planName }}</span>
      <span class="audio-flag" :title="soundTitle">{{ soundIcon }}</span>
    </div>

    <div v-if="state.notice" class="notice">{{ state.notice }}</div>
    <div v-if="state.audioHint" class="notice hint" @click="unlockAudio">{{ state.audioHint }}</div>
    <div v-if="state.settings.soundEnabled && !state.settings.sfxEnabled" class="notice warn">
      {{ t('pl.sfxOff') }}
    </div>
    <div v-if="!state.settings.soundEnabled" class="notice warn">{{ t('pl.soundOff') }}</div>
    <div v-if="!state.settings.countdownEnabled" class="notice warn">
      {{ t('pl.cdOff') }}
    </div>
    <div v-if="live.audioNote" class="notice warn">{{ live.audioNote }}</div>
    <div class="audio-state">
      <span class="audio-state-text" :class="{ bad: switchesOff }">{{ audioSummary }}</span>
      <button v-if="switchesOff" class="fix-btn" @click="fixAudioNow">{{ t('pl.fix') }}</button>
    </div>

    <div class="p-main">
      <div class="phase-tag">
        <span class="phase-icon">{{ icon }}</span>{{ phaseLabel }}
      </div>
      <div class="big-time">{{ clock }}</div>
      <div class="p-counters">
        <span v-if="live.round > 0" class="counter round">{{ t('pl.roundBadge', { r: live.round, n: live.totalRounds }) }}</span>
        <span v-if="live.cycle > 0" class="counter cycle">{{ t('pl.cycleBadge', { c: live.cycle, n: live.totalCycles }) }}</span>
      </div>
      <div class="next-line">
        <template v-if="live.nextKind">
          {{ nextText }}
        </template>
        <template v-else>{{ t('pl.last') }}</template>
      </div>
    </div>

    <div class="p-bottom">
      <div class="progress">
        <div class="bar" :style="{ width: progressPct + '%' }"></div>
      </div>
      <div class="progress-meta">
        <span>{{ formatDurationMs(live.elapsedMs) }}</span>
        <span>{{ formatDurationMs(live.totalMs) }}</span>
      </div>
      <div class="controls">
        <button class="ctl" @click="restartPhase">{{ t('pl.restartPhase') }}</button>
        <button class="ctl main" @click="togglePause">{{ paused ? t('pl.resume') : t('pl.pause') }}</button>
        <button class="ctl" @click="skipPhase">{{ t('pl.skip') }}</button>
      </div>
      <button class="cancel-btn" @click="onCancel">{{ t('pl.cancel') }}</button>
    </div>

    <div v-if="paused" class="overlay">
      <div class="overlay-card">
        <div class="overlay-title">{{ t('pl.paused') }}</div>
        <div class="overlay-sub">{{ phaseLabel }} · {{ t('pl.left') }} {{ clock }}</div>
        <button class="btn btn-primary" @click="togglePause">{{ t('pl.resume') }}</button>
      </div>
    </div>

    <div v-if="completed" class="overlay">
      <div class="overlay-card">
        <div class="overlay-title">{{ t('pl.done') }}</div>
        <div class="overlay-sub">{{ t('pl.totalTime', { t: formatDurationMs(live.elapsedMs) }) }}</div>
        <div class="overlay-actions">
          <button class="btn btn-primary" @click="again">{{ t('pl.again') }}</button>
          <button class="btn btn-ghost" @click="leave">{{ t('pl.list') }}</button>
        </div>
      </div>
    </div>

    <div v-if="cancelled" class="overlay">
      <div class="overlay-card">
        <div class="overlay-title">{{ t('pl.cancelled') }}</div>
        <div class="overlay-sub">{{ t('pl.usedTime', { t: formatDurationMs(live.elapsedMs) }) }}</div>
        <div class="overlay-actions">
          <button class="btn btn-primary" @click="again">{{ t('pl.restartAll') }}</button>
          <button class="btn btn-ghost" @click="leave">{{ t('pl.list') }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import {
  state,
  togglePause,
  fixAudioNow,
  audioStateSummary,
  anyAudioSwitchOff,
  skipPhase,
  restartPhase,
  cancelWorkout,
  closePlayer,
  startWorkout,
  goHome
} from '../store/app'
import { formatDurationMs, formatClock, phaseIcon } from '../core/format'
import { audioEngine } from '../audio/audioEngine'
import type { PhaseKind } from '../core/types'
import { t } from '../i18n'

const live = state.live

const phaseKey = computed<PhaseKind>(() => (live.phaseKind as PhaseKind) || 'work')
const phaseLabel = computed(() => t('phase.' + phaseKey.value))
const icon = computed(() => phaseIcon(phaseKey.value))

const paused = computed(() => live.status === 'paused')
const completed = computed(() => live.status === 'completed')
const cancelled = computed(() => live.status === 'cancelled')

const clock = computed(() => formatClock(Math.ceil(live.remainingMs / 1000)))

const themeClass = computed(() => {
  if (paused.value || completed.value || cancelled.value) return 'theme-dim'
  return phaseKey.value === 'work' || phaseKey.value === 'preparation' || phaseKey.value === 'warmup'
    ? 'theme-dark'
    : 'theme-light'
})

const bgVars = computed(() => {
  let bg = 'var(--tp-phase-prepare)'
  if (paused.value || completed.value || cancelled.value) bg = 'var(--tp-app-bg)'
  else if (phaseKey.value === 'work') bg = 'var(--tp-phase-work)'
  else if (phaseKey.value === 'rest') bg = 'var(--tp-phase-rest)'
  else if (phaseKey.value === 'cycle-rest') bg = 'var(--tp-phase-cycle-rest)'
  else if (phaseKey.value === 'cooldown') bg = 'var(--tp-phase-cooldown)'
  else if (phaseKey.value === 'warmup') bg = 'var(--tp-phase-warmup)'
  return { background: bg }
})

const nextText = computed(() =>
  live.nextKind ? t('pl.next', { p: t('phase.' + live.nextKind), n: Math.round(live.nextDurationMs / 1000) }) : ''
)

const progressPct = computed(() => {
  if (!live.totalMs) return 0
  return Math.max(0, Math.min(100, (live.elapsedMs / live.totalMs) * 100))
})

const audioSummary = computed(() => audioStateSummary())
const switchesOff = computed(() => anyAudioSwitchOff())

const soundIcon = computed(() => {
  const s = state.settings
  if (!s.soundEnabled) return '🔇'
  if (s.sfxEnabled && s.speechEnabled) return '🔊'
  if (s.speechEnabled) return '🗣'
  if (s.sfxEnabled) return '🔔'
  return '🔇'
})

const soundTitle = computed(() => {
  const s = state.settings
  return '音效 ' + (s.sfxEnabled ? '开' : '关') + ' · 语音 ' + (s.speechEnabled ? '开' : '关') + ' · 模式 ' + s.speechMode
})

const inCooldown = computed(() => live.phaseKind === 'cooldown')

const backLabel = computed(() => (inCooldown.value ? t('pl.backCooldown') : t('pl.back')))

function toHome() {
  // 冷却及之后阶段：返回列表 = 直接结束整个训练
  if (inCooldown.value && live.active) {
    cancelWorkout()
    closePlayer()
    return
  }
  goHome()
}

function unlockAudio() {
  audioEngine.unlock()
  state.audioHint = ''
}

function onCancel() {
  cancelWorkout()
}

function again() {
  const plan = state.plans.find((p) => p.id === live.planId) || state.plans[0]
  closePlayer()
  if (plan) startWorkout({ ...plan })
}

function leave() {
  closePlayer()
}
</script>

<style scoped>
.player {
  position: relative;
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  padding: 14px 16px 22px;
  transition: background 0.25s linear;
}

.theme-dark {
  color: var(--tp-stage-text-dark);
}

.theme-light {
  color: var(--tp-stage-text-light);
}

.theme-dim {
  color: var(--tp-text-primary);
}

.p-top {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}

.ghost-btn {
  padding: 7px 12px;
  border-radius: 999px;
  border: 1px solid currentColor;
  font-size: 12px;
  opacity: 0.75;
  color: inherit;
}

.plan-name {
  flex: 1;
  text-align: center;
  font-size: 14px;
  font-weight: 600;
  opacity: 0.85;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.audio-flag {
  font-size: 16px;
}

.audio-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-top: 8px;
}

.audio-state-text {
  font-size: 11px;
  opacity: 0.72;
  letter-spacing: 0.3px;
}

.audio-state-text.bad {
  opacity: 1;
  color: var(--tp-danger);
  font-weight: 700;
}

.fix-btn {
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--tp-danger);
  color: var(--tp-stage-text-light);
  font-size: 12px;
  font-weight: 700;
}

.notice {
  margin-top: 10px;
  padding: 8px 12px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.35);
  color: var(--tp-text-primary);
  font-size: 12px;
  text-align: center;
}

.notice.hint {
  background: rgba(0, 0, 0, 0.72);
  color: var(--tp-action-primary);
}

.notice.warn {
  background: rgba(0, 0, 0, 0.6);
  color: var(--tp-danger);
}

.p-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.phase-tag {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 4px;
}

.phase-icon {
  font-size: 20px;
}

.big-time {
  font-family: var(--tp-tabular);
  font-size: clamp(84px, 30vw, 168px);
  font-weight: 800;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  letter-spacing: -2px;
}

.p-counters {
  display: flex;
  gap: 10px;
  margin-top: 4px;
}

.counter {
  font-size: 14px;
  font-weight: 700;
  padding: 5px 12px;
  border-radius: 999px;
  border: 2px solid currentColor;
  font-variant-numeric: tabular-nums;
}

.counter.round {
  border-color: var(--tp-counter-round);
  color: var(--tp-counter-round);
}

.counter.cycle {
  border-color: var(--tp-counter-cycle);
  color: var(--tp-counter-cycle);
}

.theme-dark .counter.round {
  color: #0a5ea8;
  border-color: #0a5ea8;
}

.theme-dark .counter.cycle {
  color: #8a6a00;
  border-color: #8a6a00;
}

.next-line {
  margin-top: 12px;
  font-size: 13px;
  opacity: 0.8;
}

.p-bottom {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.progress {
  height: 6px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.22);
  overflow: hidden;
}

.theme-dim .progress {
  background: var(--tp-panel-raised);
}

.bar {
  height: 100%;
  background: currentColor;
  opacity: 0.85;
  transition: width 0.2s linear;
}

.progress-meta {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  opacity: 0.75;
  font-variant-numeric: tabular-nums;
}

.controls {
  display: flex;
  gap: 10px;
}

.ctl {
  flex: 1;
  padding: 15px 8px;
  border-radius: 16px;
  border: 2px solid currentColor;
  color: inherit;
  font-size: 14px;
  font-weight: 700;
  background: rgba(0, 0, 0, 0.1);
}

.theme-dim .ctl {
  background: var(--tp-panel);
  border-color: var(--tp-border);
}

.ctl.main {
  flex: 1.4;
  background: rgba(0, 0, 0, 0.82);
  color: var(--tp-text-primary);
  border-color: transparent;
}

.theme-dim .ctl.main {
  background: var(--tp-action-primary);
  color: var(--tp-stage-text-dark);
}

.ctl:active {
  filter: brightness(0.9);
}

.cancel-btn {
  margin-top: 2px;
  width: 100%;
  padding: 13px 16px;
  border-radius: 16px;
  background: var(--tp-danger);
  color: var(--tp-stage-text-light);
  font-size: 14px;
  font-weight: 700;
}

.cancel-btn:active {
  filter: brightness(0.9);
}

.overlay {
  position: absolute;
  inset: 0;
  background: var(--tp-overlay-scrim);
  display: grid;
  place-items: center;
  padding: 20px;
  z-index: 30;
}

.overlay-card {
  width: 100%;
  max-width: 330px;
  background: var(--tp-overlay-panel);
  border: 1px solid var(--tp-border);
  border-radius: var(--tp-radius-lg);
  padding: 26px 20px;
  text-align: center;
  color: var(--tp-text-primary);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.overlay-title {
  font-size: 24px;
  font-weight: 800;
}

.overlay-sub {
  font-size: 14px;
  color: var(--tp-text-secondary);
  font-variant-numeric: tabular-nums;
}

.overlay-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 6px;
}
</style>
