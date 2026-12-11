import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { EvidenceContext } from '../lib/evidence.js';
import { useReview } from '../review/context.js';
import { SignalTag, Unverified, fmt } from './ui.jsx';
import { Actor } from './PlatformLogo.jsx';

const figureValue = (f) => (f.unit === 'pct' ? fmt.pct(f.value, 0) : f.unit === 'rating' ? fmt.num(f.value, 1) : fmt.int(f.value));

/** One verified record in a native modal <dialog>: an event (summary, source) or a figure (subject, metric, period, value, source). */
function EvidencePanel({ id, onClose }) {
  const { t, pick, actor, detail } = useI18n();
  const { data } = useDash();
  const review = useReview();
  const ref = useRef(null);
  const isEvent = id?.startsWith('EV-');
  const rec = id ? (isEvent ? data.events?.find((e) => e.event_id === id) : data.figures?.find((f) => f.figure_id === id)) : null;

  useEffect(() => {
    const dlg = ref.current;
    if (id && !dlg.open) dlg.showModal();
    if (!id && dlg.open) dlg.close();
  }, [id]);

  const metric = rec && !isEvent ? (t(`fig_${rec.metric}`) === `fig_${rec.metric}` ? rec.metric.replace(/_/g, ' ') : t(`fig_${rec.metric}`)) : null;
  return (
    <dialog ref={ref} className="drawer" aria-labelledby="evidence-title" onClose={onClose} onClick={(ev) => { if (ev.target === ref.current) ref.current.close(); }}>
      {id && (
        <div className="drawer-body">
          <header className="drawer-head">
            <span className="tag mono">{id}</span>
            <span className="topbar-spacer" />
            <button type="button" className="icon-btn" onClick={() => ref.current.close()} aria-label={t('closeDrawer')}><X size={15} aria-hidden /></button>
          </header>
          {!rec ? <p id="evidence-title" className="small">{t('evidenceNotFound', { id })}</p> : (
            <>
              <h2 id="evidence-title" className="drawer-title">
                {isEvent
                  ? <><Actor name={rec.actor} />{rec.target && rec.target !== 'market' && <span className="muted"> → <Actor name={rec.target} /></span>}</>
                  : <><Actor name={rec.subject} /> · {metric}{rec.detail ? ` · ${rec.detail}` : ''}</>}
              </h2>
              {isEvent ? (
                <>
                  <p className="drawer-summary">{pick(rec, 'summary')}</p>
                  <div className="action-meta">
                    <span className="tnum muted">{rec.event_date}</span>
                    <SignalTag value={rec.signal} />
                    <span className="tag">{t(`at_${rec.action_type}`)}</span>
                    <span className={`tag rel-${rec.relevance}`}>{t(`rel_${rec.relevance}`)}</span>
                  </div>
                </>
              ) : (
                <dl className="action-facts">
                  <div><dt>{t('figSubject')}</dt><dd><Actor name={rec.subject} /></dd></div>
                  <div><dt>{t('figMetric')}</dt><dd>{metric}{rec.detail ? ` · ${rec.detail}` : ''}</dd></div>
                  <div><dt>{t('figPeriod')}</dt><dd className="tnum">{rec.period}</dd></div>
                  <div><dt>{t('figValue')}</dt><dd className="tnum"><strong>{figureValue(rec)}</strong></dd></div>
                </dl>
              )}
              <section className="drawer-sec">
                <h3 className="subhead">{t('sourceLabel')}</h3>
                <p className="small">
                  {rec.source_url ? <a href={rec.source_url} target="_blank" rel="noreferrer">{rec.source_name} <ExternalLink size={11} aria-hidden /></a> : rec.source_name}
                  {rec.source_tier && <span className="muted"> · {t('tierN', { n: rec.source_tier })}</span>}
                </p>
                {!rec.checked_by && <p className="small"><Unverified /></p>}
                {(detail || review.available) && rec.checked_by && <p className="small muted">{t('checkedByOn', { who: rec.checked_by, date: rec.checked_date ?? '—' })}</p>}
                {isEvent && <p className="small"><a href={`#/harbor/move-${id}`} onClick={() => ref.current.close()}>{t('openInHarbor')}</a></p>}
              </section>
            </>
          )}
        </div>
      )}
    </dialog>
  );
}

/** Holds which record is open, so any evidence id on any page can open it. */
export function EvidenceProvider({ children }) {
  const [id, setId] = useState(null);
  const open = useCallback((next) => setId(next), []);
  const value = useMemo(() => ({ open }), [open]);
  return (
    <EvidenceContext.Provider value={value}>
      {children}
      <EvidencePanel id={id} onClose={() => setId(null)} />
    </EvidenceContext.Provider>
  );
}
