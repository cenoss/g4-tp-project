import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, Eye, EyeOff, Info, LockKeyhole, RadioTower } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { useRoute } from '../lib/route.js';
import { checkCode, gateSupported } from '../lib/gate.js';
import { reviewQueue } from '../lib/queue.js';
import { Button } from '../components/ui.jsx';
import { REVIEW_GATE } from './gateConfig.js';
import { codeRotated, lastAnalyst, returnHash, unlock } from './gateStore.js';
import { REVIEWERS } from '../lib/reviewers.js';
import { itemTitle } from './labels.jsx';
import { SiteFooter } from '../components/SiteFooter.jsx';

const WRONG_DELAY_MS = 600; // UX pacing on a wrong code only; it is not a protection

/** The room's door: the analyst's name and the access code. Honest copy; it claims nothing about protection. */
export default function GateScreen({ display, onUnlocked }) {
  const i18n = useI18n();
  const { t } = i18n;
  const { allData } = useDash();
  const route = useRoute();
  const supported = useMemo(() => gateSupported(window), []);
  const rotated = useMemo(() => codeRotated(), []);
  const [name, setName] = useState(lastAnalyst);
  const [code, setCode] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null); // 'pick' | 'empty' | 'wrong' | 'unsupported'
  const input = useRef(null);
  const itemId = route.query.get('item');
  const after = useMemo(() => {
    if (!itemId) return null;
    const item = reviewQueue(allData ?? {}).find((i) => i.id === itemId);
    return item ? itemTitle(item, i18n) : itemId;
  }, [itemId, allData, i18n]);

  const nameRef = useRef(null);
  useEffect(() => { (name ? input : nameRef).current?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    if (!name) { setError('pick'); nameRef.current?.focus(); return; }
    const started = Date.now();
    setBusy(true);
    const result = await checkCode(code, REVIEW_GATE);
    if (result === 'ok') {
      setBusy(false);
      onUnlocked?.(unlock(REVIEW_GATE, name));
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
              <fieldset className="flex flex-col gap-1.5" aria-describedby="rm-gate-who-help">
                <legend className="field-label mb-1.5">{t('gateWho')}</legend>
                <div className="rm-radios">
                  {REVIEWERS.map((n, i) => (
                    <label key={n}><input type="radio" name="rm-gate-who" value={n} ref={i === 0 ? nameRef : undefined} checked={name === n}
                      onChange={() => { setName(n); if (error === 'pick') setError(null); }} />{n}</label>
                  ))}
                </div>
                <p id="rm-gate-who-help" className="text-label text-muted">{t('gateWhoHelp')}</p>
              </fieldset>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="rm-gate-code" className="field-label">{t('gateLabel')}</label>
                <div className="rm-field-row">
                  <input
                    id="rm-gate-code" ref={input} className="input" type={show ? 'text' : 'password'} value={code} readOnly={busy}
                    onChange={(e) => { setCode(e.target.value); if (error) setError(null); }}
                    autoComplete="off" autoCapitalize="off" spellCheck={false}
                    aria-invalid={error === 'empty' || error === 'wrong' ? true : undefined} aria-describedby={error && error !== 'pick' ? 'rm-gate-err' : undefined}
                  />
                  <Button variant="ghost" size="sm" iconOnly aria-pressed={show} aria-label={t('gateShow')} title={t('gateShow')} onClick={() => setShow(!show)}>
                    {show ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
                  </Button>
                </div>
                {error && error !== 'pick' && (
                  <p id="rm-gate-err" className="rm-err" role="alert"><AlertTriangle size={14} aria-hidden />
                    {t(error === 'empty' ? 'gateEmpty' : error === 'wrong' ? 'gateWrong' : 'gateUnsupported')}
                  </p>
                )}
              </div>
              {error === 'pick' && <p className="rm-err" role="alert"><AlertTriangle size={14} aria-hidden />{t('gatePick')}</p>}
              <Button type="submit" variant="primary" size="lg" className="btn-block" busy={busy}>{busy ? t('gateChecking') : t('gateSubmit')}</Button>
            </>
          )}
        </form>
        <a className="btn btn-link text-meta" href={returnHash()}><ArrowLeft size={14} aria-hidden />{t('gateBackMain')}</a>
      </main>
      <SiteFooter room />
    </div>
  );
}
