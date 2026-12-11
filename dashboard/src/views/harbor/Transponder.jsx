import { History } from 'lucide-react';
import { cx } from '../../lib/cx.js';
import { useI18n } from '../../lib/i18n.jsx';
import { useDash } from '../../lib/dash.js';
import { Alert, Callout, Card, Disclosure, DraftTag, FileError, Header, Rating, State, Tag, ToggleButton, VerdictBadge } from '../../components/ui.jsx';
import { Actor } from '../../components/PlatformLogo.jsx';
import { ReviewActions } from '../../review/slots.jsx';
import { RejectedTag } from '../../components/ui.jsx';

/**
 * One platform on the Transponder, compact. The card itself is not a control: the platform name opens the Actor panel
 * and the focus toggle narrows Harbor to it. `focused` shows as an ink outline.
 */
export function VerdictCard({ p, focused = false, onFocus }) {
  const { t, pick, actor } = useI18n();
  const { current, previous, mismatch } = p;
  const changed = previous && previous.verdict !== current.verdict;
  return (
    <Card
      as="article" variant="tile" accent={current.verdict} id={`verdict-${p.platform}`}
      className={cx('flex flex-col gap-2', focused && 'outline outline-2 -outline-offset-2 outline-ink')}
      aria-label={`${actor(p.platform)}: ${t(`v_${current.verdict}`)}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="text-body font-semibold"><Actor name={p.platform} /></span>
        <VerdictBadge verdict={current.verdict} size="sm" />
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Rating label={t('cooperation_value')} value={current.cooperation_value} tone="partner" inline showLabel />
        <Rating label={t('competition_pressure')} value={current.competition_pressure} tone="rival" inline showLabel />
        <DraftTag status={current.status} />
        {current.status === 'rejected' && <RejectedTag record={current} />}
      </div>
      <p className="desc text-meta text-ink-2 line-clamp-2" title={pick(current, 'reason')}>{pick(current, 'reason')}</p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        {changed
          ? <Callout icon={History}>{t('changedFromOn', { v: t(`v_${previous.verdict}`), date: current.rated_date })}</Callout>
          : <span className="text-label text-muted">{t('ratedByPeople', { date: current.rated_date })}</span>}
        {onFocus && (
          <ToggleButton pressed={focused} onClick={onFocus} aria-label={focused ? t('clearFocus') : t('focusHarborOn', { who: actor(p.platform) })} title={focused ? t('clearFocus') : t('focusHarborOn', { who: actor(p.platform) })}>
            {focused ? t('clearFocus') : t('focusOnShort')}
          </ToggleButton>
        )}
      </div>
      {mismatch && <Alert>{t('integrity')}</Alert>}
      <ReviewActions id={`verdict:${p.platform}:${current.rated_date}`} record={current} />
    </Card>
  );
}

export function HowVerdict() {
  const { t } = useI18n();
  const rows = [
    ['cmpCoopHigher', 'partner'], ['cmpCompHigher', 'rival'], ['cmpEqual', 'both'], ['cmpBothLow', 'low_priority'], ['cmpInsufficient', 'none'],
  ];
  return (
    <Disclosure summary={t('howVerdict')}>
      <p>{t('howVerdictBody')}</p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label={t('howVerdict')}>
        <table className="data">
          <thead><tr><th scope="col">{t('comparison')}</th><th scope="col">{t('verdict')}</th><th scope="col">{t('meaning')}</th></tr></thead>
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={v}><td className="wrap">{t(k)}</td><td><VerdictBadge verdict={v} size="sm" /></td><td className="wrap">{t(`vm_${v}`)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </Disclosure>
  );
}

/** Transponder: a compact full-width row of the four platform verdicts. */
export function Transponder({ board, inReview, player, onFocus }) {
  const { t } = useI18n();
  const { errors } = useDash();
  return (
    <section aria-labelledby="platforms-title" id="platforms">
      <Header
        level={2} id="platforms-title" title={t('verdictBoard')} sub={t('eyebrowPlatforms')} desc={t('verdictBoardSub')}
        meta={inReview > 0 ? <Tag>{t('stillInReview', { n: inReview })}</Tag> : null}
        action={<a className="text-link text-meta font-medium" href="#/analytics/V1">V1 →</a>}
      />
      {errors.verdicts ? <FileError file="verdicts.json" /> : board.length === 0 ? <State kind="empty">{t('noData')}</State> : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {board.map((p) => <VerdictCard key={p.platform} p={p} focused={player === p.platform} onFocus={() => onFocus(player === p.platform ? null : p.platform)} />)}
        </div>
      )}
    </section>
  );
}
