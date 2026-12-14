import { useEffect, useState } from 'react';
import { AlertTriangle, Eye, EyeOff, LogIn } from 'lucide-react';
import { useI18n } from '../../lib/i18n.jsx';
import { errorKey } from '../../lib/reviewErrors.js';
import { Button } from '../../components/ui.jsx';
import { useReview } from '../context.js';
import Dialog from './Dialog.jsx';
import { useAnalyst } from '../gateStore.js';
import { REVIEW_API } from '../gateConfig.js';

// The review API signs in with each reviewer's own password; the local server with the team PIN.
const k = (key) => (REVIEW_API ? `${key}Api` : key);

/** Open the sign-in dialog from anywhere in the room (the dock's "Sign in" link). */
export const OPEN_SIGN_IN = 'rm:open-sign-in';
export const openSignIn = () => window.dispatchEvent(new Event(OPEN_SIGN_IN));

/** The console band's analyst segment and the PIN dialog. The analyst is the name given at the gate; the PIN is checked on submit. */
export default function SignIn() {
  const { t } = useI18n();
  const r = useReview();
  const [open, setOpen] = useState(false);
  const signedIn = r.session === 'signed_in';
  const name = useAnalyst();
  const [pin, setPin] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_SIGN_IN, onOpen);
    return () => window.removeEventListener(OPEN_SIGN_IN, onOpen);
  }, []);
  useEffect(() => { if (open) { setPin(''); setError(null); setShow(false); } }, [open]);
  useEffect(() => { if (r.session === 'pin_rejected') setError('pin_wrong'); }, [r.session]);

  const submit = async (e) => {
    e.preventDefault();
    if (!pin) { setError('pin_empty'); return; }
    setBusy(true); setError(null);
    try {
      await r.signIn(name, pin);
      setOpen(false);
    } catch (err) {
      setError(err.code ?? 'server_error');
    } finally { setBusy(false); }
  };

  const errText = error === 'pin_empty' ? t(k('pinEmpty')) : error === 'pin_wrong' ? t(k('pinRejected')) : error ? t(errorKey(error)) : '';

  return (
    <>
      {signedIn ? (
        <button type="button" className="rm-chip-c" onClick={() => setOpen(true)} aria-label={`${t('connSignedInAs', { who: r.reviewer })}. ${t('signOut')}`}>
          <span className="rm-initial" aria-hidden>{r.reviewer[0]}</span>
          <span className="rm-full">{t('connSignedInAs', { who: r.reviewer })}</span><span className="rm-short">{r.reviewer}</span>
        </button>
      ) : (
        <>
          <span className="text-label">{t('analystAs', { who: name })}</span>
          <button type="button" className="rm-cbtn" onClick={() => setOpen(true)}>
            <LogIn size={14} aria-hidden />{r.session === 'pin_rejected' ? t(k('pinReenter')) : r.session === 'checking' ? t('pinChecking') : t('signInToReview')}
          </button>
        </>
      )}
      <Dialog open={open} onClose={() => !busy && setOpen(false)} title={signedIn ? t('connSignedInAs', { who: name }) : t('signInToReview')} titleId="rm-signin-title"
        initialFocus="#rm-pin">
        <form className="flex flex-col gap-3.5" onSubmit={submit} aria-busy={busy || undefined} noValidate>
          <p className="text-meta text-ink">{t(k('pinForAnalyst'), { who: name })}</p>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="rm-pin" className="field-label">{t(k('teamPin'))}</label>
            <div className="rm-field-row">
              <input id="rm-pin" className="input flex-1" type={show ? 'text' : 'password'} autoComplete={REVIEW_API ? 'current-password' : 'off'} value={pin} onChange={(e) => setPin(e.target.value)}
                aria-invalid={error === 'pin_wrong' || error === 'pin_empty' ? true : undefined} aria-describedby={error ? 'rm-signin-err' : 'rm-signin-help'} />
              <Button variant="ghost" size="sm" iconOnly aria-pressed={show} aria-label={t(k('pinShow'))} title={t(k('pinShow'))} onClick={() => setShow(!show)}>{show ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}</Button>
            </div>
          </div>
          {error && <p id="rm-signin-err" className="rm-err" role="alert"><AlertTriangle size={14} aria-hidden />{errText}</p>}
          <p id="rm-signin-help" className="text-label text-muted">{t(k('signInHelp'))} {t('pinOnlyHelp')}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary" busy={busy}>{busy ? t('pinChecking') : t('signIn')}</Button>
            <Button onClick={() => setOpen(false)} disabled={busy}>{t('cancel')}</Button>
            {signedIn && <Button variant="link" className="ms-auto" onClick={() => { r.signOut(); setOpen(false); }}>{t('signOut')}</Button>}
          </div>
        </form>
      </Dialog>
    </>
  );
}
