<template>
  <div class="nf">
    <div class="nf-label">
      <span class="nf-dot" :style="{ background: color }"></span>
      <span>{{ label }}</span>
    </div>
    <div class="nf-control">
      <button class="nf-btn" type="button" @click="step(-1)" :disabled="value <= min">−</button>
      <input
        class="nf-input"
        type="text"
        inputmode="numeric"
        :value="value"
        @input="onInput"
        @blur="onBlur"
      />
      <button class="nf-btn" type="button" @click="step(1)" :disabled="value >= max">＋</button>
      <span class="nf-unit">{{ unit }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    label: string
    modelValue: number
    unit?: string
    color?: string
    min?: number
    max?: number
    stepBy?: number
  }>(),
  { unit: '', color: 'var(--tp-text-secondary)', min: 0, max: 5999, stepBy: 1 }
)

const emit = defineEmits<{ (e: 'update:modelValue', v: number): void }>()

const value = ref(props.modelValue)

watch(
  () => props.modelValue,
  (v) => {
    if (v !== value.value) value.value = v
  }
)

function commit(n: number) {
  const clamped = Math.min(props.max, Math.max(props.min, Math.round(n)))
  value.value = clamped
  emit('update:modelValue', clamped)
}

function step(dir: number) {
  commit((Number.isFinite(value.value) ? value.value : 0) + dir * props.stepBy)
}

function onInput(ev: Event) {
  const raw = (ev.target as HTMLInputElement).value.replace(/[^0-9]/g, '')
  const n = raw === '' ? 0 : Number(raw)
  value.value = n
  emit('update:modelValue', Math.min(props.max, Math.max(props.min, n)))
  ;(ev.target as HTMLInputElement).value = raw
}

function onBlur() {
  commit(value.value)
}
</script>

<style scoped>
.nf {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 0;
  border-bottom: 1px solid var(--tp-border);
}

.nf:last-child {
  border-bottom: none;
}

.nf-label {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 15px;
}

.nf-dot {
  width: 10px;
  height: 10px;
  border-radius: 3px;
}

.nf-control {
  display: flex;
  align-items: center;
  gap: 6px;
}

.nf-btn {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: var(--tp-panel-raised);
  border: 1px solid var(--tp-border);
  color: var(--tp-text-primary);
  font-size: 16px;
  line-height: 1;
}

.nf-btn:disabled {
  opacity: 0.35;
}

.nf-input {
  width: 58px;
  height: 30px;
  text-align: center;
  background: var(--tp-app-bg);
  border: 1px solid var(--tp-border);
  border-radius: 8px;
  font-size: 15px;
  font-variant-numeric: tabular-nums;
}

.nf-unit {
  width: 28px;
  font-size: 12px;
  color: var(--tp-text-secondary);
}
</style>
