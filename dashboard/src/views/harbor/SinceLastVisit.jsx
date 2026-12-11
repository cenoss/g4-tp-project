import { useState } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../../lib/i18n.jsx';
import { useDash } from '../../lib/dash.js';
import { buildHash } from '../../lib/route.js';
import { sinceCounts } from '../../lib/visits.js';
import { Button } from '../../components/ui.jsx';
import { Actor } from '../../components/PlatformLogo.jsx';
import { useToast } from '../../components/Toast.jsx';

/**
 * "Since your last visit": counts from the loaded data against the previous visit day this browser kept. A count that
 * cannot be computed is left out, never shown as 0. First visit: a one-line hint that new moves will be marked next time.
 */
export function SinceLastVisit({ watch, tracking, briefs }) {
  const { t } = useI18n();
  const { data } = useDash();
  const toast = useToast();
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;

  const dismiss = (
    <Button variant="ghost" size="sm" iconOnly onClick={() => setHidden(true)} aria-label={t('dismissSinceLastVisit')} title={t('dismissSinceLastVisit')}><X size={14} aria-hidden /></Button>
  );
  if (!tracking.hasVisited) {
    return <div className="slv no-print max-w-[760px]"><span className="flex-1">{t('firstVisitHint')}</span>{dismiss}</div>;
  }
  const c = sinceCounts({
    previousDay: tracking.previousDay, moves: data.events ? watch.moves : null,
    verdicts: data.verdicts, outlets: data.outlets, briefs: briefs ?? null, recs: data.recommendations ?? null, seenRecIds: tracking.seenRecIds,
  });
  const parts = [
    c.moves != null && { k: 'moves', text: t('newMovesN', { n: c.moves }), href: buildHash('harbor', null, { new: '1' }), n: c.moves },
    c.ratings != null && { k: 'ratings', text: t('ratingChangesN', { n: c.ratings.length }), n: c.ratings.length, players: [...new Set(c.ratings.map((r) => r.player))] },
    c.cards != null && { k: 'cards', text: t('newCardsN', { n: c.cards }), href: '#actions', n: c.cards },
    c.briefs != null && { k: 'briefs', text: t('newBriefsN', { n: c.briefs.length }), href: '#/watch', n: c.briefs.length },
  ].filter((p) => p && p.n > 0);
  // Nothing new (or nothing computable): no bar. A zero is never listed as an item.
  if (parts.length === 0) return null;
  const caught = () => {
    const snap = tracking.snapshot();
    tracking.catchUp();
    toast.show(t('caughtUpDone'), { undo: () => tracking.restore(snap), ms: 8000 });
  };
  return (
    <section className="slv no-print" aria-label={t('sinceLastVisit', { date: tracking.previousDay })}>
      <span className="font-medium text-ink">{t('sinceLastVisit', { date: tracking.previousDay })}</span>
      {parts.map((p) => (p.k === 'ratings'
        ? (
          <span key={p.k} className="inline-flex flex-wrap items-center gap-x-2 tnum">
            <span>{p.text}:</span>
            {p.players.map((who) => <Actor key={who} name={who} />)}
          </span>
        )
        : <a key={p.k} className="text-link tnum" href={p.href} onClick={p.href === '#actions' ? (e) => { e.preventDefault(); document.getElementById('actions')?.scrollIntoView({ block: 'start' }); } : undefined}>{p.text}</a>))}
      <span className="flex-1" />
      <Button variant="ghost" size="sm" onClick={caught}>{t('caughtUp')}</Button>
      {dismiss}
    </section>
  );
}
