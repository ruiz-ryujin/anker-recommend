import type { ReactNode } from 'react';
import { ChevronLeft, House } from 'lucide-react';
import s from './TopBar.module.css';

/** 上端の帯（固定）。左＝戻る、中央＝今いる所、右＝はじめに戻る。進み具合はバーで下端に */
export function TopBar({ title, onBack, onHome, progress, right }: {
  title: ReactNode; onBack?: () => void; onHome?: () => void; progress?: { at: number; of: number }; right?: ReactNode;
}) {
  return (
    <header className={s.bar}>
      <div className={s.inner}>
        {onBack ? (
          <button type="button" className={s.icon} onClick={onBack} aria-label="戻る"><ChevronLeft aria-hidden="true" /></button>
        ) : <span className={s.spacer} />}
        <div className={s.title}>{title}</div>
        {right ?? (onHome ? (
          <button type="button" className={s.icon} onClick={onHome} aria-label="カテゴリ選択に戻る"><House aria-hidden="true" /></button>
        ) : <span className={s.spacer} />)}
      </div>
      {progress && (
        <div className={s.track} role="progressbar" aria-label="質問の進み具合" aria-valuemin={0} aria-valuemax={progress.of} aria-valuenow={progress.at}>
          <span className={s.fill} style={{ transform: `scaleX(${progress.at / progress.of})` }} />
        </div>
      )}
    </header>
  );
}
