import { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, Lightbulb } from 'lucide-react';
import type { Answers, Category, CategoryLogic } from '../logic/types.ts';
import { optionsWithAny } from '../logic/categories.ts';
import { ANY, visibleQuestions } from '../logic/engine.ts';
import { go } from '../lib/route.ts';
import { TopBar } from '../components/TopBar.tsx';
import { CatIcon } from '../components/CatIcon.tsx';
import s from './Wizard.module.css';

/** 選んだ印を見せてから次へ進むまでの間（押したことが分かる最短。PLAYBOOK マイクロ 100–200ms） */
const CONFIRM_MS = 180;

/**
 * 質問ウィザード：1画面1問、選択肢をタップすると次へ（打ち込みなし）。
 * 結果画面の答えのチップから戻ってきた時は、まだ答えていない質問だけを聞いて結果へ戻る。
 */
export function Wizard({ cat, logic, qid, answers }: { cat: Category; logic: CategoryLogic; qid: string; answers: Answers }) {
  const qs = visibleQuestions(logic, answers);
  const idx = Math.max(0, qs.findIndex((q) => q.id === qid));
  const q = qs[idx];
  const [picked, setPicked] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { headingRef.current?.focus({ preventScroll: true }); }, [qid]);

  const choose = (optId: string) => {
    if (picked) return;
    setPicked(optId);
    const next: Answers = { ...answers, [q.id]: optId };
    // 答えを変えて見えなくなった質問の答えは消す（条件に残さない）
    const vis = visibleQuestions(logic, next);
    for (const k of Object.keys(next)) if (!vis.some((v) => v.id === k)) delete next[k];
    const after = vis.slice(vis.findIndex((v) => v.id === q.id) + 1).find((v) => !(v.id in next));
    timer.current = window.setTimeout(() => {
      if (after) go({ name: 'q', cat: cat.id, qid: after.id, answers: next });
      else go({ name: 'r', cat: cat.id, answers: next });
    }, CONFIRM_MS);
  };

  const current = answers[q.id];
  const opts = optionsWithAny(q);
  return (
    <>
      <TopBar
        title={<span className={s.barTitle}><CatIcon name={cat.icon} size={18} />{cat.name}</span>}
        onBack={() => history.back()}
        onHome={() => go({ name: 'home' })}
        progress={{ at: idx + 1, of: qs.length }}
      />
      <main className="page">
        <div className={s.qhead}>
          <p className={s.step}><span className="num">{idx + 1}</span> / <span className="num">{qs.length}</span>　お客さまに聞く</p>
          <h1 ref={headingRef} tabIndex={-1} className={s.ask}>{q.ask}</h1>
          {q.hint && <p className={s.hint}><Lightbulb aria-hidden="true" />{q.hint}</p>}
        </div>
        <ul className={s.options} role="list">
          {opts.map((o) => {
            const isAny = o.id === ANY;
            const on = picked === o.id || (!picked && current === o.id);
            return (
              <li key={o.id}>
                <button
                  type="button"
                  className={[s.opt, isAny ? s.any : '', on ? s.on : ''].join(' ')}
                  aria-pressed={on}
                  onClick={() => choose(o.id)}
                >
                  <span className={s.optText}>
                    <span className={s.label}>{o.label}</span>
                    {o.sub && <span className={s.sub}>{o.sub}</span>}
                  </span>
                  <span className={s.mark} aria-hidden="true">{on ? <Check /> : <ChevronRight />}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </main>
    </>
  );
}
