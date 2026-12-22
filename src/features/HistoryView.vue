<template>
  <div class="screen">
    <div class="topbar">
      <button class="icon-btn" @click="goHome">←</button>
      <h1>{{ t('hi.title') }}</h1>
    </div>

    <div v-if="!state.history.length" class="empty">
      <div class="empty-icon">🕘</div>
      <p class="muted">{{ t('hi.empty') }}</p>
    </div>

    <div v-else class="list">
      <div v-for="rec in state.history" :key="rec.id" class="card row-item">
        <div>
          <div class="name">{{ rec.planName }}</div>
          <div class="tiny">{{ formatDateTime(rec.startedAt) }}</div>
        </div>
        <div class="stat" :class="rec.status">
          <div class="dur">{{ formatClock(rec.elapsedSeconds) }}</div>
          <div class="tiny">{{ rec.status === 'completed' ? t('hi.done') : t('hi.cancelled') }} · {{ t('hi.planned', { t: formatClock(rec.plannedSeconds) }) }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { state, goHome } from '../store/app'
import { formatDateTime, formatClock } from '../core/format'
import { t } from '../i18n'
</script>

<style scoped>
.empty {
  margin-top: 80px;
  text-align: center;
}

.empty-icon {
  font-size: 38px;
  opacity: 0.5;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.row-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.name {
  font-size: 15px;
  font-weight: 700;
}

.stat {
  text-align: right;
}

.stat .dur {
  font-size: 16px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.stat.completed .dur {
  color: var(--tp-action-primary);
}

.stat.cancelled .dur {
  color: var(--tp-text-secondary);
}
</style>
