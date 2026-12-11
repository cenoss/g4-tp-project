import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { cx } from '../lib/cx.js';
import { Button } from './primitives.jsx';

// One toast region (bottom-left), one toast at a time. The region is a permanent polite live region in the shell, so
// it exists before content is injected; focus is never moved to the toast. The timer pauses while the pointer is over
// the toast or focus is inside it. Undo restores the exact previous state, and Alt+Z does the same while it is visible.
const ToastContext = createContext({ show: () => {} });
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const { t } = useI18n();
  const [toast, setToast] = useState(null); // { id, message, undo, ms }
  const [leaving, setLeaving] = useState(false);
  const [paused, setPaused] = useState(false);
  const remaining = useRef(0);
  const started = useRef(0);
  const counter = useRef(0);

  const dismiss = useCallback(() => {
    setLeaving(true);
    setTimeout(() => { setToast(null); setLeaving(false); setPaused(false); }, 180);
  }, []);
  const show = useCallback((message, { undo, ms = 8000 } = {}) => {
    counter.current += 1;
    remaining.current = ms;
    setLeaving(false);
    setPaused(false);
    setToast({ id: counter.current, message, undo, ms });
  }, []);
  const runUndo = useCallback(() => {
    if (!toast?.undo) return;
    toast.undo();
    show(t('restored'), { ms: 4000 });
  }, [toast, show, t]);

  // Auto-dismiss, paused while hovered or focused.
  useEffect(() => {
    if (!toast || leaving) return undefined;
    if (paused) { remaining.current = Math.max(1000, remaining.current - (Date.now() - started.current)); return undefined; }
    started.current = Date.now();
    const id = setTimeout(dismiss, remaining.current);
    return () => clearTimeout(id);
  }, [toast, paused, leaving, dismiss]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyZ' && toast?.undo) { e.preventDefault(); runUndo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toast, runUndo]);

  const value = useMemo(() => ({ show }), [show]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-region no-print" role="status" aria-live="polite" aria-atomic="true">
        {toast && (
          <div
            key={toast.id} className={cx('toast surface-ink', leaving && 'leaving')}
            onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
          >
            <span className="flex-1">{toast.message}</span>
            {toast.undo && (
              <>
                <Button variant="link" size="sm" onClick={runUndo}>{t('undo')}</Button>
                <span className="kbd" aria-hidden>Alt+Z</span>
              </>
            )}
            <Button variant="ghost" size="sm" iconOnly onClick={dismiss} aria-label={t('closeDrawer')}><X size={14} aria-hidden /></Button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

/** Copies text and says so in the toast; says so too when the browser refuses. */
export function useCopy() {
  const { show } = useToast();
  const { t } = useI18n();
  return useCallback((text, okKey = 'linkCopied') => {
    const done = () => show(t(okKey), { ms: 4000 });
    const fail = () => show(t('copyFailed'), { ms: 6000 });
    if (!navigator.clipboard?.writeText) { fail(); return; }
    navigator.clipboard.writeText(text).then(done, fail);
  }, [show, t]);
}
