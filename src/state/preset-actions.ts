// プリセットのボタンを押したときの操作（名前の入力・確認をしてから実行する）
import { t } from '../i18n';
import { PRESET_NAME_MAX, type PresetsStore } from './presets-store';
import type { UiStore } from './ui-store';

export function createPresetActions(presets: PresetsStore, ui: UiStore, exporting: () => boolean) {
  const { state } = presets;

  // 保存先に書き込めなかったら知らせる
  async function report(ok: boolean): Promise<void> {
    if (ok) return;
    await ui.ask({
      title: t('preset.failedTitle'),
      body: t('preset.failedBody'),
      danger: true,
      buttons: [{ id: 'close', label: t('dialog.close'), kind: 'primary' }],
      cancelId: 'close',
    });
  }

  async function confirm(title: string, body: string, okLabel: string): Promise<boolean> {
    const id = await ui.ask({
      title,
      body,
      danger: true,
      buttons: [
        { id: 'cancel', label: t('dialog.cancel') },
        { id: 'ok', label: okLabel, kind: 'danger' },
      ],
      cancelId: 'cancel',
    });
    return id === 'ok';
  }

  // 名前を聞く。やめたら null
  async function askName(title: string, okLabel: string, value: string, validate?: (name: string) => string | null): Promise<string | null> {
    const text = await ui.askText({
      title,
      input: { label: t('preset.name'), value, maxLength: PRESET_NAME_MAX, validate },
      buttons: [
        { id: 'cancel', label: t('dialog.cancel') },
        { id: 'ok', label: okLabel, kind: 'primary' },
      ],
      cancelId: 'cancel',
    });
    return text?.trim() || null;
  }

  // 一覧から選ぶ。今のプリセットを選び直したら、変更を捨てて保存した値に戻す
  async function select(name: string): Promise<void> {
    if (exporting()) return;
    if (presets.dirty.value && name !== state.current) {
      const body = t('preset.switchBody', { name: state.current ?? '' });
      if (!(await confirm(t('preset.switchTitle'), body, t('preset.switchOk')))) return;
    }
    await report(presets.select(name));
  }

  async function save(): Promise<void> {
    if (presets.dirty.value) await report(presets.save());
  }

  // 名前を付けて保存。同じ名前があれば上書きの確認をし、やめたら名前の入力に戻る
  async function saveAs(): Promise<void> {
    let name: string | null = state.current ?? '';
    for (;;) {
      name = await askName(t('preset.saveAsTitle'), t('preset.save'), name);
      if (name === null) return;
      if (!presets.exists(name)) break;
      if (await confirm(t('preset.overwriteTitle'), t('preset.overwriteBody', { name }), t('preset.overwriteOk'))) break;
    }
    await report(presets.saveAs(name));
  }

  async function rename(): Promise<void> {
    const cur = state.current;
    if (cur === null) return;
    const name = await askName(t('preset.renameTitle'), t('preset.renameOk'), cur, (n) => (n !== cur && presets.exists(n) ? t('preset.nameExists') : null));
    if (name !== null && name !== cur) await report(presets.rename(name));
  }

  async function remove(): Promise<void> {
    if (state.current === null) return;
    if (await confirm(t('preset.deleteTitle'), t('preset.deleteBody', { name: state.current }), t('preset.delete'))) await report(presets.remove());
  }

  return { select, save, saveAs, rename, remove };
}

export type PresetActions = ReturnType<typeof createPresetActions>;
