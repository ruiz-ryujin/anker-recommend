import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Catalog } from './logic/types.ts';
import { LOGIC } from './logic/categories.ts';
import { visibleQuestions } from './logic/engine.ts';
import { loadCatalog, type LoadState } from './lib/data.ts';
import { depth, parse, type Route } from './lib/route.ts';
import { finishBoot } from './lib/boot.ts';
import { Home } from './screens/Home.tsx';
import { Wizard } from './screens/Wizard.tsx';
import { Results } from './screens/Results.tsx';
import { Compare } from './screens/Compare.tsx';
import { ErrorScreen, Loading } from './screens/Status.tsx';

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
  return <Ready data={load.data} />;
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

  const cat = useMemo(() => (route.name === 'home' ? undefined : data.cats.find((c) => c.id === route.cat)), [route, data]);
  if (route.name === 'home' || !cat || !LOGIC[cat.id]) return <Home data={data} />;
  const logic = LOGIC[cat.id];
  if (route.name === 'q') return <Wizard key={`${cat.id}/${route.qid}`} cat={cat} logic={logic} qid={route.qid} answers={route.answers} />;
  if (route.name === 'r') return <Results cat={cat} logic={logic} answers={route.answers} data={data} />;
  return <Compare cat={cat} answers={route.answers} ids={route.ids} data={data} />;
}
