import { ChevronRight } from 'lucide-react';
import { cx } from '../lib/cx.js';
import { usePanels } from '../panels/context.js';

/**
 * The text that opens a Move or Card level (UX spec 2.1). A real link, so Cmd/Ctrl-click opens the panel's URL in a new
 * tab; a plain click opens it in the drawer. `list` is the ordered ids the reader came from, for Previous / Next.
 * No hover preview: the link's text already says what it opens. Previews sit on evidence IDs and actor labels (Preview.jsx).
 */
export function ObjectLink({ kind, id, list, className, chevron = true, children }) {
  const { open, hrefFor } = usePanels();
  const onClick = (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    open(kind, id, { list });
  };
  return (
    <a href={hrefFor(kind, id)} className={cx('obj-link', className)} onClick={onClick}>
      {children}
      {chevron && <ChevronRight size={14} className="chev" aria-hidden />}
    </a>
  );
}
