<template>
  <div class="screen">
    <div class="topbar">
      <h1>Jiao Timer</h1>
      <div class="spacer"></div>
      <button class="icon-btn" :title="t('nav.log')" @click="openHistory">🕘</button>
      <button class="icon-btn" :title="t('nav.settings')" @click="openSettings">⚙</button>
    </div>

    <button v-if="state.live.active" class="resume-banner" @click="backToPlayer">
      <span class="dot"></span>
      {{ t('home.running', { name: state.live.planName }) }}
    </button>

    <button class="btn btn-primary new-btn" @click="openEditor()">{{ t('home.new') }}</button>

    <div v-if="lastPlan && state.plans.length > 1" class="quick">
      <span class="muted">{{ t('home.quick') }}</span>
      <button class="btn btn-ghost quick-btn" @click="start(lastPlan)">{{ lastPlan.name }}</button>
    </div>

    <p class="section-title">{{ t('home.mine', { n: state.plans.length }) }}</p>

    <div class="plan-list">
      <div v-for="plan in state.plans" :key="plan.id" class="card plan-card">
        <div class="plan-top">
          <div class="plan-name">{{ plan.name }}</div>
          <div class="plan-total">{{ formatDurationMs(totalMs(plan)) }}</div>
        </div>
        <div class="chips">
          <span class="chip" :style="chipStyle('var(--tp-icon-prepare)')">{{ t('home.chipPrep', { n: plan.preparationSeconds }) }}</span>
          <span class="chip" :style="chipStyle('var(--tp-icon-work)')">{{ t('home.chipWork', { n: plan.workSeconds }) }}</span>
          <span class="chip" :style="chipStyle('var(--tp-icon-rest)')">{{ t('home.chipRest', { n: plan.restSeconds }) }}</span>
          <span class="chip" :style="chipStyle('var(--tp-counter-round)')">{{ t('home.chipRounds', { n: plan.roundsPerCycle }) }}</span>
          <span class="chip" :style="chipStyle('var(--tp-counter-cycle)')">{{ t('home.chipCycles', { n: plan.cycles }) }}</span>
          <span class="chip" :style="chipStyle('var(--tp-icon-repeat)')">{{ t('home.chipCycleRest', { n: plan.cycleRestSeconds }) }}</span>
          <span v-if="plan.warmupSeconds > 0" class="chip" :style="chipStyle('var(--tp-icon-prepare)')">{{ t('home.chipWarmup', { n: plan.warmupSeconds }) }}</span>
          <span v-if="plan.cooldownSeconds > 0" class="chip" :style="chipStyle('var(--tp-phase-cooldown)')">{{ t('home.chipCooldown', { n: plan.cooldownSeconds }) }}</span>
        </div>
        <div class="plan-actions">
          <button class="btn btn-primary start-btn" @click="start(plan)">{{ t('home.start') }}</button>
          <button class="btn btn-ghost" @click="openEditor(plan.id)">{{ t('home.edit') }}</button>
          <button class="btn btn-ghost" @click="duplicatePlan(plan.id)">{{ t('home.dup') }}</button>
          <button class="btn btn-danger" @click="confirmDelete(plan)">{{ t('home.del') }}</button>
        </div>
      </div>
    </div>

    <p class="tiny foot">{{ t('home.foot') }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { state, openEditor, openSettings, openHistory, duplicatePlan, deletePlan, startWorkout, showToast } from '../store/app'
import { totalDurationMs } from '../core/schedule'
import { t } from '../i18n'
import { formatDurationMs } from '../core/format'
import type { WorkoutPlan } from '../core/types'

const totalMs = (p: WorkoutPlan) => totalDurationMs(p)
const lastPlan = computed(() => state.plans.find((p) => p.id === state.meta.lastPlanId) || null)

function start(plan: WorkoutPlan) {
  if (state.live.active) {
    showToast(t('toast.busy'))
    return
  }
  startWorkout({ ...plan })
}

function backToPlayer() {
  state.view = 'player'
}

function confirmDelete(plan: WorkoutPlan) {
  if (window.confirm(t('toast.deletedConfirm', { name: plan.name }))) {
    deletePlan(plan.id)
  }
}

function chipStyle(color: string) {
  return { borderColor: color, color: color }
}
</script>

<style scoped>
.resume-banner {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 12px 14px;
  border-radius: var(--tp-radius-md);
  background: var(--tp-panel-raised);
  border: 1px solid var(--tp-border);
  color: var(--tp-action-primary);
  font-size: 14px;
  margin-bottom: 14px;
}

.resume-banner .dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--tp-action-primary);
  animation: pulse 1.4s infinite ease-in-out;
}

@keyframes pulse {
  0%,
  100% {
    opacity: 0.35;
  }
  50% {
    opacity: 1;
  }
}

.new-btn {
  width: 100%;
  margin-bottom: 14px;
}

.quick {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.quick-btn {
  padding: 9px 16px;
  font-size: 14px;
}

.section-title {
  margin: 6px 2px 10px;
  font-size: 13px;
  color: var(--tp-text-secondary);
  letter-spacing: 0.4px;
}

.plan-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.plan-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}

.plan-name {
  font-size: 17px;
  font-weight: 700;
}

.plan-total {
  font-size: 15px;
  font-variant-numeric: tabular-nums;
  color: var(--tp-action-primary);
  font-weight: 700;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 10px 0 12px;
}

.chip {
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 999px;
  border: 1px solid var(--tp-border);
  color: var(--tp-text-secondary);
  font-variant-numeric: tabular-nums;
}

.plan-actions {
  display: flex;
  gap: 8px;
}

.plan-actions .btn {
  padding: 9px 12px;
  font-size: 13px;
}

.plan-actions .start-btn {
  flex: 1;
}

.foot {
  margin-top: 26px;
  text-align: center;
}
</style>
