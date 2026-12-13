import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Focus, Link as LinkIcon, X } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { useWatch } from '../lib/watchContext.jsx';
import { useTracking } from '../lib/tracking.jsx';
import { buildHash, navigate } from '../lib/route.js';
import { cx } from '../lib/cx.js';
import {
  ACTORS, PLATFORMS, RIVALS, breaksResponseRule, cardIssues, monitoringFor, outletBoard, verdictBoard,
} from '../lib/model.js';
import { Alert, Button, DraftTag, Ids, LinkedText, MonitorTag, Rating, RejectedTag, SignalLabel, State, Tag, ToggleButton, Unverified, VerdictBadge, figureValue } from '../components/ui.jsx';
import { Callout } from '../components/primitives.jsx';
import { ActionCard, FollowToggle } from '../components/cards.jsx';
import { MoveResponse } from '../components/MoveResponse.jsx';
import { ObjectLink } from '../components/ObjectLink.jsx';
import { Actor, PlatformName } from '../components/PlatformLogo.jsx';
import { useCopy } from '../components/Toast.jsx';
import { History, Waypoints } from 'lucide-react';
import { Check, CheckCheck } from 'lucide-react';
import { usePanels } from './context.js';

const AnnounceContext = createContext(() => {});
const KIND_KEY = { move: 'panelKindMove', actor: 'panelKindActor', card: 'panelKindCard', evidence: 'panelKindEvidence' };

/** The one drawer: a native modal <dialog> (focus trap, Esc and backdrop come from the browser) hosting the top level of the stack. */
export function PanelHost() {
  const { stack, close } = usePanels();
  const ref = useRef(null);
  const last = useRef(stack);
  const [announcement, setAnnouncement] = useState('');
  if (stack.length) last.current = stack;
  const shown = last.current;
  const top = stack.length ? shown.at(-1) : null;

  useEffect(() => {
    const dlg = ref.current;
    if (stack.length && !dlg.open) dlg.showModal();
    if (!stack.length && dlg.open) dlg.close();
  }, [stack.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  // Esc, the backdrop and the X all end in the dialog's close event; close() is a no-op when the URL has already moved on.
  const onClose = () => close();
  const announce = useCallback((text) => setAnnouncement(text), []);
  const topShown = shown.at(-1);

  return (
    <AnnounceContext.Provider value={announce}>
      <dialog ref={ref} className="drawer no-print" aria-labelledby="panel-title" onClose={onClose} onClick={(ev) => { if (ev.target === ref.current) ref.current.close(); }}>
        {top && topShown && (
          <div className="drawer-shell">
            {topShown.kind === 'move' && <MovePanel key={`move:${topShown.id}`} id={topShown.id} />}
            {topShown.kind === 'actor' && <ActorPanel key={`actor:${topShown.id}`} id={topShown.id} />}
            {topShown.kind === 'card' && <CardPanel key={`card:${topShown.id}`} id={topShown.id} />}
            {topShown.kind === 'evidence' && <EvidencePanel key={`evidence:${topShown.id}`} id={topShown.id} />}
          </div>
        )}
        <div className="sr-only" role="status" aria-live="polite">{announcement}</div>
      </dialog>
    </AnnounceContext.Provider>
  );
}

/** Label of a level for the breadcrumb: its kind and a short reference. */
function useCrumbLabel() {
  const { t, actor } = useI18n();
  const { watch } = useWatch();
  return (level) => {
    const kind = t(KIND_KEY[level.kind]);
    if (level.kind === 'move') return `${kind} ${watch.eventById.get(level.id)?.event_date ?? level.id}`;
    if (level.kind === 'actor') return `${kind} ${actor(level.id)}`;
    return `${kind} ${level.id}`;
  };
}

/** Header (breadcrumb, Previous / Next, Close), title and body of one level. */
function PanelFrame({ kind, id, title, titleText, meta, prev, next, footer, children }) {
  const { t } = useI18n();
  const { stack, close, popTo } = usePanels();
  const announce = useContext(AnnounceContext);
  const crumb = useCrumbLabel();
  const titleRef = useRef(null);

  // On a level change focus goes to the heading (so the screen reader reads the title first) and the live region announces it.
  useEffect(() => {
    const timer = setTimeout(() => titleRef.current?.focus({ preventScroll: true }), 0);
    announce(t('panelAnnounce', { kind: t(KIND_KEY[kind]), title: titleText }));
    return () => clearTimeout(timer);
  }, [kind, id, titleText]); // eslint-disable-line react-hooks/exhaustive-deps

  const kindRow = (
    <div className="flex flex-wrap items-center gap-x-2 text-label text-muted">
      <span>{t(KIND_KEY[kind])}</span>{meta}
    </div>
  );
  return (
    <>
      <header className="drawer-head">
        <div className="flex items-center gap-1">
          <div className="min-w-0 flex-1">
            {stack.length > 1 ? (
              <nav aria-label={t('panelBreadcrumb')}>
                <ol className="crumbs list-none m-0 p-0">
                  {stack.map((level, i) => (
                    <li key={`${level.kind}:${level.id}`} className="inline-flex items-center gap-1">
                      {i > 0 && <ChevronRight size={12} className="text-muted" aria-hidden />}
                      {i === stack.length - 1
                        ? <span className="crumb-current" aria-current="location">{crumb(level)}</span>
                        : <Button variant="ghost" size="sm" onClick={() => popTo(i)} title={t('panelBack', { title: crumb(level) })}>{crumb(level)}</Button>}
                    </li>
                  ))}
                </ol>
              </nav>
            ) : kindRow}
          </div>
          {(prev !== undefined || next !== undefined) && (
            <>
              <Button variant="ghost" iconOnly disabled={!prev} onClick={prev} aria-label={t('prevMove')}><ChevronLeft size={16} aria-hidden /></Button>
              <Button variant="ghost" iconOnly disabled={!next} onClick={next} aria-label={t('nextMove')}><ChevronRight size={16} aria-hidden /></Button>
            </>
          )}
          <Button variant="ghost" iconOnly onClick={() => close()} aria-label={t('closeDrawer')}><X size={16} aria-hidden /></Button>
        </div>
        {stack.length > 1 && kindRow}
      </header>
      <div className="drawer-body">
        <h2 id="panel-title" ref={titleRef} tabIndex={-1} className="text-section text-ink [overflow-wrap:anywhere] focus-visible:outline-none">{title}</h2>
        {children}
      </div>
      {footer && <footer className="drawer-foot">{footer}</footer>}
    </>
  );
}

function NotFound({ kind, id }) {
  const { t } = useI18n();
  const { close } = usePanels();
  return (
    <PanelFrame kind={kind} id={id} title={id} titleText={id}>
      <State kind="empty">{t('evidenceNotFound', { id })}</State>
      <Button onClick={() => close()}>{t('closeDrawer')}</Button>
    </PanelFrame>
  );
}

function SourceSection({ rec }) {
  const { t, detail } = useI18n();
  return (
    <section className="drawer-sec" aria-labelledby="sec-source">
      <h3 id="sec-source" className="subhead">{t('sourceLabel')}</h3>
      <p className="text-meta">
        {rec.source_url
          ? <a className="text-link" href={rec.source_url} target="_blank" rel="noreferrer">{rec.source_name} <ExternalLink size={12} className="inline" aria-hidden /></a>
          : rec.source_name}
        {rec.source_tier && <span className="text-muted"> · {t('tierN', { n: rec.source_tier })}</span>}
      </p>
      {!rec.checked_by && <p><Unverified /></p>}
      {detail && rec.checked_by && <p className="text-meta text-muted">{t('checkedByOn', { who: rec.checked_by, date: rec.checked_date ?? '—' })}</p>}
    </section>
  );
}

const hereUrl = () => window.location.href;

/** One move in full: source, the response, the moves it answers and that answered it, and the action cards built on it. */
function MovePanel({ id }) {
  const { t, pick, detail, actor } = useI18n();
  const { data } = useDash();
  const { watch } = useWatch();
  const tracking = useTracking();
  const { open, navList } = usePanels();
  const copy = useCopy();
  const e = watch.eventById.get(id);
  if (!e) return <NotFound kind="move" id={id} />;

  const list = navList?.kind === 'move' ? navList.ids : null;
  const i = list ? list.indexOf(id) : -1;
  const prevId = i > 0 ? list[i - 1] : null;
  const nextId = i >= 0 && i < list.length - 1 ? list[i + 1] : null;
  const step = (target) => () => open('move', target, { replace: true, list });
  const chosen = watch.chosen.get(id);
  const answers = e.responds_to ? watch.eventById.get(e.responds_to) : null;
  const answeredBy = watch.answered.get(id) ?? [];
  const cards = watch.cardsFor.get(id) ?? [];
  const reviewed = !!tracking.reviewed[id];
  const titleText = `${actor(e.actor)}${e.target && e.target !== 'market' ? ` → ${actor(e.target)}` : ''}`;

  const moveRow = (m, lag) => (
    <li key={m.event_id}>
      <ObjectLink kind="move" id={m.event_id} chevron={false} className="row-link no-underline">
        <span className="text-muted tnum shrink-0">{m.event_date}</span>
        <span className="min-w-0 flex-1"><Actor name={m.actor} plain /> <span className="text-ink-2">{pick(m, 'summary')}</span></span>
        {lag != null && <Tag className="shrink-0">{t('dayShort', { n: lag })}</Tag>}
      </ObjectLink>
    </li>
  );

  return (
    <PanelFrame
      kind="move" id={id} titleText={titleText}
      meta={<span className="tnum">{e.event_date}</span>}
      prev={list ? (prevId ? step(prevId) : null) : undefined} next={list ? (nextId ? step(nextId) : null) : undefined}
      title={<span className="inline-flex flex-wrap items-center gap-x-2"><Actor name={e.actor} size={22} />{e.target && e.target !== 'market' && <><span className="text-muted" aria-hidden>→</span><Actor name={e.target} size={22} /></>}</span>}
    >
      <p className="text-body">{pick(e, 'summary')}</p>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <SignalLabel value={e.signal} />
        <Tag>{t(`at_${e.action_type}`)}</Tag>
        <Tag>{t(`rel_${e.relevance}`)}</Tag>
        {detail && <Tag variant="id">{e.event_id}</Tag>}
      </div>
      <div className="flex flex-wrap gap-2">
        <ToggleButton pressed={reviewed} onClick={() => tracking.toggleReviewed(id)}>
          {reviewed ? <CheckCheck size={14} aria-hidden /> : <Check size={14} aria-hidden />} {reviewed ? t('reviewed') : t('markReviewed')}
        </ToggleButton>
        <Button variant="ghost" size="sm" onClick={() => copy(hereUrl())}><LinkIcon size={14} aria-hidden /> {t('copyLink')}</Button>
      </div>

      <SourceSection rec={e} />

      <section className="drawer-sec" aria-label={t('likelyResponse')}>
        <MoveResponse e={e} chosen={chosen} explain bare />
        {chosen && breaksResponseRule(e, chosen.response, data.verdicts) && <Alert>{t('ruleBreach')}</Alert>}
      </section>

      {(answers || answeredBy.length > 0) && (
        <section className="drawer-sec" aria-labelledby="sec-related">
          <h3 id="sec-related" className="subhead">{t('relatedMoves')}</h3>
          {answers && <><p className="text-label text-muted">{t('answersMove')}</p><ul className="list-none m-0 p-0">{moveRow(answers)}</ul></>}
          {answeredBy.length > 0 && <><p className="text-label text-muted">{t('answeredBy')}</p><ul className="list-none m-0 p-0">{answeredBy.map((m) => moveRow(m, m.lag_days))}</ul></>}
        </section>
      )}

      <section className="drawer-sec" aria-labelledby="sec-cards">
        <h3 id="sec-cards" className="subhead">{t('linkedCards')}</h3>
        {cards.length === 0 ? <p className="text-meta text-muted">{t('noLinkedCards')}</p> : (
          <div className="flex flex-col gap-3">{cards.map((r) => <ActionCard key={r.rec_id} r={r} compact />)}</div>
        )}
      </section>
    </PanelFrame>
  );
}

/** What the loaded data says about one actor. Ratings are shown only for platforms and rival outlets, and only as people rated them. */
function ActorPanel({ id }) {
  const { t, lang, actor, pick, detail } = useI18n();
  const { data } = useDash();
  const { watch } = useWatch();
  const copy = useCopy();
  const board = verdictBoard(data.verdicts ?? []);
  const outlets = outletBoard(data.outlets ?? []);
  const p = board.find((b) => b.platform === id);
  const o = outlets.find((b) => b.outlet === id && !b.self);
  const known = ACTORS.includes(id);
  if (!known) return <NotFound kind="actor" id={id} />;

  const moves = [...watch.moves].reverse().filter((e) => e.actor === id || e.target === id);
  const cards = (data.recommendations ?? []).filter((r) => r.player === id || r.player === 'all');
  const showOnly = () => navigate(buildHash('harbor', null, { actor: id }));
  const dims = ['audience_brand', 'content', 'channels', 'technology', 'finances_partners'];
  const rated = (rec) => <p className="text-meta text-muted">{t('ratedByPeople', { date: rec.rated_date })} · {t('notSetByTool')}</p>;

  return (
    <PanelFrame
      kind="actor" id={id} titleText={actor(id)} meta={null}
      title={<Actor name={id} plain size={24} />}
      footer={(
        <>
          <Button onClick={showOnly}><Focus size={14} aria-hidden /> {t('showOnlyOnHarbor', { who: actor(id) })}</Button>
          <Button variant="ghost" onClick={() => copy(hereUrl())}><LinkIcon size={14} aria-hidden /> {t('copyLink')}</Button>
        </>
      )}
    >
      {p && (
        <section className="flex flex-col gap-3" aria-label={t('verdictBoard')}>
          <div className="flex flex-wrap items-center gap-2">
            <VerdictBadge verdict={p.current.verdict} size="lg" />
            <DraftTag status={p.current.status} />
            {p.current.status === 'rejected' && <RejectedTag record={p.current} />}
          </div>
          <p className="text-body">{t(`vm_${p.current.verdict}`)}</p>
          <div className="flex flex-col gap-1.5">
            <Rating label={t('cooperation_value')} value={p.current.cooperation_value} tone="partner" />
            <Rating label={t('competition_pressure')} value={p.current.competition_pressure} tone="rival" />
          </div>
          {rated(p.current)}
          <p className="text-meta text-ink-2"><LinkedText text={pick(p.current, 'reason')} /></p>
          <Ids ids={p.current.evidence_ids} />
          <Button variant="ghost" size="sm" className="self-start" onClick={() => navigate(buildHash('analytics', 'timeline', { range: 'all', ev: id }))}><Waypoints size={14} aria-hidden /> {t('showEvidenceOnTimeline')}</Button>
          {p.history.length === 1 && <p className="text-label text-muted">{t('oneRound', { date: p.current.rated_date })}</p>}
          {p.previous && p.previous.verdict !== p.current.verdict && (
            <Callout icon={History}>{t('changedFromOn', { v: t(`v_${p.previous.verdict}`), date: p.current.rated_date })}</Callout>
          )}
          {p.history.length > 1 && (
            <div>
              <h3 className="subhead">{t('earlierRatings')}</h3>
              <ul className="list-none m-0 p-0 text-meta text-ink-2 flex flex-col gap-1">
                {[...p.history].reverse().slice(1).map((h) => (
                  <li key={h.rated_date}><span className="tnum">{h.rated_date}</span> · {t(`v_${h.verdict}`)} · {t(`r_${h.cooperation_value}`)} / {t(`r_${h.competition_pressure}`)}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {o && (
        <section className="flex flex-col gap-3" aria-label={t('V2')}>
          <div className="flex flex-wrap items-center gap-2">
            <MonitorTag value={monitoringFor(o.current.market_commonality, o.current.resource_similarity)} />
            <DraftTag status={o.current.status} />
          </div>
          <dl className="facts [grid-template-columns:150px_minmax(0,1fr)]">
            <dt>{t('market_commonality')}</dt><dd>{t(`r_${o.current.market_commonality}`)}</dd>
            <dt>{t('resource_similarity')}</dt><dd>{t(`r_${o.current.resource_similarity}`)}</dd>
            <dt>{t('response_likelihood')}</dt><dd><Rating value={o.current.response_likelihood} /></dd>
          </dl>
          {rated(o.current)}
          <Button variant="ghost" size="sm" className="self-start" onClick={() => navigate(buildHash('analytics', 'timeline', { range: 'all', ev: id }))}><Waypoints size={14} aria-hidden /> {t('showEvidenceOnTimeline')}</Button>
          <div>
            <h3 className="subhead">{t('profileTitle')}</h3>
            <dl className="facts [grid-template-columns:120px_minmax(0,1fr)]">
              {dims.map((d) => {
                const c = o.current.profile[d];
                return <span key={d} className="contents"><dt>{t(`dim_${d}`)}</dt><dd>{c[lang] ?? c.en}<Ids ids={c.ids} max={3} /></dd></span>;
              })}
            </dl>
          </div>
        </section>
      )}

      {!p && !o && <p className="text-meta text-muted">{PLATFORMS.includes(id) || RIVALS.includes(id) ? t('noData') : t('noRatingsFor')}</p>}

      <section className="drawer-sec" aria-labelledby="sec-actor-moves">
        <h3 id="sec-actor-moves" className="subhead">{t('latestMoves')}</h3>
        {moves.length === 0 ? <p className="text-meta text-muted">{t('noMovesMatch')}</p> : (
          <ul className="list-none m-0 p-0">
            {moves.slice(0, 5).map((m) => (
              <li key={m.event_id}>
                <ObjectLink kind="move" id={m.event_id} chevron={false} className="row-link no-underline">
                  <span className="text-muted tnum shrink-0">{m.event_date}</span>
                  <span className="min-w-0 flex-1 text-ink-2">{pick(m, 'summary')}</span>
                </ObjectLink>
              </li>
            ))}
          </ul>
        )}
        {moves.length > 0 && (
          <a className="text-link text-meta self-start" href={buildHash('harbor', null, { actor: id })}>{t('seeAllOnHarbor', { n: moves.length })}</a>
        )}
      </section>

      {cards.length > 0 && (
        <section className="drawer-sec" aria-labelledby="sec-actor-cards">
          <h3 id="sec-actor-cards" className="subhead">{t('linkedCards')}</h3>
          <div className="flex flex-col gap-3">{cards.map((r) => <ActionCard key={r.rec_id} r={r} compact />)}</div>
        </section>
      )}
      {detail && null}
    </PanelFrame>
  );
}

/** An action card in full, with the moves it cites and the follow-up mark. */
function CardPanel({ id }) {
  const { t, pick, actor, setDetail } = useI18n();
  const { data, allData } = useDash();
  const { watch } = useWatch();
  const copy = useCopy();
  const board = verdictBoard(data.verdicts ?? []);
  const r = (data.recommendations ?? []).find((x) => x.rec_id === id);
  if (!r) {
    const hidden = (allData.recommendations ?? []).find((x) => x.rec_id === id);
    if (hidden?.status === 'rejected') {
      return (
        <PanelFrame kind="card" id={id} title={id} titleText={id}>
          <State kind="empty">{t('rejectedHidden')}</State>
          <Button onClick={() => setDetail(true)}>{t('showInDetail')}</Button>
        </PanelFrame>
      );
    }
    return <NotFound kind="card" id={id} />;
  }
  const moves = r.evidence_ids.map((x) => watch.eventById.get(x)).filter(Boolean);
  const text = [
    `ET Lighthouse · ${t('panelKindCard')} ${r.rec_id}`,
    `${r.player === 'all' ? t('allPlayers') : actor(r.player)} · ${t(`p_${r.priority}`)} · ${t(r.horizon)}`,
    pick(r, 'action'), pick(r, 'rationale'),
    `${t('goal')}: ${pick(r, 'goal')}`, `${t('owner')}: ${pick(r, 'owner_role')}`,
    `${t('evidenceIds')}: ${r.evidence_ids.join(', ')}`,
    r.status === 'draft' ? t('draftTag') : '',
    t('outsideView'), hereUrl(),
  ].filter(Boolean).join('\n');

  return (
    <PanelFrame
      kind="card" id={id} titleText={pick(r, 'action')} meta={<span className="font-mono text-micro">{r.rec_id}</span>}
      title={pick(r, 'action')}
      footer={(
        <>
          <FollowToggle recId={r.rec_id} />
          <Button variant="ghost" onClick={() => copy(hereUrl())}><LinkIcon size={14} aria-hidden /> {t('copyLink')}</Button>
          <Button variant="ghost" onClick={() => copy(text, 'textCopied')}>{t('copyAsText')}</Button>
        </>
      )}
    >
      <ActionCard r={r} issues={cardIssues(r, board)} linked={false} />
      {moves.length > 0 && (
        <section className="drawer-sec" aria-labelledby="sec-based">
          <h3 id="sec-based" className="subhead">{t('basedOnN', { n: moves.length })}</h3>
          <ul className="list-none m-0 p-0">
            {moves.map((m) => (
              <li key={m.event_id}>
                <ObjectLink kind="move" id={m.event_id} chevron={false} className="row-link no-underline">
                  <span className="text-muted tnum shrink-0">{m.event_date}</span>
                  <span className="min-w-0 flex-1"><Actor name={m.actor} plain /> <span className="text-ink-2">{pick(m, 'summary')}</span></span>
                </ObjectLink>
              </li>
            ))}
          </ul>
        </section>
      )}
    </PanelFrame>
  );
}

/** One verified record: an event (summary, source) or a figure (subject, metric, period, value, source). Stacks inside the drawer. */
function EvidencePanel({ id }) {
  const { t, pick, actor, detail } = useI18n();
  const { data } = useDash();
  const { open } = usePanels();
  const copy = useCopy();
  const isEvent = id.startsWith('EV-');
  const rec = isEvent ? data.events?.find((e) => e.event_id === id) : data.figures?.find((f) => f.figure_id === id);
  if (!rec) return <NotFound kind="evidence" id={id} />;
  const metric = !isEvent ? (t(`fig_${rec.metric}`) === `fig_${rec.metric}` ? rec.metric.replace(/_/g, ' ') : t(`fig_${rec.metric}`)) : null;
  const titleText = isEvent ? `${actor(rec.actor)}${rec.target && rec.target !== 'market' ? ` → ${actor(rec.target)}` : ''}` : `${actor(rec.subject)} · ${metric}${rec.detail ? ` · ${rec.detail}` : ''}`;

  return (
    <PanelFrame
      kind="evidence" id={id} titleText={titleText} meta={<Tag variant="id" sm>{id}</Tag>}
      title={isEvent
        ? <span className="inline-flex flex-wrap items-center gap-x-2"><Actor name={rec.actor} plain size={22} />{rec.target && rec.target !== 'market' && <><span className="text-muted" aria-hidden>→</span><Actor name={rec.target} plain size={22} /></>}</span>
        : <><Actor name={rec.subject} plain size={22} /> · {metric}{rec.detail ? ` · ${rec.detail}` : ''}</>}
      footer={<Button variant="ghost" onClick={() => copy(hereUrl())}><LinkIcon size={14} aria-hidden /> {t('copyLink')}</Button>}
    >
      {isEvent ? (
        <>
          <p className="text-body">{pick(rec, 'summary')}</p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <span className="text-meta text-muted tnum">{rec.event_date}</span>
            <SignalLabel value={rec.signal} />
            <Tag>{t(`at_${rec.action_type}`)}</Tag>
            <Tag>{t(`rel_${rec.relevance}`)}</Tag>
          </div>
        </>
      ) : (
        <dl className="facts [grid-template-columns:100px_minmax(0,1fr)]">
          <dt>{t('figSubject')}</dt><dd><Actor name={rec.subject} plain /></dd>
          <dt>{t('figMetric')}</dt><dd>{metric}{rec.detail ? ` · ${rec.detail}` : ''}</dd>
          <dt>{t('figPeriod')}</dt><dd className="tnum">{rec.period}</dd>
          <dt>{t('figValue')}</dt><dd className="tnum"><strong className="text-ink">{figureValue(rec)}</strong></dd>
        </dl>
      )}
      <SourceSection rec={rec} />
      {isEvent && (
        <div>
          <Button onClick={() => open('move', id)}>{t('openMovePanel')}</Button>
        </div>
      )}
      {detail && null}
    </PanelFrame>
  );
}
