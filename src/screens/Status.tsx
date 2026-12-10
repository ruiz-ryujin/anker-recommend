import { RotateCcw, WifiOff } from 'lucide-react';
import { Button } from '../components/Button.tsx';
import s from './Status.module.css';

/** 読込中（起動表示が出ている間は見えない。遅い時だけ） */
export function Loading() {
  return <main className={s.wrap} aria-busy="true"><p className={s.text}>商品データを読み込んでいます</p></main>;
}

/** 読込失敗：何が起きたか＋直し方 */
export function ErrorScreen({ detail, onRetry }: { detail: string; onRetry: () => void }) {
  return (
    <main className={s.wrap}>
      <WifiOff aria-hidden="true" className={s.icon} />
      <h1 className={s.title}>商品データを読み込めませんでした</h1>
      <p className={s.text}>{detail}</p>
      <Button icon={<RotateCcw />} onClick={onRetry}>もう一度読み込む</Button>
    </main>
  );
}
