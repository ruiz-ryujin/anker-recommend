import { useMemo, useState } from 'react';
import { CircleAlert, CircleCheck, Columns3, ExternalLink, Pencil, RotateCcw, SearchX, Wallet } from 'lucide-react';
import type { Answers, Catalog, Category, CategoryLogic, Pick, Product } from '../logic/types.ts';
import { optionsWithAny } from '../logic/categories.ts';
import { ANY, recommend, visibleQuestions, yen } from '../logic/engine.ts';
import { go } from '../lib/route.ts';
import { TopBar } from '../components/TopBar.tsx';
import { ProductPhoto } from '../components/ProductPhoto.tsx';
import { Price } from '../components/Price.tsx';
import { Badges } from '../components/Badges.tsx';
import { Button } from '../components/Button.tsx';
import s from './Results.module.css';

export function Results({ cat, logic, answers, data }: { cat: Category; logic: CategoryLogic; answers: Answers; data: Catalog }) {
  const out = useMemo(() => recommend(logic, data.products, answers), [logic, data, answers]);
  const byId = useMemo(() => new Map(data.products.map((p) => [p.id, p])), [data]);
  const [sel, setSel] = useState<string[]>(() => out.picks.map((x) => x.p.id));
  const qs = visibleQuestions(logic, answers);
  const edit = (qid: string) => go({ name: 'q', cat: cat.id, qid, answers: Object.fromEntries(Object.entries(answers).filter(([k]) => k !== qid)) });
  const restart = () => go({ name: 'q', cat: cat.id, qid: qs[0].id, answers: {} });
  const toggle = (id: string) => setSel((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]));
  const compare = (ids: string[]) => go({ name: 'c', cat: cat.id, answers, ids });

  const [top, ...rest] = out.picks;
  return (
    <>
      <TopBar title={`${cat.name}のおすすめ`} onBack={() => history.back()} onHome={() => go({ name: 'home' })} />
      <main className={['page-wide', s.page, out.picks.length ? s.hasBar : ''].join(' ')}>
        <section aria-label="お客さまの答え" className={s.answers}>
          <ul className={s.chips}>
            {qs.map((q) => {
              const o = optionsWithAny(q).find((x) => x.id === answers[q.id]);
              return (
                <li key={q.id}>
                  <button type="button" className={s.chip} onClick={() => edit(q.id)} aria-label={`${q.short}：${o?.label ?? '未回答'}（変える）`}>
                    <span className={s.chipK}>{q.short}</span>
                    <span className={[s.chipV, o?.id === ANY ? s.muted : ''].join(' ')}>{o ? (o.id === ANY ? '特にない' : o.label) : '未回答'}</span>
                    <Pencil aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {out.picks.length === 0 && (
          <section className={s.empty} aria-live="polite">
            <SearchX aria-hidden="true" className={s.emptyIcon} />
            <h1 className={s.emptyTitle}>この組み合わせに<wbr />合う商品はありません</h1>
            {out.blockers.length > 0 ? (
              <>
                <p className={s.emptyText}>次の答えを「特にない」に変えると、候補が出ます。</p>
                <ul className={s.blockers}>
                  {out.blockers.map((b) => (
                    <li key={b.qid}>
                      <Button variant="secondary" block onClick={() => go({ name: 'r', cat: cat.id, answers: { ...answers, [b.qid]: ANY } })}>
                        {b.ask}「{b.label}」→ 特にない（{b.count}件）
                      </Button>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className={s.emptyText}>答えを変えて、もう一度しぼってください。</p>
            )}
            <Button variant="ghost" icon={<RotateCcw />} onClick={restart}>最初から答え直す</Button>
          </section>
        )}

        {out.budgetRelaxed && out.budget !== null && (
          <p className={s.relaxed} role="status"><Wallet aria-hidden="true" />ご予算（{yen(out.budget)}まで）に収まる商品はありません。条件に合うもののうち、ご予算に近いものを出しています。</p>
        )}

        {out.cheap && out.picks.length > 0 && (
          <p className={s.relaxed} role="status"><Wallet aria-hidden="true" />
            {out.cheap.of === out.cheap.kept
              ? `「安め」：条件に合う${out.cheap.of}件を、安いものほど上に出しています。`
              : `「安め」：条件に合う${out.cheap.of}件のうち、安いほうの${out.cheap.kept}件から、安いものほど上に出しています。`}
          </p>
        )}

        {top && (
          <div className={s.layout}>
            <PickCard pick={top} rank={1} relaxed={out.budgetRelaxed} byId={byId} checked={data.meta.checked}
              selected={sel.includes(top.p.id)} onToggle={() => toggle(top.p.id)} onDetail={() => compare([top.p.id])} hero />
            {rest.length > 0 && (
              <section className={s.others} aria-label="ほかの候補">
                <h2 className="sec-label">{out.budgetRelaxed ? 'ほかの候補' : 'ほかの候補（1位との違い）'}</h2>
                {rest.map((x, i) => (
                  <PickCard key={x.p.id} pick={x} rank={i + 2} relaxed={out.budgetRelaxed} byId={byId} checked={data.meta.checked}
                    selected={sel.includes(x.p.id)} onToggle={() => toggle(x.p.id)} onDetail={() => compare([x.p.id])} />
                ))}
              </section>
            )}
          </div>
        )}
      </main>

      {out.picks.length > 0 && (
        <div className={s.bottom}>
          <div className={s.bottomInner}>
            <Button variant="ghost" icon={<RotateCcw />} onClick={restart} className={s.restart}>やり直す</Button>
            <Button block icon={<Columns3 />} disabled={sel.length === 0} onClick={() => compare(out.picks.map((x) => x.p.id).filter((id) => sel.includes(id)))}>
              {sel.length === 0 ? '比べる商品を選んでください' : sel.length === 1 ? '詳しく見る' : `${sel.length}件を比べる`}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

function PickCard({ pick, rank, relaxed, byId, checked, selected, onToggle, onDetail, hero }: {
  pick: Pick; rank: number; relaxed: boolean; byId: Map<string, Product>; checked: string;
  selected: boolean; onToggle: () => void; onDetail: () => void; hero?: boolean;
}) {
  const { p } = pick;
  const addons = p.addons.map((id) => byId.get(id)).filter((x): x is Product => !!x);
  const label = relaxed ? (rank === 1 ? 'ご予算に最も近い' : `候補 ${rank}`) : rank === 1 ? 'いちばん合う' : `候補 ${rank}`;
  return (
    <article className={[s.card, hero ? s.hero : s.compact].join(' ')} aria-label={`${label}：${p.name}`}>
      <div className={s.cardHead}>
        <span className={[s.rank, rank === 1 && !relaxed ? s.rank1 : ''].join(' ')}>{label}</span>
        {pick.overBudget > 0 && <span className={s.over}><Wallet aria-hidden="true" />予算を{yen(pick.overBudget)}超えます</span>}
      </div>
      <div className={s.main}>
        <ProductPhoto src={p.img ?? undefined} alt={p.name} size={hero ? "lg" : "md"} priority />
        <div className={s.info}>
          <h3 className={s.name}>{p.name}</h3>
          <p className={s.short}>{p.short}</p>
          <Price p={p} size={hero ? 'lg' : 'md'} showVariants={hero} />
          <Badges p={p} checked={checked} />
        </div>
      </div>
      {pick.diffs.length > 0 && (
        <ul className={s.diffs} aria-label="1位との違い">{pick.diffs.map((d) => <li key={d}>{d}</li>)}</ul>
      )}
      <div className={s.block}>
        <h4 className={s.blockTitle}>おすすめの理由</h4>
        <ul className={s.reasons}>
          {(hero ? pick.reasons : pick.reasons.slice(0, 3)).map((r) => <li key={r}><CircleCheck aria-hidden="true" />{r}</li>)}
        </ul>
      </div>
      {hero && p.checks.length > 0 && (
        <div className={s.block}>
          <h4 className={s.blockTitle}>お客さまに確認すること</h4>
          <ul className={s.checks}>{p.checks.map((c) => <li key={c}><CircleAlert aria-hidden="true" />{c}</li>)}</ul>
        </div>
      )}
      {addons.length > 0 && (
        <p className={s.addons}>一緒に案内できる：{addons.map((a) => `${a.name}（${yen(a.price)}${a.priceMax > a.price ? '〜' : ''}）`).join('、')}</p>
      )}
      <div className={s.actions}>
        <label className={s.pickBox}>
          <input type="checkbox" checked={selected} onChange={onToggle} />
          <span>比べる</span>
        </label>
        <button type="button" className={s.link} onClick={onDetail}>良い点・気になる点</button>
        <a className={s.link} href={p.url} target="_blank" rel="noopener noreferrer">公式ページ<ExternalLink aria-hidden="true" /></a>
      </div>
    </article>
  );
}
