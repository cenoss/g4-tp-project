import { useEffect, useRef, useState } from 'react';
import { CheckCheck, X } from 'lucide-react';
import { useI18n } from '../../lib/i18n.jsx';
import { useDash } from '../../lib/dash.js';
import { SIGNALS } from '../../lib/model.js';
import { CardFoot, Card, FileError, FilterChip, Header, Segmented, State, Tag, Button } from '../../components/ui.jsx';
import { FeedItem } from '../../components/cards.jsx';
import { MoveResponse } from '../../components/MoveResponse.jsx';
import { useToast } from '../../components/Toast.jsx';
import { NO_FILTERS, WATCH_DAYS, involves } from './watch.js';

const PAGE = 10;

/**
 * Watch Tower: recent platform, rival and alliance moves, each with its most likely response. The page scrolls (no inner
 * scroll); the first ten moves show and "Show more" adds ten. Filter state lives in the URL (see readFilters).
 * Marks (read, new since the last visit) are kept in this browser only.
 */
export function WatchTower({ watch, shown, filters, setFilters, player, setPlayer, ignored, tracking }) {
  const { t, actor } = useI18n();
  const { errors } = useDash();
  const toast = useToast();
  const [limit, setLimit] = useState(PAGE);
  const [live, setLive] = useState('');
  const listRef = useRef(null);
  const key = JSON.stringify([filters, player]);
  useEffect(() => { setLimit(PAGE); }, [key]);

  const filtered = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS) || !!player;
  const set = (patch) => setFilters({ ...filters, ...patch });
  const pool = watch.moves.filter((e) => involves(e, player));
  const count = (fn) => pool.filter(fn).length;
  const toggleSignal = (s) => set({ signals: filters.signals.includes(s) ? filters.signals.filter((x) => x !== s) : [...filters.signals, s] });
  const unread = shown.filter((e) => !tracking.reviewed[e.event_id]).map((e) => e.event_id);
  const visible = shown.slice(0, limit);
  const list = shown.map((e) => e.event_id);
  const reset = () => { setFilters(NO_FILTERS); setPlayer(null); };

  const tokens = [
    player && { id: 'actor', name: actor(player), remove: () => setPlayer(null) },
    ...filters.signals.map((s) => ({ id: `sig-${s}`, name: t(`s_${s}`), remove: () => toggleSignal(s) })),
    filters.highOnly && { id: 'rel', name: t('highOnly'), remove: () => set({ highOnly: false }) },
    filters.response !== 'all' && { id: 'resp', name: t(`rf_${filters.response}`), remove: () => set({ response: 'all' }) },
    filters.hideReviewed && { id: 'hide', name: t('hideReviewed'), remove: () => set({ hideReviewed: false }) },
    filters.week && { id: 'wk', name: t('weekToken', { week: filters.week }), remove: () => set({ week: null }) },
    filters.onlyNew && { id: 'new', name: t('newTag'), remove: () => set({ onlyNew: false }) },
  ].filter(Boolean);

  const toggleRead = (id) => {
    const first = !tracking.hasMarks;
    tracking.toggleReviewed(id);
    if (first && !tracking.reviewed[id]) toast.show(t('firstMarkNote'), { ms: 6000 });
  };
  const markAll = () => {
    const snap = tracking.snapshot();
    tracking.markAllReviewed(unread);
    toast.show(t('markedNRead', { n: unread.length }), { undo: () => tracking.restore(snap), ms: 12000 });
  };
  const clearMarks = () => {
    const snap = tracking.snapshot();
    tracking.clear();
    toast.show(t('marksCleared'), { undo: () => tracking.restore(snap), ms: 12000 });
  };
  const showMore = () => {
    const first = visible.length;
    const add = shown.length - visible.length;
    setLimit(shown.length);
    setLive(t('nMoreShown', { n: add }));
    // Focus moves to the first newly shown move so keyboard users continue where they were.
    requestAnimationFrame(() => listRef.current?.querySelectorAll('[data-move]')[first]?.querySelector('a, button')?.focus({ preventScroll: false }));
  };

  return (
    <Card as="section" id="watch" aria-labelledby="watch-title" className="min-w-0">
      <Header
        level={2} id="watch-title" title={t('competitiveWatch')} sub={t('eyebrowMoves')} desc={t('competitiveWatchSub')}
        meta={(
          <>
            <span className="tnum text-meta text-ink-2" role="status" aria-live="polite">
              {watch.moves.length ? t('activeFilters', { n: shown.length, total: watch.moves.length }) : t('noData')}
            </span>
            {unread.length > 0 && <Button size="sm" variant="ghost" onClick={markAll}><CheckCheck size={14} aria-hidden /> {t('markAllReviewed')}</Button>}
            <Tag className="tnum">{t('lastDays', { n: WATCH_DAYS })}</Tag>
          </>
        )}
      />
      {errors.events ? <FileError file="events.json" /> : (
        <>
          <div className="wt-toolbar">
            <div className="wt-filters" role="group" aria-label={t('filterMoves')}>
              {SIGNALS.map((s) => (
                <FilterChip key={s} signal={s} pressed={filters.signals.includes(s)} count={count((e) => e.signal === s)} onClick={() => toggleSignal(s)}>{t(`s_${s}`)}</FilterChip>
              ))}
              <FilterChip pressed={filters.highOnly} count={count((e) => e.relevance === 'high')} onClick={() => set({ highOnly: !filters.highOnly })}>{t('highOnly')}</FilterChip>
              <Segmented
                size="sm" label={t('responseFilter')} value={filters.response} onChange={(v) => set({ response: v })}
                options={['all', 'chosen', 'suggested'].map((k) => ({ value: k, label: t(`rf_${k}`) }))}
              />
              <FilterChip pressed={filters.hideReviewed} count={count((e) => tracking.reviewed[e.event_id])} onClick={() => set({ hideReviewed: !filters.hideReviewed })}>{t('hideReviewed')}</FilterChip>
              {tracking.hasVisited && (
                <FilterChip pressed={filters.onlyNew} count={count((e) => tracking.isNew(e))} onClick={() => set({ onlyNew: !filters.onlyNew })}>{t('newTag')}</FilterChip>
              )}
            </div>
            {(tokens.length > 0 || filtered) && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-meta">
                {tokens.map((tok) => (
                  <Button key={tok.id} size="sm" variant="secondary" onClick={tok.remove} aria-label={t('removeFilter', { name: tok.name })} title={t('removeFilter', { name: tok.name })}>
                    {tok.name} <X size={12} aria-hidden />
                  </Button>
                ))}
                {filtered && <Button size="sm" variant="link" onClick={reset}>{t('resetFilters')}</Button>}
              </div>
            )}
          </div>
          {ignored && <State kind="quiet" size="sm">{t('filtersIgnored')}</State>}

          {shown.length === 0 ? (
            <State kind={watch.moves.length ? 'filtered' : 'empty'} action={watch.moves.length && filtered ? <Button size="sm" onClick={reset}>{t('resetFilters')}</Button> : null}>
              {t(watch.moves.length ? 'noMovesMatch' : 'noData')}
            </State>
          ) : (
            <ol className="feed" aria-label={t('competitiveWatch')} ref={listRef}>
              {visible.map((e) => (
                <FeedItem
                  key={e.event_id} e={e} list={list}
                  responses={watch.answered.get(e.event_id) ?? []} cardCount={(watch.cardsFor.get(e.event_id) ?? []).length}
                  mark={{ reviewed: !!tracking.reviewed[e.event_id], isNew: tracking.isNew(e), onToggle: () => toggleRead(e.event_id) }}
                >
                  <MoveResponse e={e} chosen={watch.chosen.get(e.event_id)} />
                </FeedItem>
              ))}
            </ol>
          )}
          {shown.length > visible.length && (
            <div className="flex justify-center pt-2">
              <Button onClick={showMore}>{t('showNMore', { n: shown.length - visible.length })}</Button>
            </div>
          )}
          <div className="sr-only" role="status" aria-live="polite">{live}</div>

          <p className="mt-3 text-label text-muted">
            {t('marksLocal')}
            {tracking.hasMarks && <> <Button variant="link" size="sm" onClick={clearMarks}>{t('clearMarks')}</Button></>}
          </p>
        </>
      )}
      <CardFoot source="events.json · watch_briefs.json · verdicts.json · outlets.json · recommendations.json" asOf={watch.moves.at(-1)?.event_date} />
    </Card>
  );
}
