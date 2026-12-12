/**
 * 表示言語の一覧。お客さんに見せる画面（結果・比較・詳細・一覧）だけが切り替わる。
 * スタッフが操作する画面（ホーム・質問）は常に日本語。
 * 言語を足す時：ここに1行足し、src/i18n/<id>/ に ui.ts・phrases.ts・data/*.json を置く（en と同じ形）。
 */
export const LOCALES = [
  { id: 'ja', name: '日本語', short: 'JA', html: 'ja' },
  { id: 'en', name: 'English', short: 'EN', html: 'en' },
  // 後で：{ id: 'zh', name: '简体中文', short: '中文', html: 'zh-Hans' }, { id: 'ko', name: '한국어', short: '한국어', html: 'ko' },
] as const;

export type Lang = (typeof LOCALES)[number]['id'];
export const DEFAULT_LANG: Lang = 'ja';
export const isLang = (x: unknown): x is Lang => LOCALES.some((l) => l.id === x);
export const localeOf = (id: Lang) => LOCALES.find((l) => l.id === id)!;
