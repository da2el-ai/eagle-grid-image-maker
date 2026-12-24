import { describe, expect, it } from 'vitest';
import { reactive } from 'vue';
import { defaultSettings, type Settings } from '../core/settings';
import { createPresetActions } from './preset-actions';
import { createPresetsStore } from './presets-store';
import type { KeyValueStorage } from './settings-store';
import { createUiStore } from './ui-store';

const memoryStorage = (): KeyValueStorage => {
  const data: Record<string, string> = {};
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
};

function setup(storage = memoryStorage()) {
  const settings = reactive(defaultSettings()) as Settings;
  const presets = createPresetsStore(settings, storage);
  const ui = createUiStore();
  const flags = { exporting: false };
  const actions = createPresetActions(presets, ui, () => flags.exporting);
  return { settings, presets, ui, actions, storage, flags };
}

// 次のダイアログが出るまで待つ
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('presets-store', () => {
  it('名前を付けて保存すると、そのプリセットを選んだ状態になる', () => {
    const { presets, settings } = setup();
    expect([presets.state.current, presets.dirty.value]).toEqual([null, false]);
    settings.gap = 20;
    expect(presets.saveAs('A')).toBe(true);
    expect([presets.state.current, presets.dirty.value]).toEqual(['A', false]);
  });

  it('値を変えると未保存になり、元の値に戻すと消える', () => {
    const { presets, settings } = setup();
    presets.saveAs('A');
    settings.title = 'x';
    expect(presets.dirty.value).toBe(true);
    settings.title = '';
    expect(presets.dirty.value).toBe(false);
  });

  it('並び順は含めない', () => {
    const { presets, settings } = setup();
    presets.saveAs('A');
    settings.sortKey = 'manual';
    settings.sortDir = 'desc';
    expect(presets.dirty.value).toBe(false);
    presets.select('A');
    expect([settings.sortKey, settings.sortDir]).toEqual(['manual', 'desc']);
  });

  it('選ぶと保存した値になる。同じものを選び直すと変更を捨てる', () => {
    const { presets, settings } = setup();
    presets.saveAs('A');
    settings.cols = null;
    settings.rows = 2;
    settings.flow = 'down';
    presets.saveAs('B');
    presets.select('A');
    expect([settings.cols, settings.rows, settings.flow]).toEqual([4, null, 'right']);
    settings.gap = 99;
    presets.select('A');
    expect([settings.gap, presets.dirty.value]).toEqual([8, false]);
  });

  it('次に起動したとき、選んでいたプリセットと未保存の状態が戻る', () => {
    const { presets, settings, storage } = setup();
    settings.gap = 20;
    presets.saveAs('A');
    // 自動保存された設定が、プリセットから変わっている場合
    const again = createPresetsStore(reactive({ ...settings, gap: 30 }), storage);
    expect([again.state.current, again.dirty.value]).toEqual(['A', true]);
    const same = createPresetsStore(reactive({ ...settings }), storage);
    expect(same.dirty.value).toBe(false);
  });

  it('リネームしても、未保存の変更と保存した値は残る', () => {
    const { presets, settings } = setup();
    presets.saveAs('A');
    presets.saveAs('B');
    settings.gap = 99;
    expect(presets.rename('A')).toBe(false);
    expect(presets.rename('C')).toBe(true);
    expect(presets.state.list.map((p) => p.name)).toEqual(['A', 'C']);
    expect([presets.state.current, presets.dirty.value]).toEqual(['C', true]);
  });

  it('削除すると、設定はそのままでプリセットなしになる', () => {
    const { presets, settings } = setup();
    settings.gap = 20;
    presets.saveAs('A');
    presets.remove();
    expect([presets.state.current, presets.state.list.length, settings.gap]).toEqual([null, 0, 20]);
  });

  it('書き込めなければ、状態を変えずに false を返す', () => {
    const { presets } = setup({
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    });
    expect(presets.saveAs('A')).toBe(false);
    expect(presets.state.list).toEqual([]);
  });

  it('壊れた保存データでも起動できる', () => {
    for (const text of ['{', '[]', '{"list":[null,{"name":3},{"name":"A","values":{"gap":"x"}}],"current":"Z"}']) {
      const p = createPresetsStore(reactive(defaultSettings()), { getItem: () => text, setItem: () => {} });
      expect(p.state.current).toBe(null);
    }
  });
});

describe('preset-actions', () => {
  it('同じ名前なら上書きを確認し、やめたら名前の入力に戻る', async () => {
    const { presets, settings, ui, actions } = setup();
    presets.saveAs('A');
    settings.gap = 50;
    const done = actions.saveAs();
    ui.choose('ok', ' A ');
    await tick();
    expect(ui.state.dialog?.input).toBeUndefined();
    ui.choose('cancel');
    await tick();
    expect(ui.state.dialog?.input?.value).toBe('A');
    ui.choose('ok', 'B');
    await done;
    expect(presets.state.current).toBe('B');
    expect(presets.state.list.find((p) => p.name === 'A')?.values.gap).toBe(8);
  });

  it('未保存のときに別のプリセットを選ぶと確認する', async () => {
    const { presets, settings, ui, actions } = setup();
    presets.saveAs('A');
    presets.saveAs('B');
    settings.gap = 50;
    let done = actions.select('A');
    ui.choose('cancel');
    await done;
    expect([presets.state.current, settings.gap]).toEqual(['B', 50]);
    done = actions.select('A');
    ui.choose('ok');
    await done;
    expect([presets.state.current, settings.gap]).toEqual(['A', 8]);
  });

  it('書き出し中は切り替えない', async () => {
    const { presets, actions, flags } = setup();
    presets.saveAs('A');
    presets.saveAs('B');
    flags.exporting = true;
    await actions.select('A');
    expect(presets.state.current).toBe('B');
  });
});
