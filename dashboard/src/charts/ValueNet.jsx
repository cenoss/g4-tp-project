import { useMemo } from 'react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { usePanels } from '../panels/context.js';
import { outletBoard, verdictBoard } from '../lib/model.js';
import { RATING_RANK, figuresOf } from '../lib/viz.js';
import { ChartCard, DraftTag, MonitorTag, Rating, VerdictBadge, figureValue } from '../components/ui.jsx';
import { PlatformName } from '../components/PlatformLogo.jsx';

const byRating = (key) => (a, b) => (RATING_RANK[b.current[key]] ?? 0) - (RATING_RANK[a.current[key]] ?? 0) || a.platform.localeCompare(b.platform);
const latest = (rows) => [...rows].sort((a, b) => String(a.period).localeCompare(String(b.period))).at(-1) ?? null;

/**
 * V0 Value Net (Brandenburger and Nalebuff): ETtoday at the centre; customers above, suppliers below, competitors on
 * the left, complementors on the right. Each platform sits on both sides, placed by the two ratings people gave it
 * (cooperation value: what it adds; competition pressure: what it takes). Rival outlets are competitors, with their
 * monitoring priority. Customers show ETtoday's verified reader figures. Nothing here is computed beyond the ratings,
 * and a side with no verified records says so.
 */
export function V0ValueNet() {
  const { t, actor } = useI18n();
  const { data, errors } = useDash();
  const { open } = usePanels();
  const board = useMemo(() => verdictBoard(data.verdicts ?? []), [data.verdicts]);
  const rivals = useMemo(() => outletBoard(data.outlets ?? []).filter((o) => !o.self), [data.outlets]);
  const verifiedFigures = (data.figures ?? []).filter((f) => f.checked_by);
  const use = latest(figuresOf(verifiedFigures, 'weekly_use_pct', 'ETtoday'));
  const trust = latest(figuresOf(verifiedFigures, 'trust_pct', 'ETtoday'));
  const complementors = [...board].sort(byRating('cooperation_value'));
  const competitors = [...board].sort(byRating('competition_pressure'));

  const rated = (key) => (p) => RATING_RANK[p.current[key]] > 0;
  const summary = board.length ? t('sumV0', {
    coop: complementors.filter(rated('cooperation_value')).map((p) => `${actor(p.platform)} (${t(`r_${p.current.cooperation_value}`)})`).join(', ') || '—',
    comp: competitors.filter(rated('competition_pressure')).map((p) => `${actor(p.platform)} (${t(`r_${p.current.competition_pressure}`)})`).join(', ') || '—',
    rivals: rivals.map((o) => actor(o.outlet)).join(', ') || '—',
  }) : '';

  const Chip = ({ name, children }) => (
    <li>
      <button type="button" className="vn-chip" onClick={() => open('actor', name)}>
        <span className="vn-chip-name"><PlatformName name={name} label={actor(name)} /></span>
        <span className="vn-chip-meta">{children}</span>
      </button>
    </li>
  );
  const Side = ({ area, title, sub, children }) => (
    <section className={`vn-side vn-${area}`} aria-label={title}>
      <h4 className="text-label font-semibold text-ink">{title}</h4>
      <p className="text-label text-muted">{sub}</p>
      {children}
    </section>
  );
  const none = <p className="text-label text-muted">{t('vnNotTracked')}</p>;

  const tableRows = [
    ...complementors.map((p) => ({ actor: p.platform, side: t('vnComplementors'), measure: t('cooperation_value'), value: t(`r_${p.current.cooperation_value}`) })),
    ...competitors.map((p) => ({ actor: p.platform, side: t('vnCompetitors'), measure: t('competition_pressure'), value: t(`r_${p.current.competition_pressure}`) })),
    ...rivals.map((o) => ({ actor: o.outlet, side: t('vnCompetitors'), measure: t('monitoring_priority'), value: t(`m_${o.current.monitoring_priority ?? 'null'}`) })),
    ...[use, trust].filter(Boolean).map((f) => ({ actor: 'ETtoday', side: t('vnCustomers'), measure: t(`fig_${f.metric}`), value: `${figureValue(f)} (${f.period})` })),
  ];

  return (
    <ChartCard
      id="V0" title={t('V0')} question={t('V0q')} plot={false} roleDesc={t('roleList')} summary={summary}
      source="verdicts.json · outlets.json · figures.csv" asOf={board.map((p) => p.current.rated_date).sort().at(-1)}
      error={errors.verdicts && 'verdicts.json'} empty={!board.length && !rivals.length}
      note={t('vnNote')}
      table={{
        columns: [
          { key: 'actor', label: t('actor'), format: (v) => actor(v) },
          { key: 'side', label: t('vnSide') },
          { key: 'measure', label: t('vnMeasure') },
          { key: 'value', label: t('vnValue') },
        ],
        rows: tableRows,
      }}
    >
      <div className="value-net">
        <Side area="customers" title={t('vnCustomers')} sub={t('vnCustomersSub')}>
          {use || trust ? (
            <ul className="vn-list">
              <li className="vn-fact"><strong>{t('vnReaders')}</strong>
                {use && <span>{t('vnWeeklyUse', { v: figureValue(use), p: use.period })}</span>}
                {trust && <span>{t('vnTrust', { v: figureValue(trust), p: trust.period })}</span>}
              </li>
            </ul>
          ) : none}
        </Side>

        <Side area="competitors" title={t('vnCompetitors')} sub={t('vnCompetitorsSub')}>
          <h5 className="vn-group">{t('vnPlatforms')}</h5>
          {competitors.length ? (
            <ul className="vn-list">
              {competitors.map((p) => <Chip key={p.platform} name={p.platform}><Rating value={p.current.competition_pressure} tone="rival" inline label={t('competition_pressure')} /><DraftTag status={p.current.status} /></Chip>)}
            </ul>
          ) : none}
          <h5 className="vn-group">{t('vnRivalOutlets')}</h5>
          {rivals.length ? (
            <ul className="vn-list">
              {rivals.map((o) => <Chip key={o.outlet} name={o.outlet}><MonitorTag value={o.current.monitoring_priority} /><DraftTag status={o.current.status} /></Chip>)}
            </ul>
          ) : none}
        </Side>

        <div className="vn-centre">
          <strong className="vn-self"><PlatformName name="ETtoday" label={actor('ETtoday')} /></strong>
          {board.length > 0 && (
            <div className="flex flex-col gap-1.5 items-center">
              <p className="text-label text-ink-2 text-center">{t('vnBoth')}</p>
              <ul className="flex flex-wrap justify-center gap-1.5 list-none m-0 p-0">
                {board.map((p) => <li key={p.platform} className="inline-flex items-center gap-1 text-label"><span>{actor(p.platform)}</span><VerdictBadge verdict={p.current.verdict} size="sm" /></li>)}
              </ul>
            </div>
          )}
        </div>

        <Side area="complementors" title={t('vnComplementors')} sub={t('vnComplementorsSub')}>
          <h5 className="vn-group">{t('vnPlatforms')}</h5>
          {complementors.length ? (
            <ul className="vn-list">
              {complementors.map((p) => <Chip key={p.platform} name={p.platform}><Rating value={p.current.cooperation_value} tone="partner" inline label={t('cooperation_value')} /><DraftTag status={p.current.status} /></Chip>)}
            </ul>
          ) : none}
        </Side>

        <Side area="suppliers" title={t('vnSuppliers')} sub={t('vnSuppliersSub')}>{none}</Side>
      </div>
    </ChartCard>
  );
}
