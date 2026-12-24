// プリセット：設定に名前を付けて保存する（01 の 9.1）
// - 並び順（sortKey・sortDir）は含めない。ドラッグでの並べ替えで「未保存」にならないようにするため
// - 保存先は設定と同じ localStorage
import { computed, reactive } from 'vue';
import type { Settings } from '../core/settings';
import { defaultStorage, sanitizeSettings, type KeyValueStorage } from './settings-store';

const STORAGE_KEY = 'egim.presets.v1';
export const PRESET_NAME_MAX = 60;

export type PresetValues = Omit<Settings, 'sortKey' | 'sortDir'>;

export interface Preset {
  name: string; // 重複しない。プリセットの区別にも使う
  values: PresetValues;
}

interface PresetsState {
  list: Preset[]; // 名前順
  current: string | null; // 選んでいるプリセットの名前。null＝プリセットなし
}

const collator = new Intl.Collator('ja', { numeric: true });
const sortByName = (list: Preset[]) => [...list].sort((a, b) => collator.compare(a.name, b.name));

// プリセットに入れる値を取り出す。おかしな値は初期値に直す
export function toPresetValues(raw: unknown): PresetValues {
  const { sortKey: _key, sortDir: _dir, ...values } = sanitizeSettings(raw);
  return values;
}

const sameValues = (a: PresetValues, b: PresetValues) => (Object.keys(a) as (keyof PresetValues)[]).every((k) => a[k] === b[k]);

function loadPresets(storage: KeyValueStorage | null): PresetsState {
  const empty: PresetsState = { list: [], current: null };
  try {
    const raw = JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null') as { list?: unknown; current?: unknown } | null;
    if (!raw || !Array.isArray(raw.list)) return empty;
    const byName = new Map<string, Preset>();
    for (const p of raw.list as ({ name?: unknown; values?: unknown } | null)[]) {
      if (!p || typeof p.name !== 'string' || !p.name || byName.has(p.name)) continue;
      byName.set(p.name, { name: p.name, values: toPresetValues(p.values) });
    }
    const current = typeof raw.current === 'string' && byName.has(raw.current) ? raw.current : null;
    return { list: sortByName([...byName.values()]), current };
  } catch {
    return empty;
  }
}

export function createPresetsStore(settings: Settings, storage: KeyValueStorage | null = defaultStorage()) {
  const state = reactive<PresetsState>(loadPresets(storage));
  const find = (name: string | null) => state.list.find((p) => p.name === name) ?? null;
  const current = computed(() => find(state.current));
  // 選んでいるプリセットから変えた値があるか
  const dirty = computed(() => !!current.value && !sameValues(toPresetValues(settings), current.value.values));

  // 書き込めたときだけ状態を変える。書き込めなければ false
  function commit(list: Preset[], name: string | null): boolean {
    const next: PresetsState = { list: sortByName(list), current: name };
    try {
      if (!storage) return false;
      storage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      return false;
    }
    Object.assign(state, next);
    return true;
  }

  // 今の設定を name で保存して、選んだ状態にする。同じ名前があれば上書きする
  function saveAs(name: string): boolean {
    return commit([...state.list.filter((p) => p.name !== name), { name, values: toPresetValues(settings) }], name);
  }

  // 選んでいるプリセットに上書きする
  function save(): boolean {
    return state.current !== null && saveAs(state.current);
  }

  // プリセットを選んで、設定に反映する（並び順は今のまま）
  function select(name: string): boolean {
    const p = find(name);
    if (!p || !commit(state.list, name)) return false;
    Object.assign(settings, p.values);
    return true;
  }

  // 選んでいるプリセットの名前を変える。保存していない変更はそのまま残る
  function rename(name: string): boolean {
    const p = current.value;
    if (!p || (name !== p.name && find(name))) return false;
    return commit(
      state.list.map((x) => (x.name === p.name ? { ...x, name } : x)),
      name,
    );
  }

  // 選んでいるプリセットを消す。今の設定は変えない
  function remove(): boolean {
    return state.current !== null && commit(state.list.filter((p) => p.name !== state.current), null);
  }

  return { state, dirty, exists: (name: string) => !!find(name), save, saveAs, select, rename, remove };
}

export type PresetsStore = ReturnType<typeof createPresetsStore>;
