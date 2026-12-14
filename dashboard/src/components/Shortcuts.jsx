import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { ROOM_TABS } from '../lib/roomNav.js';
import { buildHash, navigate } from '../lib/route.js';
import { Button, ToggleButton } from './ui.jsx';

const KEY = 'psd.singlekey';
export const isTyping = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.closest?.('[cmdk-root]'));

/** Whether single-key shortcuts are on: off by default, kept in this browser (WCAG 2.1.4: they can be turned off). */
export function useSingleKey() {
  const [on, setOn] = useState(() => { try { return localStorage.getItem(KEY) === 'on'; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage unavailable */ } }, [on]);
  return [on, setOn];
}

/**
 * Global keys: Cmd/Ctrl K and / open search, ? opens this sheet, and (when switched on) h p w v d. Never while typing,
 * composing or in a dialog. In the control room (inRoom) the page letters pause, / focuses the queue filter, and the
 * opt-in single keys 1-8 switch the room's tabs (roomNav ROOM_TABS).
 */
export function useGlobalKeys({ openSearch, openSheet, singleKey, toggleDetail, inRoom = false }) {
  const ref = useRef({});
  ref.current = { openSearch, openSheet, singleKey, toggleDetail, inRoom };
  useEffect(() => {
    const onKey = (e) => {
      if (e.isComposing || e.keyCode === 229 || e.defaultPrevented) return;
      const c = ref.current;
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); c.openSearch(); return; }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTyping(e.target) || document.querySelector('dialog[open]')) return;
      if (e.key === '/' && c.inRoom) { const f = document.getElementById('rm-filter'); if (f) { e.preventDefault(); f.focus(); } return; }
      if (e.key === '/') { e.preventDefault(); c.openSearch(); return; }
      if (e.key === '?') { e.preventDefault(); c.openSheet(); return; }
      if (!c.singleKey || e.shiftKey) return;
      if (c.inRoom) {
        const n = Number(e.key);
        if (n >= 1 && n <= ROOM_TABS.length && !e.target.closest?.('[role=listbox],[role=grid]')) navigate(buildHash('review', ROOM_TABS[n - 1].id));
        return;
      }
      const go = { h: 'harbor', p: 'watch', w: 'analytics', v: 'video' }[e.key];
      if (go) { navigate(buildHash(go)); return; }
      if (e.key === 'd') c.toggleDetail();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export function ShortcutSheet({ open, setOpen, singleKey, setSingleKey, extraSections = [] }) {
  const { t } = useI18n();
  const ref = useRef(null);
  useEffect(() => {
    const dlg = ref.current;
    if (open && !dlg.open) dlg.showModal();
    if (!open && dlg.open) dlg.close();
  }, [open]);
  const rows = [
    [['⌘/Ctrl', 'K'], t('search')], [['/'], t('search')], [['?'], t('shortcuts')], [['i'], t('previewLabel')], [['Alt', 'Z'], t('undo')], [['Esc'], t('closeDrawer')],
  ];
  const single = [[['h'], t('navHarbor')], [['p'], t('navWatch')], [['w'], t('navAnalytics')], [['v'], t('navVideo')], [['d'], `${t('modeSummary')} / ${t('modeDetail')}`]];
  const list = (rs) => (
    <dl className="facts [grid-template-columns:minmax(0,1fr)_auto]">
      {rs.map(([keys, label]) => (
        <span key={label + keys.join('')} className="contents"><dt className="!text-ink">{label}</dt><dd className="flex gap-1">{keys.map((k) => <kbd key={k} className="kbd">{k}</kbd>)}</dd></span>
      ))}
    </dl>
  );
  return (
    <dialog ref={ref} className="palette no-print" style={extraSections.length ? { overflowY: 'auto' } : undefined} aria-labelledby="shortcuts-title" onClose={() => setOpen(false)} onClick={(e) => { if (e.target === ref.current) setOpen(false); }}>
      <div className="p-5 flex flex-col gap-4">
        <div className="flex items-center gap-2"><h2 id="shortcuts-title" className="text-section flex-1">{t('shortcuts')}</h2><Button variant="ghost" iconOnly onClick={() => setOpen(false)} aria-label={t('closeDrawer')}><X size={16} aria-hidden /></Button></div>
        {list(rows)}
        {extraSections.map((sec) => (
          <div key={sec.title} className="flex flex-col gap-2 border-t border-rule pt-4">
            <h3 className="subhead !m-0">{sec.title}</h3>
            {list(sec.rows)}
          </div>
        ))}
        <div className="flex items-center gap-3 border-t border-rule pt-4">
          <h3 className="subhead flex-1 !m-0">{t('singleKeyShortcuts')}</h3>
          <ToggleButton pressed={singleKey} onClick={() => setSingleKey(!singleKey)}>{singleKey ? t('switchOn') : t('switchOff')}</ToggleButton>
        </div>
        {list(single)}
      </div>
    </dialog>
  );
}
