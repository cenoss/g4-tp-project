import { useI18n } from '../lib/i18n.jsx';
import { V1VerdictGrid, V2CompetitorMatrix, V3Timeline, V4AllianceMap } from '../charts/FrameworkViews.jsx';
import { C1UseTrust, C2TrafficMix, C3YouTube, C4EmiPrice } from '../charts/FigureCharts.jsx';
import { HowVerdict } from './ExecutiveBrief.jsx';
import { Disclaimer } from '../components/ui.jsx';

/**
 * PRD §4.5: four framework views and four charts, in the order the frameworks are used (§4.3):
 * evaluate rivals, position, act. Sections: #/analytics/verdicts | rivals | timeline | alliances | figures,
 * and each visual is also addressable by its ID (#/analytics/V1 … C4).
 */
export default function Analytics() {
  const { t } = useI18n();
  return (
    <>
      <div className="page-head">
        <h1>{t('analyticsTitle')}</h1>
        <p>{t('analyticsSub')}</p>
      </div>

      <section className="section" id="verdicts" aria-labelledby="sec-a-verdicts">
        <div className="section-head"><h2 id="sec-a-verdicts">{t('secVerdicts')}</h2></div>
        <V1VerdictGrid />
        <HowVerdict />
      </section>

      <section className="section" id="rivals" aria-labelledby="sec-a-rivals">
        <div className="section-head"><h2 id="sec-a-rivals">{t('secRivals')}</h2></div>
        <V2CompetitorMatrix />
      </section>

      <section className="section" id="timeline" aria-labelledby="sec-a-timeline">
        <div className="section-head"><h2 id="sec-a-timeline">{t('secTimeline')}</h2></div>
        <V3Timeline />
      </section>

      <section className="section" id="alliances" aria-labelledby="sec-a-alliances">
        <div className="section-head"><h2 id="sec-a-alliances">{t('secAlliances')}</h2></div>
        <V4AllianceMap />
      </section>

      <section className="section" id="figures" aria-labelledby="sec-a-figures">
        <div className="section-head"><h2 id="sec-a-figures">{t('secFigures')}</h2></div>
        <div className="grid grid-2">
          <C1UseTrust />
          <C2TrafficMix />
          <C3YouTube />
          <C4EmiPrice />
        </div>
      </section>

      <Disclaimer>{t('outsideView')}</Disclaimer>
    </>
  );
}
