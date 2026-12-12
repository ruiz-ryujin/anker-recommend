import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { DEFAULT_LANG, isLang, localeOf, type Lang } from './locales.ts';
import { JA_PACK, loadPack, type Pack } from './packs.ts';

/** 選んだ言語は端末に保存（次に開いた時も同じ言語）。保存できない環境では日本語から */
const KEY = 'navi:lang';
function savedLang(): Lang {
  try { const v = localStorage.getItem(KEY); return isLang(v) ? v : DEFAULT_LANG; } catch { return DEFAULT_LANG; }
}

interface Ctx { pack: Pack; lang: Lang; setLang: (l: Lang) => void; busy: boolean }
const LangCtx = createContext<Ctx>({ pack: JA_PACK, lang: 'ja', setLang: () => {}, busy: false });

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(savedLang);
  const [pack, setPack] = useState<Pack | null>(lang === 'ja' ? JA_PACK : null);
  useEffect(() => {
    let alive = true;
    loadPack(lang).then((p) => { if (alive) setPack(p); }).catch(() => { if (alive) setPack(JA_PACK); });
    return () => { alive = false; };
  }, [lang]);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try { localStorage.setItem(KEY, l); } catch { /* 保存できなくても切り替えはする */ }
  }, []);
  // 最初に保存された言語を読み込むまでは何も出さない（日本語が一瞬出て切り替わるのを避ける）。切り替え中は前の言語のまま
  if (!pack) return null;
  return <LangCtx.Provider value={{ pack, lang, setLang, busy: pack.lang !== lang }}>{children}</LangCtx.Provider>;
}

/** 部品で使う：選んだ言語の文言（t）と訳（tx） */
export function usePack() {
  return useContext(LangCtx);
}

/** お客さんに見せる画面（の一番外側）で使う：usePack と同じ＋ html の lang をこの画面の間だけ合わせる */
export function useI18n() {
  const c = useContext(LangCtx);
  useEffect(() => {
    document.documentElement.lang = localeOf(c.pack.lang).html;
    return () => { document.documentElement.lang = 'ja'; };
  }, [c.pack.lang]);
  return c;
}
