import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';

/**
 * A centred modal dialog (native <dialog>, so focus trap, Esc and the top layer come from the browser). It grows in on
 * open and fades out on close through CSS (styles.css 3.35, `dialog.modal`). `title` labels it; Esc, the close button
 * or a click on the backdrop close it.
 */
export function Modal({ open, onClose, title, children, labelId = 'modal-title', className = '' }) {
  const { t } = useI18n();
  const ref = useRef(null);
  useEffect(() => {
    const dlg = ref.current;
    if (open && !dlg.open) dlg.showModal();
    if (!open && dlg.open) dlg.close();
  }, [open]);
  return (
    <dialog ref={ref} className={`modal ${className}`.trim()} aria-labelledby={labelId} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="modal-body">
        <div className="modal-head">
          <div className="min-w-0 flex-1" id={labelId}>{title}</div>
          <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={onClose} aria-label={t('closeDrawer')} title={t('closeDrawer')}><X size={16} aria-hidden /></button>
        </div>
        {open && children}
      </div>
    </dialog>
  );
}
