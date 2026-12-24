<script setup lang="ts">
// 確認ダイアログ（ui-store の dialog を表示する）
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import type { DialogRequest } from '../../state/ui-store';
import AppIcon from './AppIcon.vue';

const props = defineProps<{ dialog: DialogRequest }>();
const emit = defineEmits<{ choose: [id: string, text: string] }>();

const root = ref<HTMLElement | null>(null);
const text = ref(props.dialog.input?.value ?? '');
const error = computed(() => props.dialog.input?.validate?.(text.value.trim()) ?? null);
const blocked = computed(() => !!props.dialog.input && (!text.value.trim() || !!error.value));

// 入力欄で Enter：主ボタンを押す。日本語の変換を決める Enter では押さない
function onEnter(e: KeyboardEvent): void {
  if (e.isComposing) return;
  e.preventDefault();
  const ok = props.dialog.buttons.find((b) => b.kind === 'primary');
  if (ok && !blocked.value) emit('choose', ok.id, text.value);
}

function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape' && !e.isComposing) {
    e.preventDefault();
    emit('choose', props.dialog.cancelId, '');
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKey);
  // 入力欄があれば入力欄に、なければ主ボタンに合わせる
  nextTick(() => {
    const input = root.value?.querySelector<HTMLInputElement>('input');
    if (input) {
      input.focus();
      input.select();
    } else root.value?.querySelector<HTMLButtonElement>('button.primary, button.danger, button')?.focus();
  });
});
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <div class="overlay">
    <div ref="root" class="dialog" role="dialog" aria-modal="true" :aria-label="dialog.title">
      <div class="head">
        <AppIcon v-if="dialog.danger" name="warn" :size="18" :stroke-width="1.6" class="warn" />
        <div class="title">{{ dialog.title }}</div>
      </div>
      <div v-if="dialog.body" class="body">{{ dialog.body }}</div>
      <div v-if="dialog.input" class="field">
        <input v-model="text" class="input" type="text" spellcheck="false" :maxlength="dialog.input.maxLength" :aria-label="dialog.input.label" :placeholder="dialog.input.label" @keydown.enter="onEnter" />
        <div v-if="error" class="error" role="alert">{{ error }}</div>
      </div>
      <div v-if="dialog.list && dialog.list.length" class="list">
        <div v-for="(row, i) in dialog.list" :key="i" class="list-row">
          <span class="name">{{ row.name }}</span>
          <span class="reason">{{ row.reason }}</span>
        </div>
      </div>
      <div class="buttons">
        <button v-for="b in dialog.buttons" :key="b.id" type="button" class="btn" :class="b.kind" :disabled="blocked && b.id !== dialog.cancelId" @click="emit('choose', b.id, text)">
          {{ b.label }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(10, 11, 14, 0.55);
}
.dialog {
  width: 460px;
  max-width: calc(100vw - 32px);
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 20px 20px 16px;
  background: var(--bg-panel);
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
}
.head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.warn {
  color: var(--danger);
  flex: none;
}
.title {
  font-size: 13px;
  font-weight: 600;
}
.body {
  color: var(--text-muted);
  line-height: 1.6;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
.field .input {
  width: 100%;
  height: 30px;
}
.error {
  margin-top: 6px;
  color: var(--danger);
  font-size: 11.5px;
}
.list {
  display: flex;
  flex-direction: column;
  max-height: 180px;
  overflow-y: auto;
  padding: 4px 0;
  background: var(--bg);
  border-radius: 6px;
}
.list-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 12px;
}
.name {
  font-family: var(--font-mono);
  font-size: 12px;
  overflow-wrap: anywhere;
}
.reason {
  flex: none;
  color: var(--danger);
  font-size: 11px;
}
.buttons {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 8px;
}
.btn.danger {
  background: var(--bg-input);
}
</style>
