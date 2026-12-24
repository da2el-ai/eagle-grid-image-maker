<script setup lang="ts">
// 上部のバーの左：プリセットの選択と、保存・名前を付けて保存・リネーム・削除（01 の 9.1）
import { computed } from 'vue';
import { useApp } from '../app-context';
import { t } from '../i18n';
import AppIcon from './ui/AppIcon.vue';

// 一覧の「元の名前 <未保存>」「プリセットなし」の行の値。プリセットの行は番号にして、名前とぶつからないようにする
const STATUS = 'status';

const { presets, presetActions, view } = useApp();
const { state, dirty } = presets;

const statusLabel = computed(() => {
  if (state.current === null) return t('preset.none');
  return dirty.value ? t('preset.unsaved', { name: state.current }) : null;
});
const selected = computed(() => (statusLabel.value ? STATUS : String(state.list.findIndex((p) => p.name === state.current))));

function onChange(e: Event): void {
  const el = e.target as HTMLSelectElement;
  const p = state.list[Number(el.value)];
  // 確認でやめたときのために、表示を先に戻しておく。切り替わったら Vue が表示を変える
  el.value = selected.value;
  if (p) void presetActions.select(p.name);
}
</script>

<template>
  <div class="presets" role="group" :aria-label="t('preset.label')">
    <div class="select">
      <select class="input" :value="selected" :title="statusLabel ?? state.current ?? ''" :aria-label="t('preset.label')" :disabled="view.exporting.value" @change="onChange">
        <option v-if="statusLabel" :value="STATUS" hidden>{{ statusLabel }}</option>
        <option v-for="(p, i) in state.list" :key="p.name" :value="String(i)">{{ p.name }}</option>
      </select>
      <AppIcon class="mark" name="chevron" :size="14" :stroke-width="1.6" />
    </div>
    <button type="button" class="btn" :disabled="!dirty" @click="presetActions.save">{{ t('preset.save') }}</button>
    <button type="button" class="btn" @click="presetActions.saveAs">{{ t('preset.saveAs') }}</button>
    <button type="button" class="btn" :disabled="state.current === null" @click="presetActions.rename">{{ t('preset.rename') }}</button>
    <button type="button" class="btn" :disabled="state.current === null" @click="presetActions.remove">{{ t('preset.delete') }}</button>
  </div>
</template>

<style scoped>
.presets {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 4px;
}
.select {
  position: relative;
  width: 220px;
  min-width: 0;
  margin-right: 4px;
}
select {
  appearance: none;
  width: 100%;
  height: 28px;
  padding-right: 28px;
  text-overflow: ellipsis;
}
.mark {
  position: absolute;
  right: 8px;
  top: 7px;
  pointer-events: none;
  color: var(--text-muted);
}
.btn {
  flex: none;
  padding: 0 10px;
}
</style>
