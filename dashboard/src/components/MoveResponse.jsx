import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { PLATFORMS, suggestedResponse } from '../lib/model.js';
import { ResponseChip } from './ui.jsx';

/**
 * ETtoday's response to a platform or rival move: as chosen in a weekly brief or, failing that, suggested by the
 * §2.3 rules. Nothing for ETtoday's own moves. Chosen and suggested are always worded apart: people choose in a
 * brief, the rules only suggest.
 */
export function MoveResponse({ e, chosen, explain = false, bare = false }) {
  const { t, detail } = useI18n();
  const { data } = useDash();
  if (e.actor === 'ETtoday') return null;
  const suggested = !chosen ? suggestedResponse(e, data.verdicts) : null;

  return (
    <div className={bare ? 'flex flex-col gap-1.5' : 'feed-response flex flex-col gap-1.5'}>
      <h3 className="text-label font-semibold text-ink-2">{t('likelyResponse')}</h3>
      {chosen ? (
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
