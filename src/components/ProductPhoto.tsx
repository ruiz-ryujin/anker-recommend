import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { usePack } from '../i18n/LangContext.tsx';
import s from './ProductPhoto.module.css';

/**
 * 商品写真。白背景の写真を面の色に溶かす（mix-blend-mode: multiply、r2-02 §5）。
 * ダークでは明るい「写真台」に載せる。不透明度で薄めない（W2）。
 */
export function ProductPhoto({ src, alt, size = 'md', priority }: { src?: string; alt: string; size?: 'sm' | 'md' | 'lg' | 'fill'; priority?: boolean }) {
  const { pack: { t } } = usePack();
  const [state, setState] = useState<'loading' | 'ok' | 'error'>(src ? 'loading' : 'error');
  return (
    <span className={[s.plate, s[size]].join(' ')} data-state={state}>
      {src && state !== 'error' && (
        <img
          ref={(el) => { if (el && el.complete && el.naturalWidth > 0 && state === 'loading') setState('ok'); }}
          src={`${import.meta.env.BASE_URL}${src}`}
          alt={alt}
          width={640}
          height={640}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={() => setState('ok')}
          onError={() => setState('error')}
        />
      )}
      {state === 'error' && (
        <span className={s.missing}>
          <ImageOff aria-hidden="true" />
          <span>{t.noPhoto}</span>
        </span>
      )}
    </span>
  );
}
