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
import { useI18n, usePack } from '../i18n/LangContext.tsx';
import s from './Results.module.css';

export function Results({ cat, logic, answers, data }: { cat: Category; logic: CategoryLogic; answers: Answers; data: Catalog }) {
  const { pack: { t, tx } } = useI18n();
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
      <TopBar title={t.resultsTitle(tx(cat.name))} onBack={() => history.back()} onHome={() => go({ name: 'home' })} lang backLabel={t.back} homeLabel={t.toHome} />
      <main className={['page-wide', s.page, out.picks.length ? s.hasBar : ''].join(' ')}>
        <section aria-label={t.answersLabel} className={s.answers}>
          <ul className={s.chips}>
            {qs.map((q) => {
              const o = optionsWithAny(q).find((x) => x.id === answers[q.id]);
              const v = o ? (o.id === ANY ? t.anyShort : tx(o.label)) : t.unanswered;
              return (
                <li key={q.id}>
                  <button type="button" className={s.chip} onClick={() => edit(q.id)} aria-label={t.chipEdit(tx(q.short), o ? tx(o.label) : t.unanswered)}>
                    <span className={s.chipK}>{tx(q.short)}</span>
                    <span className={[s.chipV, o?.id === ANY ? s.muted : ''].join(' ')}>{v}</span>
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
            <h1 className={s.emptyTitle}>{t.emptyTitle[0]}<wbr />{t.emptyTitle[1]}</h1>
            {out.blockers.length > 0 ? (
              <>
                <p className={s.emptyText}>{t.emptyHint}</p>
                <ul className={s.blockers}>
                  {out.blockers.map((b) => (
                    <li key={b.qid}>
                      <Button variant="secondary" block onClick={() => go({ name: 'r', cat: cat.id, answers: { ...answers, [b.qid]: ANY } })}>
                        {t.blocker(tx(b.ask), tx(b.label), b.count)}
                      </Button>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className={s.emptyText}>{t.emptyRetry}</p>
            )}
            <Button variant="ghost" icon={<RotateCcw />} onClick={restart}>{t.restartFull}</Button>
          </section>
        )}

        {out.budgetRelaxed && out.budget !== null && (
          <p className={s.relaxed} role="status"><Wallet aria-hidden="true" />{t.relaxed(yen(out.budget))}</p>
        )}

        {out.cheap && out.picks.length > 0 && (
          <p className={s.relaxed} role="status"><Wallet aria-hidden="true" />
            {out.cheap.of === out.cheap.kept
              ? t.cheapAll(out.cheap.of)
              : t.cheapSome(out.cheap.of, out.cheap.kept)}
          </p>
        )}

        {top && (
          <div className={s.layout}>
            <PickCard pick={top} rank={1} relaxed={out.budgetRelaxed} byId={byId} checked={data.meta.checked}
              selected={sel.includes(top.p.id)} onToggle={() => toggle(top.p.id)} onDetail={() => compare([top.p.id])} hero />
            {rest.length > 0 && (
              <section className={s.others} aria-label={t.others}>
                <h2 className="sec-label">{out.budgetRelaxed ? t.others : t.othersDiff}</h2>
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
            <Button variant="ghost" icon={<RotateCcw />} onClick={restart} className={s.restart}>{t.restart}</Button>
            <Button block icon={<Columns3 />} disabled={sel.length === 0} onClick={() => compare(out.picks.map((x) => x.p.id).filter((id) => sel.includes(id)))}>
              {sel.length === 0 ? t.selectNone : sel.length === 1 ? t.selectOne : t.selectMany(sel.length)}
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
  const { pack: { t, tx, pn } } = usePack();
  const { p } = pick;
  const addons = p.addons.map((id) => byId.get(id)).filter((x): x is Product => !!x);
  const label = relaxed ? (rank === 1 ? t.rankClosest : t.rankN(rank)) : rank === 1 ? t.rankBest : t.rankN(rank);
  return (
    <article className={[s.card, hero ? s.hero : s.compact].join(' ')} aria-label={`${label}${t.colon}${pn(p.name)}`}>
      <div className={s.cardHead}>
        <span className={[s.rank, rank === 1 && !relaxed ? s.rank1 : ''].join(' ')}>{label}</span>
        {pick.overBudget > 0 && <span className={s.over}><Wallet aria-hidden="true" />{t.overBudget(yen(pick.overBudget))}</span>}
      </div>
      <div className={s.main}>
        <ProductPhoto src={p.img ?? undefined} alt={pn(p.name)} size={hero ? "lg" : "md"} priority />
        <div className={s.info}>
          <h3 className={s.name}>{pn(p.name)}</h3>
          <p className={s.short}>{tx(p.short)}</p>
          <Price p={p} size={hero ? 'lg' : 'md'} showVariants={hero} />
          <Badges p={p} checked={checked} />
        </div>
      </div>
      {pick.diffs.length > 0 && (
        <ul className={s.diffs} aria-label={t.diffsLabel}>{pick.diffs.map((d) => <li key={d}>{tx(d)}</li>)}</ul>
      )}
      <div className={s.block}>
        <h4 className={s.blockTitle}>{t.reasons}</h4>
        <ul className={s.reasons}>
          {(hero ? pick.reasons : pick.reasons.slice(0, 3)).map((r) => <li key={r}><CircleCheck aria-hidden="true" />{tx(r)}</li>)}
        </ul>
      </div>
      {hero && p.checks.length > 0 && (
        <div className={s.block}>
          <h4 className={s.blockTitle}>{t.checksForCustomer}</h4>
          <ul className={s.checks}>{p.checks.map((c) => <li key={c}><CircleAlert aria-hidden="true" />{tx(c)}</li>)}</ul>
        </div>
      )}
      {addons.length > 0 && (
        <p className={s.addons}>{t.addons}{addons.map((a) => pn(a.name) + t.paren(a.priceMax > a.price ? `${t.fromPrefix}${yen(a.price)}${t.fromMark}` : yen(a.price))).join(t.addonSep)}</p>
      )}
      <div className={s.actions}>
        <label className={s.pickBox}>
          <input type="checkbox" checked={selected} onChange={onToggle} />
          <span>{t.compareBox}</span>
        </label>
        <button type="button" className={s.link} onClick={onDetail}>{t.prosCons}</button>
        <a className={s.link} href={p.url} target="_blank" rel="noopener noreferrer">{t.officialPage}<ExternalLink aria-hidden="true" /></a>
      </div>
    </article>
  );
}
