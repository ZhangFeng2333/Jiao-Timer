<template>
  <div class="app-shell">
    <HomeView v-if="state.view === 'home'" />
    <EditorView v-else-if="state.view === 'editor'" />
    <PlayerView v-else-if="state.view === 'player'" />
    <SettingsView v-else-if="state.view === 'settings'" />
    <HistoryView v-else-if="state.view === 'history'" />
    <div v-if="state.toast" class="toast">{{ state.toast }}</div>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { state, initApp } from './store/app'
import HomeView from './features/HomeView.vue'
import EditorView from './features/EditorView.vue'
import PlayerView from './features/PlayerView.vue'
import SettingsView from './features/SettingsView.vue'
import HistoryView from './features/HistoryView.vue'

onMounted(() => {
  initApp()
})
</script>

<style>
@import './styles/tokens.css';
@import './styles/base.css';
</style>
