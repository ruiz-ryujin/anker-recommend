import type { Catalog } from '../logic/types.ts';

export type LoadState =
  | { status: 'loading' }
  | { status: 'error'; detail: string }
  | { status: 'ready'; data: Catalog };

/** catalog.json を読む。形が崩れていたら、どこが崩れているかを返す */
export async function loadCatalog(): Promise<LoadState> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data/catalog.json`, { cache: 'no-cache' });
    if (!res.ok) return { status: 'error', detail: `サーバーから商品データが届きませんでした（HTTP ${res.status}）。少し待ってから「もう一度読み込む」を押してください。` };
    const data = (await res.json()) as Catalog;
    if (!Array.isArray(data.products) || !Array.isArray(data.cats)) return { status: 'error', detail: '商品データの形が正しくありません（products / cats が無い）' };
    return { status: 'ready', data };
  } catch (e) {
    return { status: 'error', detail: navigator.onLine ? `データの受け取りに失敗しました（${(e as Error).message}）。「もう一度読み込む」を押してください。` : '通信できません。電波の良い所で、もう一度読み込んでください' };
  }
}
