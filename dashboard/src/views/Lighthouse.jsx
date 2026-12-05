import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, Rotate3d, X } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { SAMPLE_MODE, useFile } from '../lib/data.js';
import { coverageText } from '../lib/coverage.js';
import { HORIZONS, RIVALS, topActionsByHorizon, verdictBoard } from '../lib/model.js';
import { PriorityChip, VerdictBadge } from '../components/ui.jsx';
import { WATCH_DAYS, watchMoves } from './harbor/watch.js';

/**
 * #/lighthouse: a 3D lighthouse on the edge of a sea cliff, seen from one place: in the air off the cliff
 * top, a little above the lantern and close to, looking down past the tower along the coast, with the
 * swell breaking on the rocks at the cliff's foot. The tower is hollow and lit: its open door, its
 * windows and the lantern's glass show the inside. The page is nothing but the scene: it fills the window,
 * outside the dashboard's frame, and no menu leads to it. The view can be turned a few degrees each way
 * (drag, or arrow keys) to look round the tower, and no further.
 * The parts of the tower that can be clicked are each marked by a ring, which is a button laid over the
 * scene where that part is drawn; it pulses until it has been used once. Each opens a card beside it, one
 * at a time; clicking the part again, the card's close button or Esc puts the card away.
 * - The tip of the rod on the roof shows the dashboard's headline, with the way into the dashboard.
 * - The light shows the Watch Tower's high-relevance moves, one at a time, the next each time a beam
 *   comes round; each leads to that move on Harbor.
 * - The binoculars on the gallery show the rival outlets' moves of the same 90 days, newest first, stepped
 *   through by the reader; each leads to that move on Harbor.
 * - The hailer horn under the control room's glass is the Radio Satellite: the top actions, a horizon at a
 *   time (Now, Next, Later); each leads to that action's card on Harbor.
 * - The control room, between the shaft and the gallery, is the Transponder: each platform's verdict, tuned
 *   from one platform to the next; each leads to that platform's card on Harbor, with the page focused on it.
 * The scene, and three.js with it, loads on demand, so the dashboard's own pages do not pay for it.
 */
const PARTS = [
  { name: 'pole', label: 'headline', Card: HeadlineCard },
  { name: 'room', label: 'verdictBoard', Card: TransponderCard },
  { name: 'hailer', label: 'topActions', Card: RadioSatelliteCard },
  { name: 'binoculars', label: 'rivalWatch', Card: RivalsCard, side: 'left' }, // its card opens towards the sea: to the right it would cover the tower
  { name: 'light', label: 'competitiveWatch', Card: HighMovesCard },
];

const isHigh = (move) => move.relevance === 'high';
const isRival = (move) => RIVALS.includes(move.actor);

export default function Lighthouse() {
  const { t, lang } = useI18n();
  const manifest = useFile('manifest.json');
  const page = useRef(null);
  const stage = useRef(null);
  const rings = useRef({});
  const beam = useRef(null); // what the open card does when a beam of the light comes round
  const [state, setState] = useState('loading'); // then 'ready' or 'failed'
  const [looked, setLooked] = useState(false);
  const [open, setOpen] = useState(null); // the part whose card is showing
  const [used, setUsed] = useState({}); // the parts clicked so far: their rings need not ask for attention again

  useEffect(() => {
    let scene;
    let gone = false;
    import('./lighthouse/scene.js')
      .then(({ createLighthouseScene }) => {
        if (gone) return;
        scene = createLighthouseScene(stage.current, {
          onLook: () => setLooked(true),
          // The rings and the cards are placed from these in CSS. They change while the view turns, so they bypass React.
          onSpotMoved: (name, x, y, radius) => {
            for (const [key, px] of [['x', x], ['y', y], ['r', radius]]) page.current.style.setProperty(`--${name}-${key}`, `${px.toFixed(1)}px`);
          },
          onBeam: () => beam.current?.(),
        });
        setState('ready');
      })
      .catch((error) => {
        console.error(error);
        if (!gone) setState('failed');
      });
    return () => {
      gone = true;
      scene?.dispose();
    };
  }, []);

  const close = () => {
    rings.current[open]?.focus();
    setOpen(null);
  };

  return (
    <main className="lighthouse" ref={page} onKeyDown={(event) => { if (event.key === 'Escape' && open) close(); }}>
      <h1 className="sr-only">{t('lhTitle')}</h1>
      {!SAMPLE_MODE && manifest.status !== 'loading' && <p className="lighthouse-coverage">{coverageText(manifest.data?.coverage, lang)}</p>}
      {state === 'failed' ? <p className="lighthouse-failed" role="alert">{t('lhFailed')}</p> : (
        <div className="lighthouse-stage" ref={stage} tabIndex={0} role="application" aria-label={t('lhAria')}>
          <p className="lighthouse-hint" data-gone={looked || open || undefined}><Rotate3d size={15} aria-hidden /> {t('lhHint')}</p>
        </div>
      )}
      {state === 'ready' && PARTS.map(({ name, label, Card, side }) => (
        // --x, --y: where the part is drawn; --r: its radius there, or a finger's, whichever is more.
        <div key={name} className="lighthouse-part" data-side={side} style={{ '--x': `var(--${name}-x)`, '--y': `var(--${name}-y)`, '--r': `max(22px, var(--${name}-r))` }}>
          <button
            type="button" className="lighthouse-spot" ref={(ring) => { rings.current[name] = ring; }}
            data-used={used[name] || undefined} aria-expanded={open === name}
            onClick={() => { setUsed({ ...used, [name]: true }); setOpen(open === name ? null : name); }}
          >
            <span>{t(label)}</span>
          </button>
          {open === name && <Card name={name} onClose={close} beam={beam} />}
        </div>
      ))}
    </main>
  );
}

/** A card joined to its part of the tower by a line of lamplight. `children` holds an h2 with the id `<name>-says`. */
function PartCard({ name, title, manifest, onClose, children, ...rest }) {
  const { t } = useI18n();
  const card = useRef(null);
  useEffect(() => card.current.focus(), []);
  // A missing manifest is treated as sample: never present unverified data as verified.
  const isSample = SAMPLE_MODE || (manifest.status !== 'loading' && manifest.data?.sample === true);
  return (
    <section className="headline-card lighthouse-card" ref={card} tabIndex={-1} aria-labelledby={`${name}-says`} {...rest}>
      <div className="headline-top">
        <span className="eyebrow">{title}</span>
        {isSample && <span className="tag estimate">{t('sample')}</span>}
        <span className="topbar-spacer" />
        <button type="button" className="icon-btn" onClick={onClose} aria-label={t('closeDrawer')}><X size={15} aria-hidden /></button>
      </div>
      {children}
    </section>
  );
}

/** The dashboard's headline, as on Harbor. */
function HeadlineCard({ name, onClose }) {
  const { t, pick } = useI18n();
  const manifest = useFile('manifest.json');
  const sentence = pick(manifest.data, 'headline');
  return (
    <PartCard name={name} title={t('headline')} manifest={manifest} onClose={onClose}>
      <h2 id={`${name}-says`} className={sentence ? undefined : 'pending'} aria-live="polite">
        {sentence ?? (manifest.status === 'loading' ? t('loading') : manifest.data ? t('headlinePending') : t('fileError', { file: 'manifest.json' }))}
      </h2>
      <a className="link-btn" href="#/harbor">{t('lhOpenDash')} <ArrowRight size={13} aria-hidden /></a>
    </PartCard>
  );
}

/** The light: the Watch Tower's high-relevance moves, which change as each beam comes round. */
function HighMovesCard(props) {
  return <MovesCard {...props} title="competitiveWatch" keep={isHigh} note="rel_high" none="lhNoMoves" />;
}

/** The binoculars: the rival outlets' moves, which stay as they are until the reader steps to the next. */
function RivalsCard(props) {
  return <MovesCard {...props} beam={null} title="rivalWatch" keep={isRival} none="lhNoRivalMoves" />;
}

/**
 * The Watch Tower's moves that `keep` lets through, newest first, one at a time. With a `beam`, the next
 * one shows each time a beam comes round, unless the pointer is on the card (a move must not change under
 * it) or the reader has stopped it: with the pause button, or by stepping through the moves themselves.
 * With motion reduced the light stands still, so the moves change by stepping only. Without one, they
 * change by stepping only.
 */
function MovesCard({ name, onClose, beam, title, keep, note, none }) {
  const { t, pick, actor } = useI18n();
  const manifest = useFile('manifest.json');
  const events = useFile('events.json');
  const loading = manifest.status === 'loading' || events.status === 'loading';
  const moves = useMemo(
    () => (loading || !events.data ? [] : watchMoves(events.data, manifest.data).moves.filter(keep).reverse()),
    [loading, events.data, manifest.data, keep],
  );
  const [turns] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [auto, setAuto] = useState(turns && !!beam);
  const [at, setAt] = useState(0);
  const held = useRef(false);
  useEffect(() => {
    if (!beam) return undefined;
    beam.current = () => { if (auto && !held.current && moves.length > 1) setAt((i) => (i + 1) % moves.length); };
    return () => { beam.current = null; };
  }, [beam, auto, moves.length]);
  const step = (by) => {
    setAuto(false);
    setAt((at + by + moves.length) % moves.length);
  };
  const move = moves[at];

  return (
    <PartCard
      name={name} title={t(title)} manifest={manifest} onClose={onClose}
      onPointerEnter={() => { held.current = true; }} onPointerLeave={() => { held.current = false; }}
    >
      {/* Read out when the reader steps to a move, not each time the light brings the next one. */}
      <div className="lighthouse-move" aria-live={auto ? 'off' : 'polite'}>
        {move ? (
          <div key={move.event_id}>
            <p>
              <span className="tnum">{move.event_date}</span> · <strong>{actor(move.actor)}</strong>
              {move.target && move.target !== 'market' && <> → {actor(move.target)}</>}
            </p>
            <h2 id={`${name}-says`}>{pick(move, 'summary')}</h2>
          </div>
        ) : (
          <h2 id={`${name}-says`} className="pending">
            {loading ? t('loading') : events.data ? t(none, { n: WATCH_DAYS }) : t('fileError', { file: 'events.json' })}
          </h2>
        )}
      </div>
      {move && <a className="link-btn" href={`#/harbor/move-${move.event_id}`}>{t('lhOpenMove')} <ArrowRight size={13} aria-hidden /></a>}
      <div className="lighthouse-steps">
        {moves.length > 1 && (
          <>
            <button type="button" className="icon-btn" onClick={() => step(-1)} aria-label={t('prevMove')}><ChevronLeft size={15} aria-hidden /></button>
            <span className="tnum">{at + 1} / {moves.length}</span>
            <button type="button" className="icon-btn" onClick={() => step(1)} aria-label={t('nextMove')}><ChevronRight size={15} aria-hidden /></button>
            {turns && beam && (
              <button type="button" className="icon-btn" onClick={() => setAuto(!auto)} aria-label={t(auto ? 'lhPause' : 'lhPlay')}>
                {auto ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}
              </button>
            )}
          </>
        )}
        <span className="topbar-spacer" />
        <span>{note && <>{t(note)} · </>}{t('lastDays', { n: WATCH_DAYS })}</span>
      </div>
    </PartCard>
  );
}

/**
 * The Transponder: the verdict on each platform, one at a time. The reader tunes from one platform to the
 * next; the link opens that platform on Harbor, focused, where its ratings can be tried and its moves read.
 */
function TransponderCard({ name, onClose }) {
  const { t, pick, actor } = useI18n();
  const manifest = useFile('manifest.json');
  const verdicts = useFile('verdicts.json');
  const board = useMemo(() => (verdicts.data ? verdictBoard(verdicts.data) : []), [verdicts.data]);
  const [at, setAt] = useState(0);
  const p = board[at];

  return (
    <PartCard name={name} title={t('verdictBoard')} manifest={manifest} onClose={onClose}>
      <div className="lighthouse-move" aria-live="polite">
        {p ? (
          <div key={p.platform}>
            <p><strong>{actor(p.platform)}</strong> <VerdictBadge verdict={p.current.verdict} size="sm" /></p>
            <h2 id={`${name}-says`}>{t(`vm_${p.current.verdict}`)}</h2>
            <p>{t('cooperation_value')}: {t(`r_${p.current.cooperation_value}`)} · {t('competition_pressure')}: {t(`r_${p.current.competition_pressure}`)}</p>
            <p>{pick(p.current, 'reason')}</p>
            {p.mismatch && <p role="alert">{t('integrity')}</p>}
          </div>
        ) : (
          <h2 id={`${name}-says`} className="pending">
            {verdicts.status === 'loading' ? t('loading') : t('fileError', { file: 'verdicts.json' })}
          </h2>
        )}
      </div>
      {p && <a className="link-btn" href={`#/harbor/verdict-${p.platform}`}>{t('lhOpenPlatform', { who: actor(p.platform) })} <ArrowRight size={13} aria-hidden /></a>}
      {board.length > 1 && (
        <div className="lighthouse-steps" role="group" aria-label={t('verdictBoard')}>
          {board.map((b, i) => (
            <button key={b.platform} type="button" className="lighthouse-tune" aria-pressed={i === at} onClick={() => setAt(i)}>{actor(b.platform)}</button>
          ))}
        </div>
      )}
    </PartCard>
  );
}

/**
 * The Radio Satellite: the top actions as Harbor ranks them (approved cards only, three at most to a
 * horizon), one horizon at a time. Each action links to its card on Harbor, which opens at that horizon.
 */
function RadioSatelliteCard({ name, onClose }) {
  const { t, pick } = useI18n();
  const manifest = useFile('manifest.json');
  const recommendations = useFile('recommendations.json');
  const top = useMemo(() => (recommendations.data ? topActionsByHorizon(recommendations.data) : null), [recommendations.data]);
  const [horizon, setHorizon] = useState(HORIZONS[0]);

  return (
    <PartCard name={name} title={t('topActions')} manifest={manifest} onClose={onClose}>
      <h2 id={`${name}-says`} className={top ? undefined : 'pending'}>
        {top ? `${t(horizon)} · ${t(`${horizon}Sub`)}` : recommendations.status === 'loading' ? t('loading') : t('fileError', { file: 'recommendations.json' })}
      </h2>
      {top && (
        <>
          <ol className="lighthouse-actions" aria-live="polite">
            {top[horizon].map((r) => (
              <li key={r.rec_id}>
                <PriorityChip value={r.priority} />
                <a href={`#/harbor/rec-${r.rec_id}`}>{pick(r, 'action')}</a>
              </li>
            ))}
            {top[horizon].length === 0 && <li className="pending">{t('noActions')}</li>}
          </ol>
          <div className="lighthouse-steps" role="group" aria-label={t('topActions')}>
            {HORIZONS.map((h) => (
              <button key={h} type="button" className="lighthouse-tune" aria-pressed={h === horizon} onClick={() => setHorizon(h)}>
                {t(h)} · {top[h].length}
              </button>
            ))}
          </div>
          <a className="link-btn" href="#/harbor/sec-actions">{t('lhOpenActions')} <ArrowRight size={13} aria-hidden /></a>
        </>
      )}
    </PartCard>
  );
}
