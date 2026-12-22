<template>
  <div class="screen">
    <div class="topbar">
      <button class="icon-btn" @click="cancel">←</button>
      <h1>{{ state.editingIsNew ? '新建训练' : '编辑训练' }}</h1>
    </div>

    <div v-if="plan" class="card form">
      <label class="name-row">
        <span class="muted">方案名称</span>
        <input
          class="name-input"
          type="text"
          maxlength="40"
          :value="plan.name"
          @input="onName"
        />
      </label>

      <NumberField label="准备 Preparation" unit="秒" :color="'var(--tp-icon-prepare)'"
        :model-value="plan.preparationSeconds" @update:model-value="(v) => patch({ preparationSeconds: v })" :max="3600" />
      <NumberField label="热身 Warm-up" unit="秒" :color="'var(--tp-phase-warmup)'"
        :model-value="plan.warmupSeconds" @update:model-value="(v) => patch({ warmupSeconds: v })" :max="3600" />
      <NumberField label="运动 Work" unit="秒" :color="'var(--tp-icon-work)'"
        :model-value="plan.workSeconds" @update:model-value="(v) => patch({ workSeconds: v })" :min="1" :max="3600" />
      <NumberField label="休息 Rest" unit="秒" :color="'var(--tp-icon-rest)'"
        :model-value="plan.restSeconds" @update:model-value="(v) => patch({ restSeconds: v })" :max="3600" />
      <NumberField label="每组轮数 Round" unit="轮" :color="'var(--tp-counter-round)'"
        :model-value="plan.roundsPerCycle" @update:model-value="(v) => patch({ roundsPerCycle: v })" :min="1" :max="99" />
      <NumberField label="组数 Cycle" unit="组" :color="'var(--tp-counter-cycle)'"
        :model-value="plan.cycles" @update:model-value="(v) => patch({ cycles: v })" :min="1" :max="99" />
      <NumberField label="组间休息 Cycle Rest" unit="秒" :color="'var(--tp-icon-repeat)'"
        :model-value="plan.cycleRestSeconds" @update:model-value="(v) => patch({ cycleRestSeconds: v })" :max="3600" />
      <NumberField label="冷却 Cooldown" unit="秒" :color="'var(--tp-phase-cooldown)'"
        :model-value="plan.cooldownSeconds" @update:model-value="(v) => patch({ cooldownSeconds: v })" :max="3600" />
    </div>

    <div v-if="plan" class="summary">
      <div class="summary-total">
        <span class="muted">总时长</span>
        <span class="total-value">{{ formatDurationMs(total) }}</span>
      </div>
      <div class="summary-grid">
        <div><b>{{ steps.length }}</b><span class="tiny">个阶段</span></div>
        <div><b>{{ plan.cycles * plan.roundsPerCycle }}</b><span class="tiny">次运动</span></div>
        <div><b>{{ workTotal }}s</b><span class="tiny">运动合计</span></div>
      </div>
    </div>

    <p class="section-title">训练顺序预览</p>
    <div v-if="plan" class="seq card">
      <div v-for="s in steps" :key="s.index" class="seq-row">
        <span class="seq-dot" :style="{ background: colorOf(s.kind) }"></span>
        <span class="seq-kind">{{ labelOf(s.kind) }}</span>
        <span class="seq-meta tiny">{{ counterText(s) }}</span>
        <span class="seq-dur">{{ s.durationMs / 1000 }}s</span>
      </div>
    </div>

    <div class="actions">
      <button class="btn btn-ghost" @click="cancel">取消</button>
      <button class="btn btn-primary" @click="save">储存方案</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import NumberField from '../components/NumberField.vue'
import { state, updateEditing, saveEditing, showToast } from '../store/app'
import { buildPhaseSequence, totalDurationMs } from '../core/schedule'
import { formatDurationMs } from '../core/format'
import { PHASE_LABEL, type PhaseKind, type PhaseStep, type WorkoutPlan } from '../core/types'

const plan = computed(() => state.editing)

const steps = computed<PhaseStep[]>(() => (plan.value ? buildPhaseSequence(plan.value) : []))
const total = computed(() => (plan.value ? totalDurationMs(plan.value) : 0))
const workTotal = computed(() => (plan.value ? plan.value.cycles * plan.value.roundsPerCycle * plan.value.workSeconds : 0))

function patch(p: Partial<WorkoutPlan>) {
  updateEditing(p)
}

function onName(ev: Event) {
  updateEditing({ name: (ev.target as HTMLInputElement).value })
}

function colorOf(kind: PhaseKind): string {
  switch (kind) {
    case 'preparation':
      return 'var(--tp-phase-prepare)'
    case 'warmup':
      return 'var(--tp-phase-warmup)'
    case 'work':
      return 'var(--tp-phase-work)'
    case 'rest':
      return 'var(--tp-phase-rest)'
    case 'cycle-rest':
      return 'var(--tp-phase-cycle-rest)'
    case 'cooldown':
      return 'var(--tp-phase-cooldown)'
    default:
      return 'var(--tp-text-secondary)'
  }
}

function labelOf(kind: PhaseKind): string {
  return PHASE_LABEL[kind]
}

function counterText(s: PhaseStep): string {
  if (s.kind === 'work' || s.kind === 'rest') return `第 ${s.cycle} 组 · 第 ${s.round} 轮`
  if (s.kind === 'cycle-rest') return `第 ${s.cycle} 组完成`
  return ''
}

function cancel() {
  state.editing = null
  state.view = 'home'
}

function save() {
  if (!state.editing) return
  if (!state.editing.name.trim()) {
    showToast('请输入方案名称')
    return
  }
  saveEditing()
}
</script>

<style scoped>
.form {
  padding: 4px 14px;
}

.name-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 0;
  border-bottom: 1px solid var(--tp-border);
}

.name-input {
  background: var(--tp-app-bg);
  border: 1px solid var(--tp-border);
  border-radius: var(--tp-radius-sm);
  padding: 10px 12px;
  font-size: 16px;
}

.summary {
  margin: 14px 0 0;
  padding: 14px;
  border-radius: var(--tp-radius-md);
  background: var(--tp-panel-raised);
  border: 1px solid var(--tp-border);
}

.summary-total {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.total-value {
  font-size: 26px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: var(--tp-action-primary);
}

.summary-grid {
  display: flex;
  gap: 22px;
  margin-top: 10px;
}

.summary-grid div {
  display: flex;
  flex-direction: column;
}

.summary-grid b {
  font-size: 16px;
  font-variant-numeric: tabular-nums;
}

.section-title {
  margin: 18px 2px 8px;
  font-size: 13px;
  color: var(--tp-text-secondary);
}

.seq {
  padding: 6px 12px;
  max-height: 260px;
  overflow-y: auto;
}

.seq-row {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px 0;
  font-size: 13px;
  border-bottom: 1px solid var(--tp-panel-raised);
}

.seq-row:last-child {
  border-bottom: none;
}

.seq-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex-shrink: 0;
}

.seq-kind {
  min-width: 62px;
}

.seq-meta {
  flex: 1;
}

.seq-dur {
  font-variant-numeric: tabular-nums;
  color: var(--tp-text-primary);
}

.actions {
  display: flex;
  gap: 10px;
  margin-top: 18px;
}

.actions .btn {
  flex: 1;
}
</style>
