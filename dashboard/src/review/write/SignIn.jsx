import { useEffect, useState } from 'react';
import { AlertTriangle, Eye, EyeOff, LogIn } from 'lucide-react';
import { useI18n } from '../../lib/i18n.jsx';
import { errorKey } from '../../lib/reviewErrors.js';
import { Button } from '../../components/ui.jsx';
import { useReview } from '../context.js';
import Dialog from './Dialog.jsx';

/** Open the sign-in dialog from anywhere in the room (the dock's "Sign in" link). */
export const OPEN_SIGN_IN = 'rm:open-sign-in';
export const openSignIn = () => window.dispatchEvent(new Event(OPEN_SIGN_IN));

/** The console band's reviewer segment and the sign-in / switch-reviewer dialog. The PIN is checked on submit. */
export default function SignIn() {
  const { t } = useI18n();
  const r = useReview();
  const [open, setOpen] = useState(false);
  const signedIn = r.session === 'signed_in';
  const switching = signedIn;
  const [name, setName] = useState(r.storedReviewer || '');
  const [pin, setPin] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const reviewers = r.server?.reviewers ?? [];

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_SIGN_IN, onOpen);
    return () => window.removeEventListener(OPEN_SIGN_IN, onOpen);
  }, []);
  useEffect(() => { if (open) { setName(r.storedReviewer || ''); setPin(''); setError(null); setShow(false); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (r.session === 'pin_rejected') setError('pin_wrong'); }, [r.session]);

  const submit = async (e) => {
    e.preventDefault();
    if (!name) { setError('pick'); return; }
    if (!pin) { setError('pin_empty'); return; }
    setBusy(true); setError(null);
    try {
      await r.signIn(name, pin);
      setOpen(false);
    } catch (err) {
      setError(err.code ?? 'server_error');
    } finally { setBusy(false); }
  };

  const errText = error === 'pick' ? t('pickReviewer') : error === 'pin_empty' ? t('pinEmpty') : error === 'pin_wrong' ? t('pinRejected') : error ? t(errorKey(error)) : '';

  return (
    <>
      {signedIn ? (
        <button type="button" className="rm-chip-c" onClick={() => setOpen(true)} aria-label={`${t('connSignedInAs', { who: r.reviewer })}. ${t('switchReviewer')}`}>
          <span className="rm-initial" aria-hidden>{r.reviewer[0]}</span>
          <span className="rm-full">{t('connSignedInAs', { who: r.reviewer })}</span><span className="rm-short">{r.reviewer}</span>
        </button>
      ) : (
        <button type="button" className="rm-cbtn" onClick={() => setOpen(true)}>
          <LogIn size={14} aria-hidden />{r.session === 'pin_rejected' ? t('pinReenter') : r.session === 'checking' ? t('pinChecking') : t('signInToReview')}
        </button>
      )}
      <Dialog open={open} onClose={() => !busy && setOpen(false)} title={t(switching ? 'switchReviewer' : 'signInToReview')} titleId="rm-signin-title"
        initialFocus={name ? `input[value="${CSS.escape(name)}"]` : 'input[type=radio]'}>
        <form className="flex flex-col gap-3.5" onSubmit={submit} aria-busy={busy || undefined} noValidate>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="field-label mb-1.5">{t('whoIsReviewing')}</legend>
            <div className="rm-radios">
              {reviewers.map((n) => (
                <label key={n}><input type="radio" name="rm-reviewer" value={n} checked={name === n} onChange={() => { setName(n); if (error === 'pick') setError(null); }} />{n}</label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="rm-pin" className="field-label">{t('teamPin')}</label>
            <div className="rm-field-row">
              <input id="rm-pin" className="input flex-1" type={show ? 'text' : 'password'} autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)}
                aria-invalid={error === 'pin_wrong' || error === 'pin_empty' ? true : undefined} aria-describedby={error ? 'rm-signin-err' : 'rm-signin-help'} />
              <Button variant="ghost" size="sm" iconOnly aria-pressed={show} aria-label={t('pinShow')} title={t('pinShow')} onClick={() => setShow(!show)}>{show ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}</Button>
            </div>
          </div>
          {error && <p id="rm-signin-err" className="rm-err" role="alert"><AlertTriangle size={14} aria-hidden />{errText}</p>}
          <p id="rm-signin-help" className="text-label text-muted">{t('signInHelp')}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary" busy={busy}>{busy ? t('pinChecking') : t('signIn')}</Button>
            <Button onClick={() => setOpen(false)} disabled={busy}>{t('cancel')}</Button>
            {switching && <Button variant="link" className="ms-auto" onClick={() => { r.signOut(); setOpen(false); }}>{t('signOut')}</Button>}
          </div>
        </form>
      </Dialog>
    </>
  );
}
