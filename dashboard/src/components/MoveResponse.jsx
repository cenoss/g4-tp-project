import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { PLATFORMS, likelyResponders, suggestedResponse } from '../lib/model.js';
import { Rating, ResponseChip } from './ui.jsx';
import { Actor } from './PlatformLogo.jsx';

/**
 * The most likely response to a move. For a platform or rival move, ETtoday's response as chosen in a weekly
 * brief or, failing that, suggested by the §5.3 rules; for ETtoday's own move, the rival most likely to answer.
 * Chosen and suggested are always worded apart: people choose in a brief, the rules only suggest.
 */
export function MoveResponse({ e, chosen, explain = false, bare = false }) {
  const { t, detail } = useI18n();
  const { data } = useDash();
  const own = e.actor === 'ETtoday';
  const suggested = !chosen && !own ? suggestedResponse(e, data.verdicts) : null;
  const responders = own ? likelyResponders(data.outlets, e.event_date) : [];

  return (
    <div className={bare ? 'flex flex-col gap-1.5' : 'feed-response flex flex-col gap-1.5'}>
      <h3 className="text-label font-semibold text-ink-2">{own ? t('likelyResponder') : t('likelyResponse')}</h3>
      {own ? (
        responders.length ? (
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {responders.map((r) => (
              <span key={r.outlet} className="inline-flex items-center gap-2 text-meta"><strong className="font-semibold"><Actor name={r.outlet} /></strong><Rating value={r.likelihood} /></span>
            ))}
          </div>
        ) : <span className="text-meta text-muted">{t('r_insufficient_evidence')}</span>
      ) : chosen ? (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-meta">
          <ResponseChip value={chosen.response} />
          <span className="text-ink-2">{t(`respm_${chosen.response}`)}</span>
          <span className="text-muted">{t('chosenInBrief', { week: chosen.week })}</span>
        </div>
      ) : suggested ? (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-meta">
          <ResponseChip value={suggested} suggested />
          <span className="text-ink-2">{t(`respm_${suggested}`)}</span>
          <span className="text-muted">{t('suggestedNotAssessed')}{detail || explain ? ` · ${t('suggestionBasis')}` : ''}</span>
        </div>
      ) : (
        <span className="text-meta text-muted">{e.action_type === 'rules_policy' ? t('rulesResponse') : t(PLATFORMS.includes(e.actor) ? 'noSuggestionVerdict' : 'noSuggestion')}</span>
      )}
    </div>
  );
}
