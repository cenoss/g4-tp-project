import { useMemo, useRef, useState } from 'react';
import { ArrowRight, Crosshair, FlaskConical, History, RotateCcw } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { RATINGS, reopenedByScenario, scenarioBoard, topActionsByHorizon, verdictBoard } from '../lib/model.js';
import { Alert, Disclaimer, DraftTag, FileError, Ids, LinkedText, Rating, VerdictBadge } from '../components/ui.jsx';
import { useTracking } from '../lib/tracking.js';
import { anyApprovedByOne } from '../lib/approval.js';
import { NO_FILTERS, filterMoves, useWatchData } from './harbor/watch.js';
import { WatchTower } from './harbor/WatchTower.jsx';
import { RadioSatellite } from './harbor/RadioSatellite.jsx';
import { MoveDrawer } from './harbor/MoveDrawer.jsx';
import { ReviewActions } from '../review/slots.jsx';

/**
 * Harbor: the dashboard home page, built as the PRD §5.5 one-page executive brief, and interactive:
 * - focus a platform in the Transponder to narrow the Watch Tower and Radio Satellite to it;
 * - filter the Watch Tower; open any move in a drawer (#/harbor/move-<event id>, so Back closes it);
 * - try other ratings on a platform (a scenario, never saved) and see which action cards would reopen;
 * - mark moves reviewed and cards followed up (kept in this browser only).
 */
export default function Harbor({ section }) {
  const { t, actor } = useI18n();
  const { data, errors, manifest } = useDash();
  const board = useMemo(() => verdictBoard(data.verdicts ?? []), [data.verdicts]);
  const latestBrief = useMemo(() => [...(data.watch_briefs ?? [])].sort((a, b) => a.week.localeCompare(b.week)).at(-1), [data.watch_briefs]);
  const watch = useWatchData(latestBrief);
  const tracking = useTracking();
  // A link to a platform's card (#/harbor/verdict-<platform>, as from the lighthouse's control room) opens with that platform in focus.
  const [player, setPlayer] = useState(() => board.find((p) => section === `verdict-${p.platform}`)?.platform ?? null);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [scenario, setScenario] = useState(null);

  const shown = filterMoves(watch, { player, filters, reviewed: tracking.reviewed });
  const whatIf = useMemo(() => scenarioBoard(board, scenario), [board, scenario]);
  const inReview = board.filter((p) => p.current.status === 'draft').length;
  const reopenCount = whatIf ? Object.values(topActionsByHorizon(data.recommendations)).flat().filter((r) => reopenedByScenario(r, board, whatIf)).length : 0;

  // The drawer follows the hash. A drawer opened from the page pushes a history entry, so Back closes it;
  // one reached by a pasted link, or by Previous / Next, replaces it instead.
  const openId = section?.startsWith('move-') ? section.slice(5) : null;
  const openMove = openId ? watch.eventById.get(openId) ?? null : null;
  const pushed = useRef(false);
  const open = (id, replace = false) => {
    const hash = `#/harbor/move-${id}`;
    if (replace || openId) window.location.replace(hash);
    else { pushed.current = true; window.location.hash = hash; }
  };
  const close = () => {
    if (window.location.hash.startsWith('#/harbor/move-')) {
      if (pushed.current) window.history.back();
      else window.location.replace('#/harbor');
    }
    pushed.current = false;
  };

  return (
    <>
      <div className="page-head">
        <h1>{t('briefTitle')}</h1>
        <p>{t('briefSub')}</p>
      </div>

      <Headline brief={latestBrief} />

      <div className="grid grid-2 harbor-cols">
        <WatchTower
          watch={watch} shown={shown} filters={filters} setFilters={setFilters} player={player} onClearPlayer={() => setPlayer(null)}
          tracking={tracking} latestBrief={latestBrief} onOpen={open}
        />
        <div className="stack">
          <section className="section" aria-labelledby="sec-verdicts">
            <div className="section-head">
              <h2 id="sec-verdicts">{t('verdictBoard')}</h2>
              <p>{t('verdictBoardSub')}</p>
              {inReview > 0 && <span className="tag">{t('stillInReview', { n: inReview })}</span>}
              <a className="section-link" href="#/analytics/V1">V1 <ArrowRight size={13} aria-hidden /></a>
            </div>
            {scenario && (
              <div className="scenario-banner" role="status">
                <FlaskConical size={14} aria-hidden />
                <span>
                  <strong>{t('scenarioFor', { who: actor(scenario.platform) })}</strong> {t('scenarioNote')}
                  {' '}{reopenCount > 0 ? t('scenarioReopens', { n: reopenCount }) : t('scenarioNoReopen')}
                </span>
                <button type="button" className="link-btn" onClick={() => setScenario(null)}><RotateCcw size={12} aria-hidden /> {t('resetScenario')}</button>
              </div>
            )}
            {errors.verdicts ? <FileError file="verdicts.json" /> : board.length === 0 ? <div className="state">{t('noData')}</div> : (
              <div className="grid grid-2">
                {board.map((p) => (
                  <VerdictCard
                    key={p.platform} p={p}
                    focused={player === p.platform} onFocus={() => setPlayer(player === p.platform ? null : p.platform)}
                    scenario={scenario?.platform === p.platform ? scenario : null}
                    onScenario={(next) => setScenario(next)}
                  />
                ))}
              </div>
            )}
            <p className="hint small muted">{t('focusHint')}</p>
            <HowVerdict />
          </section>
          <RadioSatellite
            board={board} scenarioBoard={whatIf} player={player} section={section}
            watch={watch} tracking={tracking} onOpen={open}
          />
        </div>
      </div>

      <MoveDrawer e={openMove} watch={watch} shown={shown} onOpen={open} onClose={close} tracking={tracking} />
      {anyApprovedByOne(data, manifest) && <Disclaimer>{t('oneReviewerNote')}</Disclaimer>}
      <Disclaimer>{t('outsideView')}</Disclaimer>
    </>
  );
}

/** The latest weekly brief's headline, once two members (or one, tonight) have approved that brief; the manifest carries it. */
function Headline({ brief }) {
  const { t, pick, detail } = useI18n();
  const { manifest } = useDash();
  // A headline waiting for sign-off is not published; manifests without a review state (the sample) show theirs.
  const published = (manifest?.headline_status ?? 'approved') === 'approved';
  const sentence = published ? pick(manifest, 'headline') : null;
  return (
    <section className="card headline-card harbor-headline" aria-labelledby="headline">
      <span className="eyebrow">{t('headline')}</span>
      <DraftTag status={manifest?.headline_status} block />
      {sentence ? <h2 id="headline">{sentence}</h2> : <h2 id="headline" className="pending">{t('headlinePending')}</h2>}
      <p className="headline-q">{t('question')}</p>
      {detail && (
        <div className="headline-meta">
          <div><span>{t('version')}</span><span className="mono">{manifest?.version ?? '—'}</span></div>
        </div>
      )}
      {brief && <ReviewActions id={`brief:${brief.week}`} record={brief} label={`${t('briefAndHeadline')} · ${brief.week}`} />}
    </section>
  );
}

/**
 * One platform on the Transponder. Clicking the card (or its name button) focuses the page on that platform.
 * "Try other ratings" opens a what-if: the verdict the §2.3 rule would give, shown beside the stored one.
 */
export function VerdictCard({ p, focused = false, onFocus, scenario = null, onScenario }) {
  const { t, pick } = useI18n();
  const { current, previous, mismatch } = p;
  const changed = previous && previous.verdict !== current.verdict;
  const interactive = !!onFocus;
  const onCardClick = (ev) => {
    if (interactive && !ev.target.closest('button, select, a, label, details, textarea, input, form')) onFocus();
  };
  const set = (key, value) => onScenario({ ...scenario, [key]: value });
  const scenarioVerdict = scenario && scenarioBoard([p], scenario)[0].current.verdict;

  return (
    <article
      id={`verdict-${p.platform}`} className={`card verdict-card ${interactive ? 'focusable' : ''} ${focused ? 'focused' : ''}`}
      data-verdict={current.verdict} aria-label={`${p.platform}: ${t(`v_${current.verdict}`)}`} onClick={onCardClick}
    >
      <div className="verdict-top">
        {interactive ? (
          <button type="button" className="platform-toggle" aria-pressed={focused} onClick={onFocus} title={t('focusOn', { who: p.platform })}>
            <span className="platform-name">{p.platform}</span> <Crosshair size={12} aria-hidden />
          </button>
        ) : <span className="platform-name">{p.platform}</span>}
        <VerdictBadge verdict={current.verdict} />
      </div>
      <DraftTag status={current.status} block />
      <p className="verdict-meaning">{t(`vm_${current.verdict}`)}</p>
      <div className="rating-pair">
        <Rating label={t('cooperation_value')} value={current.cooperation_value} />
        <Rating label={t('competition_pressure')} value={current.competition_pressure} />
      </div>
      {current.status === 'rejected' && <p className="tag rejected">{t('rejectedShort')}{current.rejected_reason ? `: ${current.rejected_reason}` : ''}</p>}
      <p className="verdict-reason"><LinkedText text={pick(current, 'reason')} /></p>
      <div className="verdict-foot">
        {changed
          ? <span className="flag-inline"><History size={12} aria-hidden /> {t('changedFrom', { v: t(`v_${previous.verdict}`) })}</span>
          : <span className="muted">{t('ratedOn', { date: current.rated_date })}</span>}
        <Ids ids={current.evidence_ids} max={3} />
      </div>
      {mismatch && <Alert>{t('integrity')}</Alert>}
      <ReviewActions id={`verdict:${p.platform}:${current.rated_date}`} record={current} />

      {onScenario && (scenario ? (
        <div className="whatif">
          {['cooperation_value', 'competition_pressure'].map((key) => (
            <label key={key} className="whatif-row">
              <span>{t(key)}</span>
              <select value={scenario[key]} onChange={(ev) => set(key, ev.target.value)}>
                {RATINGS.map((r) => <option key={r} value={r}>{t(`r_${r}`)}</option>)}
              </select>
            </label>
          ))}
          <div className="whatif-result">
            <span className="muted small">{t('scenarioVerdict')}</span>
            <span className="scenario-badge"><VerdictBadge verdict={scenarioVerdict} size="sm" /></span>
            <span className="topbar-spacer" />
            <button type="button" className="link-btn" onClick={() => onScenario(null)}><RotateCcw size={12} aria-hidden /> {t('resetScenario')}</button>
          </div>
        </div>
      ) : (
        <button
          type="button" className="link-btn whatif-open"
          onClick={() => onScenario({ platform: p.platform, cooperation_value: current.cooperation_value, competition_pressure: current.competition_pressure })}
        >
          <FlaskConical size={12} aria-hidden /> {t('tryRatings')}
        </button>
      ))}
    </article>
  );
}

export function HowVerdict() {
  const { t } = useI18n();
  const rows = [
    ['cmpCoopHigher', 'partner'], ['cmpCompHigher', 'rival'], ['cmpEqual', 'both'], ['cmpBothLow', 'low_priority'], ['cmpInsufficient', 'none'],
  ];
  return (
    <details className="how-score">
      <summary>{t('howVerdict')}</summary>
      <p>{t('howVerdictBody')}</p>
      <table className="data compact-table">
        <thead><tr><th scope="col">{t('comparison')}</th><th scope="col">{t('verdict')}</th><th scope="col">{t('meaning')}</th></tr></thead>
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={v}><td>{t(k)}</td><td><VerdictBadge verdict={v} size="sm" /></td><td className="wrap">{t(`vm_${v}`)}</td></tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
