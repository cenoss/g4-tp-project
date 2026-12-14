import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';

/**
 * The AI Use Disclosure. On the main site it floats bottom right; in the control room (`inline`) it sits at the end of
 * the room's footer row, so it never covers the decision dock. Collapsed it is a small chip; opened it says how the site
 * was made. Esc or a click outside closes it.
 */
export function AiDisclosure({ inline = false }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const pill = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); pill.current?.focus(); } };
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown); };
  }, [open]);

  return (
    <aside ref={ref} className={inline ? 'ai-note ai-note-inline no-print' : 'ai-note no-print'} data-open={open || undefined} aria-label={t('aiNoteLabel')}>
      {open && (
        <div className="ai-note-panel" id="ai-note-body">
          <p>{t('aiNoteBody')}</p>
          <button type="button" className="ai-note-close" onClick={() => { setOpen(false); pill.current?.focus(); }} aria-label={t('aiNoteClose')} title={t('aiNoteClose')}>
            <X size={14} aria-hidden />
          </button>
        </div>
      )}
      <button ref={pill} type="button" className="ai-note-pill" aria-expanded={open} aria-controls="ai-note-body" onClick={() => setOpen(!open)}>
        <span className="ai-note-dot" aria-hidden />{t('aiNoteShort')}
      </button>
    </aside>
  );
}
