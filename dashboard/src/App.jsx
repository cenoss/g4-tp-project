import { useEffect, useMemo, useRef, useState } from 'react';
import { Anchor, BarChart3, CalendarRange, Film, Inbox, Languages, Lighthouse, Moon, PanelLeftClose, PanelLeftOpen, Play, Sun, Info } from 'lucide-react';
import { I18nProvider, useI18n } from './lib/i18n.jsx';
import { SAMPLE_MODE, useDashboardData } from './lib/data.js';
import { useChartTokens, useTheme } from './lib/theme.js';
import { DashContext } from './lib/dash.js';
import Harbor from './views/Harbor.jsx';
import Analytics from './views/Analytics.jsx';
import WatchBrief from './views/WatchBrief.jsx';
import VideoOverview from './views/VideoOverview.jsx';
import { EvidenceProvider } from './components/EvidenceDialog.jsx';
import { hideRejected } from './lib/visibility.js';
import { useReview } from './review/context.js';
import { InboxPage, ReviewBar, ReviewGate, RunsPage } from './review/slots.jsx';

// Pages inside the dashboard's frame.
// The Runs page exists only in the dev preview, and shows only while review mode is on.
const ROUTES = { harbor: Harbor, watch: WatchBrief, analytics: Analytics, video: VideoOverview, ...(import.meta.env.DEV ? { runs: RunsPage, inbox: InboxPage } : {}) };
// Old links keep working: #/brief was the executive brief before it became Harbor.
const ALIASES = { brief: 'harbor' };

// Hash routing keeps views deep-linkable on any static host. Format: #/view or #/view/section.
function useHashRoute() {
  const parse = () => {
    const [, raw = 'harbor', section] = window.location.hash.split('/');
    const view = ALIASES[raw] ?? raw;
    return { view: ROUTES[view] ? view : 'harbor', section };
  };
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const onHash = () => setRoute(parse());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  return route;
}

// The side menu can be hidden for more room; the choice is kept in this browser.
const SIDEBAR_KEY = 'psd.sidebar';
function useSidebar() {
  const [open, setOpen] = useState(() => {
    try { return localStorage.getItem(SIDEBAR_KEY) !== 'hidden'; } catch { return true; }
  });
  useEffect(() => {
    try { localStorage.setItem(SIDEBAR_KEY, open ? 'shown' : 'hidden'); } catch { /* storage unavailable */ }
  }, [open]);
  return [open, setOpen];
}

function Shell({ route }) {
  const { t, lang, setLang, detail, setDetail } = useI18n();
  const [sidebarOpen, setSidebarOpen] = useSidebar();
  // Theme effect is declared before token reading so tokens resolve against the new theme.
  const [theme, setTheme] = useTheme();
  const tokens = useChartTokens(theme);
  const { status, manifest, data: allData, errors, reload } = useDashboardData();
  // Summary mode hides rejected items; Detail mode shows them with the reviewer's reason.
  const data = useMemo(() => (detail ? allData : hideRejected(allData)), [allData, detail]);
  const View = ROUTES[route.view];

  // The sample is a fictional data set, reached only at ?data=sample; real data is the default.
  const isSample = SAMPLE_MODE || manifest?.sample === true;
  const ctx = useMemo(() => ({ data, errors, manifest, tokens, theme, isSample }), [data, errors, manifest, tokens, theme, isSample]);

  // Scroll to the linked section, or to the top on a new page. A move drawer (#/harbor/move-…) is an
  // overlay: opening or closing it leaves the page where it was.
  const lastSection = useRef(route.section);
  useEffect(() => {
    const overlay = (s) => s?.startsWith('move-');
    const wasOverlay = overlay(lastSection.current);
    lastSection.current = route.section;
    if (status !== 'ready' || overlay(route.section)) return;
    if (route.section) document.getElementById(route.section)?.scrollIntoView({ block: 'start' });
    else if (!wasOverlay) window.scrollTo(0, 0);
  }, [status, route.view, route.section]);


  return (
    <DashContext.Provider value={ctx}>
      <ReviewGate reload={reload}>
      <EvidenceProvider>
      <div className="shell" data-mode={detail ? 'detail' : 'summary'} data-sidebar={sidebarOpen ? 'shown' : 'hidden'}>
        <aside className="sidebar" id="sidebar" aria-label="Primary" inert={!sidebarOpen}>
          <div className="brand">
            <div className="brand-mark" aria-hidden><Lighthouse size={30} strokeWidth={1.75} /></div>
            <div className="brand-name">{t('appName')}</div>
          </div>
          <nav className="nav">
            <span className="nav-label">{t('navGroupWatch')}</span>
            <a href="#/harbor" aria-current={route.view === 'harbor' ? 'page' : undefined}>
              <Anchor size={17} aria-hidden /> {t('navHarbor')}
            </a>
            <a href="#/watch" aria-current={route.view === 'watch' ? 'page' : undefined}>
              <CalendarRange size={17} aria-hidden /> {t('navWatch')}
            </a>
            <span className="nav-label">{t('navGroupAnalysis')}</span>
            <a href="#/analytics" aria-current={route.view === 'analytics' && !route.section ? 'page' : undefined}>
              <BarChart3 size={17} aria-hidden /> {t('navAnalytics')}
            </a>
            <RunsLink route={route} />
            <div className="sub">
              {[['verdicts', 'secVerdicts'], ['rivals', 'secRivals'], ['timeline', 'secTimeline'], ['alliances', 'secAlliances'], ['figures', 'secFigures']].map(([id, key]) => (
                <a key={id} href={`#/analytics/${id}`} aria-current={route.view === 'analytics' && route.section === id ? 'page' : undefined}>{t(key)}</a>
              ))}
            </div>
            <span className="nav-label">{t('navGroupMedia')}</span>
            <a href="#/video" aria-current={route.view === 'video' ? 'page' : undefined}>
              <Film size={17} aria-hidden /> {t('navVideo')}
            </a>
          </nav>
          <div className="sidebar-foot">
            {manifest && (
              <>
                <span className="foot-chip"><span className="sr-only">{t('version')}: </span><span className="mono">{manifest.version}</span></span>
                <span className="foot-run">{t('runDate')} <strong>{manifest.run_date}</strong></span>
              </>
            )}
          </div>
        </aside>

        <div className="main">
          <div className="toolbar">
            <button
              type="button" className="icon-btn sidebar-toggle" aria-controls="sidebar" aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen(!sidebarOpen)} title={t(sidebarOpen ? 'hideMenu' : 'showMenu')}
            >
              {sidebarOpen ? <PanelLeftClose size={16} aria-hidden /> : <PanelLeftOpen size={16} aria-hidden />}
              <span className="sr-only">{t(sidebarOpen ? 'hideMenu' : 'showMenu')}</span>
            </button>
            <ReviewBar />
            <div className="segmented" role="group" aria-label={t('modeLabel')}>
              <button type="button" aria-pressed={!detail} onClick={() => setDetail(false)}>{t('modeSummary')}</button>
              <button type="button" aria-pressed={detail} onClick={() => setDetail(true)}>{t('modeDetail')}</button>
            </div>
            <div className="segmented" role="group" aria-label={t('language')}>
              <Languages size={14} aria-hidden style={{ margin: '0 4px 0 6px', alignSelf: 'center', color: 'var(--muted)' }} />
              <button type="button" aria-pressed={lang === 'zh'} onClick={() => setLang('zh')}>中</button>
              <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
            </div>
            <div className="segmented" role="group" aria-label={t('theme')}>
              <button type="button" aria-pressed={theme === 'light'} onClick={() => setTheme('light')} aria-label={t('light')}><Sun size={15} aria-hidden /></button>
              <button type="button" aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')} aria-label={t('dark')}><Moon size={15} aria-hidden /></button>
            </div>
          </div>

          <main className="content" id="main">
            {isSample && status === 'ready' && (
              <div className="sample-banner" role="note">
                <Info size={16} aria-hidden />
                <span>{t('sampleBanner')}</span>
              </div>
            )}
            {status === 'loading' ? <div className="state">{t('loading')}</div> : <View section={route.section} />}
          </main>
        </div>
      </div>
      </EvidenceProvider>
      </ReviewGate>
    </DashContext.Provider>
  );
}

function RunsLink({ route }) {
  const { t } = useI18n();
  const review = useReview();
  if (!review.available) return null;
  return (
    <>
      <a href="#/runs" aria-current={route.view === 'runs' ? 'page' : undefined}>
        <Play size={17} aria-hidden /> {t('navRuns')}
      </a>
      <a href="#/inbox" aria-current={route.view === 'inbox' ? 'page' : undefined}>
        <Inbox size={17} aria-hidden /> {t('navInbox')}
      </a>
    </>
  );
}

export default function App() {
  const route = useHashRoute();
  return (
    <I18nProvider>
      <Shell route={route} />
    </I18nProvider>
  );
}
