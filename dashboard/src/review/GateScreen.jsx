import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, Eye, EyeOff, Info, LockKeyhole, RadioTower } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { useRoute } from '../lib/route.js';
import { checkCode, gateSupported } from '../lib/gate.js';
import { reviewQueue } from '../lib/queue.js';
import { Button } from '../components/ui.jsx';
import { REVIEW_GATE } from './gateConfig.js';
import { codeRotated, returnHash, unlock } from './gateStore.js';
import { itemTitle } from './labels.jsx';

const WRONG_DELAY_MS = 600; // UX pacing on a wrong code only; it is not a protection

/** The room's door: one access-code field. Honest copy; it claims nothing about protection. */
export default function GateScreen({ display, onUnlocked }) {
  const i18n = useI18n();
  const { t } = i18n;
  const { allData } = useDash();
  const route = useRoute();
  const supported = useMemo(() => gateSupported(window), []);
  const rotated = useMemo(() => codeRotated(), []);
  const [code, setCode] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null); // 'empty' | 'wrong' | 'unsupported'
  const input = useRef(null);
  const itemId = route.query.get('item');
  const after = useMemo(() => {
    if (!itemId) return null;
    const item = reviewQueue(allData ?? {}).find((i) => i.id === itemId);
    return item ? itemTitle(item, i18n) : itemId;
  }, [itemId, allData, i18n]);

  useEffect(() => { input.current?.focus(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    const started = Date.now();
    setBusy(true);
    const result = await checkCode(code, REVIEW_GATE);
    if (result === 'ok') {
      setBusy(false);
      onUnlocked?.(unlock(REVIEW_GATE));
      return;
    }
    if (result === 'wrong') await new Promise((r) => setTimeout(r, Math.max(0, WRONG_DELAY_MS - (Date.now() - started))));
    setBusy(false);
    setError(result === 'empty' ? 'empty' : result === 'wrong' ? 'wrong' : 'unsupported');
    requestAnimationFrame(() => { input.current?.focus(); if (result === 'wrong') input.current?.select(); });
  };

  return (
    <div className="rm-gate-page">
      <header className="rm-console" aria-label={t('roomStatusLabel')}>
        <div className="rm-seg"><span className="rm-mark" aria-hidden><RadioTower size={16} /></span><span className="rm-roomname">{t('roomTitle')}</span></div>
        <div className="rm-seg rm-seg-end">
          {display}
          <a className="rm-cbtn rm-ghost" href={returnHash()}><ArrowLeft size={14} aria-hidden /><span className="rm-label-lg">{t('roomBack')}</span></a>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="rm-gate-wrap">
        <form className="rm-gate" onSubmit={submit} noValidate>
          <h1><LockKeyhole size={20} className="text-ink-2" aria-hidden />{t('gateTitle')}</h1>
          <p className="text-meta text-ink-2">{t('gateLead')}</p>
          {after && <p className="text-label text-muted">{t('gateAfter', { item: after })}</p>}
          {!supported ? (
            <p className="alert" role="alert"><AlertTriangle size={16} aria-hidden /><span>{t('gateUnsupported')}</span></p>
          ) : (
            <>
              {rotated && <p className="flex items-start gap-2 text-meta text-ink-2"><Info size={16} className="mt-0.5 flex-none" aria-hidden />{t('gateRotated')}</p>}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="rm-gate-code" className="field-label">{t('gateLabel')}</label>
                <div className="rm-field-row">
                  <input
                    id="rm-gate-code" ref={input} className="input" type={show ? 'text' : 'password'} value={code} readOnly={busy}
                    onChange={(e) => { setCode(e.target.value); if (error) setError(null); }}
                    autoComplete="off" autoCapitalize="off" spellCheck={false}
                    aria-invalid={error === 'empty' || error === 'wrong' ? true : undefined} aria-describedby={error ? 'rm-gate-err' : undefined}
                  />
                  <Button variant="ghost" size="sm" iconOnly aria-pressed={show} aria-label={t('gateShow')} title={t('gateShow')} onClick={() => setShow(!show)}>
                    {show ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
                  </Button>
                </div>
                {error && (
                  <p id="rm-gate-err" className="rm-err" role="alert"><AlertTriangle size={14} aria-hidden />
                    {t(error === 'empty' ? 'gateEmpty' : error === 'wrong' ? 'gateWrong' : 'gateUnsupported')}
                  </p>
                )}
              </div>
              <Button type="submit" variant="primary" size="lg" className="btn-block" busy={busy}>{busy ? t('gateChecking') : t('gateSubmit')}</Button>
            </>
          )}
        </form>
        <a className="btn btn-link text-meta" href={returnHash()}><ArrowLeft size={14} aria-hidden />{t('gateBackMain')}</a>
      </main>
    </div>
  );
}
