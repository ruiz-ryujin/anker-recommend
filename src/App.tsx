import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Columns3, ListChecks } from 'lucide-react';
import type { Catalog } from './logic/types.ts';
import { LOGIC } from './logic/categories.ts';
import { visibleQuestions } from './logic/engine.ts';
import { loadCatalog, type LoadState } from './lib/data.ts';
import { depth, go, href, parse, type Route } from './lib/route.ts';
import { cleanPick, pickCat, PICK_MAX, type ListState } from './logic/list.ts';
import { finishBoot } from './lib/boot.ts';
import { Home } from './screens/Home.tsx';
import { Wizard } from './screens/Wizard.tsx';
import { Results } from './screens/Results.tsx';
import { Compare } from './screens/Compare.tsx';
import { ProductList } from './screens/ProductList.tsx';
import { TopBar } from './components/TopBar.tsx';
import { Button } from './components/Button.tsx';
import { ErrorScreen, Loading } from './screens/Status.tsx';
import { LangProvider, useI18n } from './i18n/LangContext.tsx';

export function App() {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const reload = useCallback(() => {
    setLoad({ status: 'loading' });
    loadCatalog().then(setLoad);
  }, []);
  useEffect(reload, [reload]);
  useEffect(() => { if (load.status !== 'loading') finishBoot(); }, [load.status]);
  if (load.status === 'loading') return <Loading />;
  if (load.status === 'error') return <ErrorScreen detail={load.detail} onRetry={reload} />;
  return <LangProvider><Ready data={load.data} /></LangProvider>;
}

function routeDepth(r: Route) {
  if (r.name !== 'q') return depth(r);
  const logic = LOGIC[r.cat];
  const qs = logic ? visibleQuestions(logic, r.answers) : [];
  return depth(r, Math.max(0, qs.findIndex((q) => q.id === r.qid)));
}

function Ready({ data }: { data: Catalog }) {
  const [route, setRoute] = useState<Route>(() => parse(location.hash));
  const routeRef = useRef(route);
  useEffect(() => {
    let cur = location.hash;
    const on = () => {
      if (location.hash === cur) return;
      cur = location.hash;
      const next = parse(location.hash);
      const prev = routeRef.current;
      routeRef.current = next;
      const apply = () => { setRoute(next); window.scrollTo(0, 0); };
      // 画面遷移（View Transitions）：深い方へは右から、浅い方へは左から。対応しない・動きを減らす設定では即時
      const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
      if (doc.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        document.documentElement.dataset.nav = routeDepth(next) >= routeDepth(prev) ? 'forward' : 'back';
        doc.startViewTransition(() => flushSync(apply));
      } else apply();
    };
    window.addEventListener('hashchange', on);
    window.addEventListener('popstate', on);
    return () => { window.removeEventListener('hashchange', on); window.removeEventListener('popstate', on); };
  }, []);

  const cat = useMemo(() => ('cat' in route ? data.cats.find((c) => c.id === route.cat) : undefined), [route, data]);
  if (route.name === 'list') return <ProductList key={href(route)} data={data} initial={route.list} />;
  if (route.name === 'item') return <Item data={data} id={route.id} list={route.list} />;
  if (route.name === 'lc') return <ListCompare key={href(route)} data={data} list={route.list} />;
  if (route.name === 'home' || !cat || !LOGIC[cat.id]) return <Home data={data} />;
  const logic = LOGIC[cat.id];
  if (route.name === 'q') return <Wizard key={`${cat.id}/${route.qid}`} cat={cat} logic={logic} qid={route.qid} answers={route.answers} />;
  if (route.name === 'r') return <Results cat={cat} logic={logic} answers={route.answers} data={data} />;
  return <Compare cat={cat} answers={route.answers} ids={route.ids} data={data} />;
}

/** 商品一覧から開いた1商品の詳細（比較画面の1件表示を流用） */
function Item({ data, id, list }: { data: Catalog; id: string; list: ListState }) {
  const { pack: { t, tx } } = useI18n();
  const p = data.products.find((x) => x.id === id);
  const cat = p && data.cats.find((c) => c.id === p.cat);
  const back = () => (history.length > 1 ? history.back() : go({ name: 'list', list }));
  if (!p || !cat) {
    return (
      <>
        <TopBar title={t.detailTitle} onBack={back} onHome={() => go({ name: 'home' })} lang backLabel={t.back} homeLabel={t.toHome} />
        <main className="page"><p>{t.itemMissing}</p><Button onClick={() => go({ name: 'list', list })}>{t.backToList}</Button></main>
      </>
    );
  }
  const logic = LOGIC[cat.id];
  const first = logic ? visibleQuestions(logic, {})[0] : undefined;
  // 詳細を見てから「ほかと比べたい」時：この商品を選んだ状態で、同じカテゴリの一覧へ
  const sameCat = pickCat(data, list.pick) === p.cat;
  const inPick = list.pick.includes(p.id);
  const full = sameCat && !inPick && list.pick.length >= PICK_MAX;
  const nextPick = !sameCat ? [p.id] : inPick || full ? list.pick : [...list.pick, p.id];
  return (
    <Compare cat={cat} answers={{}} ids={[p.id]} data={data} title={t.detailTitle} onBack={back}
      after={
        <div className="stack-actions">
          <Button block icon={<Columns3 />} onClick={() => go({ name: 'list', list: { ...list, cat: p.cat, pick: nextPick } })}>
            {full ? t.repick(PICK_MAX) : t.compareWithOthers(tx(cat.name))}
          </Button>
          {first && (
            <Button variant="secondary" block onClick={() => go({ name: 'q', cat: cat.id, qid: first.id, answers: {} })}>
              {t.askMore(tx(cat.name))}
            </Button>
          )}
        </div>
      } />
  );
}

/** 商品一覧で選んだ2〜4個の比較（比較表はおすすめ結果からの比較と同じ） */
function ListCompare({ data, list }: { data: Catalog; list: ListState }) {
  const { pack: { t, tx } } = useI18n();
  const pick = cleanPick(data, list.pick);
  const toList = () => go({ name: 'list', list: { ...list, pick } });
  const back = () => (history.length > 1 ? history.back() : toList());
  const p = data.products.find((x) => x.id === pick[0]);
  const cat = p && data.cats.find((c) => c.id === p.cat);
  if (!cat) {
    return (
      <>
        <TopBar title={t.compareTitle} onBack={back} onHome={() => go({ name: 'home' })} lang backLabel={t.back} homeLabel={t.toHome} />
        <main className="page"><p>{t.pickMissing}</p><Button onClick={toList}>{t.backToListPick}</Button></main>
      </>
    );
  }
  return (
    <Compare cat={cat} answers={{}} ids={pick} data={data} title={pick.length === 1 ? t.detailTitle : t.pickCompareTitle(tx(cat.name), pick.length)} onBack={back}
      after={<Button variant="secondary" block icon={<ListChecks />} onClick={back}>{t.backToListRepick}</Button>} />
  );
}
