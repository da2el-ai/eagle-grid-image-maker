// 画面の状態：選んでいるカテゴリ・表示しているページ・削除モード・ダイアログ
import { reactive } from 'vue';

export type Tab = 'grid' | 'image' | 'text' | 'look' | 'export';
export const TABS: Tab[] = ['grid', 'image', 'text', 'look', 'export'];

export interface DialogButton {
  id: string;
  label: string;
  kind?: 'primary' | 'danger';
}

// 文字の入力欄。validate はエラーの文言を返す（なければ null）
export interface DialogInput {
  label: string;
  value: string; // 最初に入れておく文字
  maxLength?: number;
  validate?: (value: string) => string | null; // 前後の空白を除いた値を渡す
}

export interface DialogRequest {
  title: string;
  body?: string;
  danger?: boolean;
  list?: { name: string; reason: string }[];
  input?: DialogInput; // 空のままでは、cancelId 以外のボタンを押せない
  buttons: DialogButton[];
  cancelId: string; // Esc で閉じたときに返す id
}

interface OpenDialog extends DialogRequest {
  resolve: (id: string, text: string) => void;
}

export interface UiState {
  tab: Tab;
  page: number; // 0 始まり
  trash: boolean; // 削除モード
  reordering: boolean; // 挿入移動のドラッグ中
  dialog: OpenDialog | null;
}

export function createUiStore() {
  const state = reactive<UiState>({ tab: 'grid', page: 0, trash: false, reordering: false, dialog: null });

  // ダイアログを出して、押されたボタンの id を返す
  function ask(req: DialogRequest): Promise<string> {
    // 前のダイアログが残っていたら、キャンセルとして閉じる
    state.dialog?.resolve(state.dialog.cancelId, '');
    return new Promise((resolve) => {
      state.dialog = { ...req, resolve };
    });
  }

  // 文字を入力するダイアログを出して、入力した文字を返す。やめたら null
  function askText(req: DialogRequest & { input: DialogInput }): Promise<string | null> {
    state.dialog?.resolve(state.dialog.cancelId, '');
    return new Promise((resolve) => {
      state.dialog = { ...req, resolve: (id, text) => resolve(id === req.cancelId ? null : text) };
    });
  }

  function choose(id: string, text = ''): void {
    const d = state.dialog;
    state.dialog = null;
    d?.resolve(id, text);
  }

  return { state, ask, askText, choose };
}

export type UiStore = ReturnType<typeof createUiStore>;
