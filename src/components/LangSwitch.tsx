import { Languages } from 'lucide-react';
import { LOCALES, localeOf, type Lang } from '../i18n/locales.ts';
import { usePack } from '../i18n/LangContext.tsx';
import s from './LangSwitch.module.css';

/**
 * 表示言語の切り替え（お客さんに見せる画面の上端）。
 * 2言語の間は、押すたびにもう一方へ（ボタンには切り替え先の言語名を、その言語で書く）。
 * 3言語以上になったら、端末の選択リストで選ぶ形になる。
 */
export function LangSwitch() {
  const { lang, setLang, busy, pack } = usePack();
  const label = `${pack.t.langSwitch} / Language`;
  if (LOCALES.length === 2) {
    const next = LOCALES.find((l) => l.id !== lang)!;
    return (
      <button type="button" className={s.btn} onClick={() => setLang(next.id)} aria-label={`${label}: ${next.name}`} lang={next.html} aria-busy={busy || undefined}>
        <Languages aria-hidden="true" />
        <span>{next.name}</span>
      </button>
    );
  }
  return (
    <label className={s.btn}>
      <Languages aria-hidden="true" />
      <span>{localeOf(lang).short}</span>
      <select className={s.select} value={lang} aria-label={label} onChange={(e) => setLang(e.target.value as Lang)}>
        {LOCALES.map((l) => <option key={l.id} value={l.id} lang={l.html}>{l.name}</option>)}
      </select>
    </label>
  );
}
