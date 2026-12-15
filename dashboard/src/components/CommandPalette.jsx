import { useEffect, useMemo, useRef, useState } from 'react';
import { Command, useCommandState } from 'cmdk';
import { Anchor, BarChart3, CalendarRange, ClipboardList, Film, History, Network, NotebookText, RadioTower, Search, User, Users } from 'lucide-react';
import { bothLangs, useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { buildHash, navigate } from '../lib/route.js';
import { ACTORS } from '../lib/model.js';
import { usePanels } from '../panels/context.js';
import { hasLogo, PlatformLogo } from './PlatformLogo.jsx';
import { ROOM_ENABLED } from '../review/gateConfig.js';
import { useUnlocked } from '../review/gateStore.js';

const RECENT_KEY = 'psd.recent';
const readRecent = () => { try { return JSON.parse(localStorage.getItem(RECENT_KEY)) ?? []; } catch { return []; } };
const pushRecent = (item) => {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify([item, ...readRecent().filter((r) => r.k !== item.k)].slice(0, 5))); } catch { /* storage unavailable */ }
};

/** Announces how many results the query has (the list is a combobox listbox; the count is not otherwise spoken). */
function Count() {
  const { t } = useI18n();
  const n = useCommandState((s) => s.filtered.count);
  return <div className="sr-only" role="status" aria-live="polite">{n === 1 ? t('searchResults1') : t('searchResultsN', { n })}</div>;
}

/**
 * Search (Cmd/Ctrl K or /): actors, moves, action cards, weeks and record ids, matched in English and Chinese.
 * Built on cmdk inside a native modal <dialog>. Choosing a result opens it; recent choices are kept in this browser.
 */
export function CommandPalette({ open, setOpen }) {
  const { t, pick, actor } = useI18n();
  const { data } = useDash();
  const { open: openPanel } = usePanels();
  const ref = useRef(null);
  const [q, setQ] = useState('');
  const unlocked = useUnlocked(); // the control room is offered only once unlocked in this browser session

  useEffect(() => {
    const dlg = ref.current;
    if (open && !dlg.open) { setQ(''); dlg.showModal(); requestAnimationFrame(() => dlg.querySelector('input')?.focus()); }
    if (!open && dlg.open) dlg.close();
  }, [open]);

  const items = useMemo(() => {
    const pages = [
      { k: 'page:harbor', icon: Anchor, key: 'navHarbor', run: () => navigate(buildHash('harbor')) },
      { k: 'page:watch', icon: CalendarRange, key: 'navWatch', run: () => navigate(buildHash('watch')) },
      { k: 'page:analytics', icon: BarChart3, key: 'navAnalytics', run: () => navigate(buildHash('analytics')) },
      { k: 'page:video', icon: Film, key: 'navVideo', run: () => navigate(buildHash('video')) },
      { k: 'page:team', icon: Users, key: 'navTeam', run: () => navigate(buildHash('team')) },
      { k: 'page:architecture', icon: Network, key: 'navArchitecture', run: () => navigate(buildHash('architecture')) },
      { k: 'page:appendices', icon: NotebookText, key: 'navAppendices', run: () => navigate(buildHash('appendices')) },
      ...(ROOM_ENABLED && unlocked ? [{ k: 'page:review', icon: RadioTower, key: 'openRoom', run: () => navigate(buildHash('review')) }] : []),
    ].map((p) => ({ ...p, text: t(p.key), kw: bothLangs(p.key) }));
    const actors = ACTORS.map((a) => ({ k: `actor:${a}`, icon: User, logo: hasLogo(a) ? a : null, text: actor(a), kw: [a, actor(a), ...bothLangs(`a_${a}`)], run: () => openPanel('actor', a) }));
    const moves = (data.events ?? []).filter((e) => e.checked_by).sort((a, b) => b.event_date.localeCompare(a.event_date)).map((e) => ({
      k: `move:${e.event_id}`, icon: History, text: `${e.event_date} ${actor(e.actor)}: ${pick(e, 'summary')}`,
      kw: [e.event_id, e.event_date, e.actor, e.summary_en, e.summary_zh].filter(Boolean), run: () => openPanel('move', e.event_id),
    }));
    const cards = (data.recommendations ?? []).map((r) => ({
      k: `card:${r.rec_id}`, icon: ClipboardList, text: `${r.rec_id} ${pick(r, 'action')}`, kw: [r.rec_id, r.action_en, r.action_zh].filter(Boolean), run: () => openPanel('card', r.rec_id),
    }));
    const weeks = (data.watch_briefs ?? []).map((b) => ({ k: `week:${b.week}`, icon: CalendarRange, text: `${t('navWatch')} ${b.week}`, kw: [b.week, 'port 港口'], run: () => navigate(buildHash('watch', b.week)) }));
    return { pages, actors, moves, cards, weeks };
  }, [data, actor, pick, t, openPanel, unlocked]); // eslint-disable-line react-hooks/exhaustive-deps

  const all = useMemo(() => Object.values(items).flat(), [items]);
  const choose = (it) => { pushRecent({ k: it.k }); setOpen(false); setTimeout(it.run, 0); };
  const recents = readRecent().map((r) => all.find((i) => i.k === r.k)).filter(Boolean);

  const row = (it) => (
    <Command.Item key={it.k} value={it.k} keywords={it.kw} onSelect={() => choose(it)}>
      {it.logo ? <PlatformLogo name={it.logo} size={16} /> : <it.icon size={16} aria-hidden />}
      <span className="min-w-0 flex-1 truncate">{it.text}</span>
    </Command.Item>
  );
  const searching = q.trim().length > 0;

  return (
    <dialog ref={ref} className="palette no-print" aria-label={t('search')} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === ref.current) setOpen(false); }}>
      <Command label={t('search')} loop>
        <div className="palette-input">
          <Search size={16} aria-hidden />
          <Command.Input value={q} onValueChange={setQ} placeholder={t('searchPlaceholder')} aria-label={t('search')} />
        </div>
        <Count />
        <Command.List label={t('searchResultsLabel')}>
          <Command.Empty>{t('searchNoMatch', { q })}</Command.Empty>
          {!searching && recents.length > 0 && <Command.Group heading={t('recent')}>{recents.map((it) => <RecentRow key={it.k} it={it} choose={choose} />)}</Command.Group>}
          {!searching && <Command.Group heading={t('navGroupWatch')}>{items.pages.map(row)}</Command.Group>}
          {searching && (
            <>
              <Command.Group heading={t('navGroupWatch')}>{items.pages.map(row)}</Command.Group>
              <Command.Group heading={t('panelKindActor')}>{items.actors.map(row)}</Command.Group>
              <Command.Group heading={t('panelKindMove')}>{items.moves.map(row)}</Command.Group>
              <Command.Group heading={t('panelKindCard')}>{items.cards.map(row)}</Command.Group>
              <Command.Group heading={t('navWatch')}>{items.weeks.map(row)}</Command.Group>
            </>
          )}
        </Command.List>
      </Command>
    </dialog>
  );
}

function RecentRow({ it, choose }) {
  return (
    <Command.Item value={`recent-${it.k}`} keywords={it.kw} onSelect={() => choose(it)}>
      {it.logo ? <PlatformLogo name={it.logo} size={16} /> : <it.icon size={16} aria-hidden />}
      <span className="min-w-0 flex-1 truncate">{it.text}</span>
    </Command.Item>
  );
}
