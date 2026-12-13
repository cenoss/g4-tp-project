import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../../lib/i18n.jsx';

/**
 * A small modal on the shared dialog.palette base (native <dialog>: focus trap, Esc, inert page). `initialFocus` is a
 * selector inside the dialog; focus returns to the opener on close.
 */
export default function Dialog({ open, onClose, title, titleId, initialFocus, width = 420, children }) {
  const { t } = useI18n();
  const ref = useRef(null);
  const opener = useRef(null);
  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      opener.current = document.activeElement;
      dlg.showModal();
      requestAnimationFrame(() => (dlg.querySelector(initialFocus ?? 'input, button') ?? dlg).focus());
    }
    if (!open && dlg.open) {
      dlg.close();
      const back = opener.current;
      if (back?.isConnected) requestAnimationFrame(() => back.focus());
    }
  }, [open, initialFocus]);
  return (
    <dialog
      ref={ref} className="palette no-print" style={{ width: `min(${width}px, calc(100vw - 24px))`, maxHeight: '80vh', overflowY: 'auto' }}
      aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}
    >
      {open && (
        <div className="rm-dialog">
          <div className="flex items-start gap-2">
            <h2 id={titleId} className="flex-1 text-h3 font-semibold">{title}</h2>
            <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={onClose} aria-label={t('close')}><X size={16} aria-hidden /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
