import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Anchor, BarChart3, CalendarRange, Film, Keyboard, Languages, Lighthouse, Menu, Moon, Network, NotebookText, PanelLeftClose, PanelLeftOpen, RadioTower, Search, Sun, Users, X } from 'lucide-react';
import { I18nProvider, useI18n } from './lib/i18n.jsx';
import { SAMPLE_MODE, useDashboardData } from './lib/data.js';
import { useChartTokens, useTheme } from './lib/theme.js';
import { DashContext } from './lib/dash.js';
import { ROOM_TABS } from './lib/roomNav.js';
import { buildHash, navigate, useRoute } from './lib/route.js';
import { useActiveSection } from './lib/spy.js';
import Harbor from './views/Harbor.jsx';
import Analytics, { ANALYTICS_SECTIONS } from './views/Analytics.jsx';
import WatchBrief from './views/WatchBrief.jsx';
import VideoOverview from './views/VideoOverview.jsx';
import Team from './views/Team.jsx';
import { AiDisclosure } from './components/AiDisclosure.jsx';
import { SiteFooter } from './components/SiteFooter.jsx';
import { TrackingProvider } from './lib/tracking.jsx';
import { WatchProvider } from './lib/watchContext.jsx';
import { PanelProvider } from './panels/PanelProvider.jsx';
import { PanelHost } from './panels/PanelHost.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { CommandPalette } from './components/CommandPalette.jsx';
import { ShortcutSheet, useGlobalKeys, useSingleKey } from './components/Shortcuts.jsx';
import { Button, Notice, Segmented, State } from './components/ui.jsx';
import { hideRejected } from './lib/visibility.js';
import { REVIEW_API, ROOM_ENABLED } from './review/gateConfig.js';
import { rememberReturn, useUnlocked } from './review/gateStore.js';

// Pages inside the dashboard's frame.
// The Architecture page carries its own 3D map and stack data, so it loads on first visit, not with the site.
const Architecture = lazy(() => import('./views/Architecture.jsx'));
const Appendices = lazy(() => import('./views/Appendices.jsx'));
const ROUTES = { harbor: Harbor, watch: WatchBrief, analytics: Analytics, video: VideoOverview, team: Team, architecture: Architecture, appendices: Appendices };
// Old links keep working: #/brief was the executive brief before it became Harbor.
const ALIASES = { brief: 'harbor' };
// The analysts' control room (#/review) has its own frame. It exists only when the build had an access code
// (REVIEW_ACCESS_CODE); without one the route falls back to Harbor and the room's code is not loaded.
// __REVIEW_GATE__ is a build-time constant (vite.config.js), used directly so the bundler drops the room's chunk when it is null.
// eslint-disable-next-line no-undef
const ControlRoom = typeof __REVIEW_GATE__ === 'string' ? lazy(() => import('./review/ControlRoom.jsx')) : null;
// The old dev pages #/runs and #/inbox now live in the room.
const ROOM_ALIASES = { runs: 'runs', inbox: 'h2' };

const NAV = [
  { group: 'navGroupWatch', items: [
    { view: 'harbor', icon: Anchor, label: 'navHarbor', sub: 'harborSub' },
    { view: 'watch', icon: CalendarRange, label: 'navWatch', sub: 'navWatchSub' },
  ] },
  { group: 'navGroupAnalysis', items: [{ view: 'analytics', icon: BarChart3, label: 'navAnalytics', sub: 'analyticsShort', children: true }] },
  { group: 'navGroupMedia', items: [{ view: 'video', icon: Film, label: 'navVideo' }] },
  { group: 'navGroupAbout', items: [{ view: 'team', icon: Users, label: 'navTeam' }, { view: 'architecture', icon: Network, label: 'navArchitecture' }, { view: 'appendices', icon: NotebookText, label: 'navAppendices' }] },
];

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

function Brand() {
  const { t } = useI18n();
  return (
    <div className="brand">
      <div className="brand-mark" aria-hidden><Lighthouse size={26} strokeWidth={1.75} /></div>
      <div className="brand-name">{t('appName')}</div>
    </div>
  );
}

/** The menu entries, shared by the sidebar and the small-screen sheet. */
function NavLinks({ route, onGo }) {
  const { t } = useI18n();
  const unlocked = useUnlocked();
  const active = useActiveSection();
  return (
    <nav className="nav" aria-label={t('menu')}>
      {NAV.map((g) => (
        <div key={g.group} className="flex flex-col gap-0.5">
          <span className="nav-label">{t(g.group)}</span>
          {g.items.map((it) => (
            <div key={it.view} className="contents">
              <a href={buildHash(it.view)} onClick={onGo} aria-current={route.view === it.view && !(it.children && route.section) ? 'page' : undefined}>
                <it.icon size={17} aria-hidden />
                <span className="nav-text"><span>{t(it.label)}</span>{it.sub && <span className="nav-sub">{t(it.sub)}</span>}</span>
              </a>
              {it.children && (
                <div className="sub flex flex-col gap-0.5">
                  {ANALYTICS_SECTIONS.map(([id, key]) => (
                    <a key={id} href={buildHash('analytics', id)} onClick={onGo} aria-current={route.view === 'analytics' && (active === id || route.section === id) ? 'location' : undefined}>{t(key)}</a>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      ))}
      {ROOM_ENABLED && unlocked && (
        <div className="flex flex-col gap-0.5">
          <span className="nav-label">{t('navGroupAnalysts')}</span>
          <a href={buildHash('review')} onClick={onGo}><RadioTower size={17} aria-hidden /><span className="nav-text">{t('navRoom')}</span></a>
        </div>
      )}
    </nav>
  );
}

function Display({ theme, setTheme }) {
  const { t, lang, setLang } = useI18n();
  return (
    <>
      <Segmented
        label={t('language')} icon={Languages} value={lang} onChange={setLang}
        options={[{ value: 'zh', label: '中', ariaLabel: '中文' }, { value: 'en', label: 'EN', ariaLabel: 'English' }]}
      />
      <Segmented
        label={t('theme')} value={theme} onChange={setTheme}
        options={[
          { value: 'light', icon: <Sun size={15} aria-hidden />, ariaLabel: t('light'), title: t('light') },
          { value: 'dark', icon: <Moon size={15} aria-hidden />, ariaLabel: t('dark'), title: t('dark') },
        ]}
      />
    </>
  );
}

/** Below 1280 px the menu is a sheet from the left (a modal dialog: focus trap, Esc, backdrop). Language and theme live here under 640 px. */
function NavSheet({ open, setOpen, route, theme, setTheme }) {
  const { t } = useI18n();
  const ref = useRef(null);
  useEffect(() => {
    const dlg = ref.current;
    if (open && !dlg.open) dlg.showModal();
    if (!open && dlg.open) dlg.close();
  }, [open]);
  return (
    <dialog ref={ref} className="drawer drawer-left no-print" aria-label={t('menu')} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === ref.current) setOpen(false); }}>
      <div className="flex flex-col gap-2 p-3 min-h-full">
        <div className="flex items-center justify-between"><Brand /><Button variant="ghost" iconOnly onClick={() => setOpen(false)} aria-label={t('closeDrawer')}><X size={16} aria-hidden /></Button></div>
        <NavLinks route={route} onGo={() => setOpen(false)} />
        <div className="sm:hidden mt-4 flex flex-col gap-2 px-1">
          <span className="nav-label !px-0">{t('display')}</span>
          <div className="flex flex-wrap gap-2"><Display theme={theme} setTheme={setTheme} /></div>
        </div>
      </div>
    </dialog>
  );
}

function Shell() {
  const { t, lang, detail, setDetail } = useI18n();
  const route = useRoute();
  const [sidebarOpen, setSidebarOpen] = useSidebar();
  const [sheet, setSheet] = useState(false);
  const [palette, setPalette] = useState(false);
  const [keys, setKeys] = useState(false);
  const [singleKey, setSingleKey] = useSingleKey();
  // Printing shows every disclosure open (the CSS does the same where the browser supports ::details-content), then restores them.
  useEffect(() => {
    const opened = [];
    const before = () => document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; opened.push(d); });
    const after = () => { opened.splice(0).forEach((d) => { d.open = false; }); };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => { window.removeEventListener('beforeprint', before); window.removeEventListener('afterprint', after); };
  }, []);
  const inRoom = ROOM_ENABLED && route.view === 'review';
  useGlobalKeys({ openSearch: () => setPalette(true), openSheet: () => setKeys(true), singleKey, toggleDetail: () => setDetail(!detail), inRoom });
  // Theme effect is declared before token reading so tokens resolve against the new theme.
  const [theme, setTheme] = useTheme();
  const tokens = useChartTokens(theme);
  // The control room reads live from the review API when the build has one; the management pages read the published files.
  const { status, manifest, data: allData, errors, reload, attemptedAt } = useDashboardData(inRoom && REVIEW_API && !SAMPLE_MODE ? `${REVIEW_API}/api/data/` : null);
  // Summary mode hides rejected items; Detail mode shows them with the reviewer's reason.
  const data = useMemo(() => (detail ? allData : hideRejected(allData)), [allData, detail]);

  const view = inRoom ? 'review' : ROUTES[ALIASES[route.view] ?? route.view] ? (ALIASES[route.view] ?? route.view) : 'harbor';
  const View = ROUTES[view];

  // The sample is a fictional data set, reached only at ?data=sample; real data is the default.
  const isSample = SAMPLE_MODE || manifest?.sample === true;
  const ctx = useMemo(() => ({ data, allData, errors, manifest, tokens, theme, isSample, reload, status, attemptedAt }), [data, allData, errors, manifest, tokens, theme, isSample, reload, status, attemptedAt]);

  // A new page starts at the top (or at its linked section); filters, panels and other query changes leave the scroll alone.
  const first = useRef(true);
  useEffect(() => {
    if (status !== 'ready') return;
    const target = route.section ? document.getElementById(route.section) : null;
    if (target) target.scrollIntoView({ block: 'start' });
    else window.scrollTo(0, 0);
    // After a page change focus goes to the page title so keyboard and screen-reader users start there.
    if (!first.current) {
      const h1 = document.querySelector('main h1');
      if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
    }
    first.current = false;
  }, [status, view, route.section]);

  // The tab title follows the page.
  useEffect(() => {
    const label = { harbor: 'navHarbor', watch: 'navWatch', analytics: 'navAnalytics', video: 'navVideo', team: 'navTeam', architecture: 'navArchitecture', review: 'navRoom' }[view];
    document.title = label ? `${t(label)} · ${t('appName')}` : t('appName');
  }, [view, lang, t]);

  // An old #/brief link is rewritten to #/harbor.
  useEffect(() => { if (ALIASES[route.view]) navigate(buildHash(ALIASES[route.view], route.section, route.query), { replace: true }); }, [route.view]); // eslint-disable-line react-hooks/exhaustive-deps
  // #/runs and #/inbox move into the room; #/review without a room (no access code at build) goes to Harbor. Both replace.
  useEffect(() => {
    if (ROOM_ALIASES[route.view]) navigate(ROOM_ENABLED ? buildHash('review', ROOM_ALIASES[route.view]) : buildHash('harbor'), { replace: true });
    else if (route.view === 'review' && !ROOM_ENABLED) navigate(buildHash('harbor'), { replace: true });
  }, [route.view]);
  // The room's "Main page" link returns to the management page the analyst came from.
  const lastHash = useRef(window.location.hash);
  useEffect(() => {
    const prev = lastHash.current;
    if (inRoom && prev && !prev.startsWith('#/review')) rememberReturn(prev);
    lastHash.current = window.location.hash;
  }, [inRoom, route]);

  const toMain = (e) => { e.preventDefault(); const m = document.getElementById('main'); if (m) { m.tabIndex = -1; m.focus(); m.scrollIntoView(); } };

  return (
    <DashContext.Provider value={ctx}>
      <ToastProvider>
          <TrackingProvider>
            <WatchProvider>
              <PanelProvider>
                <a href="#main" className="btn btn-primary btn-md skip-link" onClick={toMain}>{t('skipToContent')}</a>
                {inRoom ? (
                  <Suspense fallback={<div className="p-6"><State kind="loading">{t('loading')}</State></div>}>
                    <ControlRoom display={<Display theme={theme} setTheme={setTheme} />} onOpenSheet={() => setKeys(true)} />
                  </Suspense>
                ) : (
                <div className="shell" data-mode={detail ? 'detail' : 'summary'} data-sidebar={sidebarOpen ? 'shown' : 'hidden'}>
                  <aside className="sidebar no-print" id="sidebar" aria-label={t('menu')} inert={!sidebarOpen}>
                    <Brand />
                    <NavLinks route={route} />
                  </aside>

                  <div className="min-w-0">
                    <header className="topbar no-print">
                      <Button
                        variant="ghost" iconOnly className="hidden xl:inline-flex" aria-controls="sidebar" aria-expanded={sidebarOpen}
                        onClick={() => setSidebarOpen(!sidebarOpen)} title={t(sidebarOpen ? 'hideMenu' : 'showMenu')} aria-label={t(sidebarOpen ? 'hideMenu' : 'showMenu')}
                      >
                        {sidebarOpen ? <PanelLeftClose size={16} aria-hidden /> : <PanelLeftOpen size={16} aria-hidden />}
                      </Button>
                      <Button variant="ghost" iconOnly className="xl:hidden" onClick={() => setSheet(true)} aria-label={t('menu')} title={t('menu')}><Menu size={16} aria-hidden /></Button>
                      <nav className="topnav" aria-label={t('menu')}>
                        {NAV.flatMap((g) => g.items).map((it) => (
                          <a key={it.view} href={buildHash(it.view)} aria-current={view === it.view ? 'page' : undefined}>{t(it.label)}</a>
                        ))}
                      </nav>
                      <span className="flex-1" />
                      <Button variant="secondary" onClick={() => setPalette(true)} aria-label={t('search')} title={`${t('search')} (Ctrl K)`} className="max-sm:w-9 max-sm:px-0">
                        <Search size={15} aria-hidden /><span className="max-sm:sr-only">{t('search')}</span><kbd className="kbd max-lg:hidden" aria-hidden>/</kbd>
                      </Button>
                      <Button variant="ghost" iconOnly className="max-sm:hidden" onClick={() => setKeys(true)} aria-label={t('shortcuts')} title={`${t('shortcuts')} (?)`}><Keyboard size={16} aria-hidden /></Button>
                      <Segmented
                        label={t('modeLabel')} value={detail ? 'detail' : 'summary'} onChange={(v) => setDetail(v === 'detail')}
                        options={[{ value: 'summary', label: t('modeSummary') }, { value: 'detail', label: t('modeDetail') }]}
                      />
                      <div className="hidden sm:flex items-center gap-2"><Display theme={theme} setTheme={setTheme} /></div>
                    </header>

                    <main className="content" id="main" tabIndex={-1}>
                      {isSample && status === 'ready' && <Notice>{t('sampleBanner')}</Notice>}
                      {status === 'loading' ? <State kind="loading">{t('loading')}</State> : <Suspense fallback={<State kind="loading">{t('loading')}</State>}><View /></Suspense>}
                    </main>
                    <SiteFooter />
                  </div>
                </div>
                )}
                <NavSheet open={sheet} setOpen={setSheet} route={{ ...route, view }} theme={theme} setTheme={setTheme} />
                <PanelHost />
                {!inRoom && <AiDisclosure />}
                <CommandPalette open={palette} setOpen={setPalette} />
                <ShortcutSheet open={keys} setOpen={setKeys} singleKey={singleKey} setSingleKey={setSingleKey} extraSections={inRoom ? roomShortcuts(t) : undefined} />
              </PanelProvider>
            </WatchProvider>
          </TrackingProvider>
      </ToastProvider>
    </DashContext.Provider>
  );
}

/** The room's part of the shortcut sheet (04 §7.3 key map). */
function roomShortcuts(t) {
  return [
    { title: t('keysRoomQueue'), rows: [[['↑', '↓'], t('keysMove')], [['j', 'k'], t('keysMove')], [['Home', 'End'], t('keysFirstLast')], [['Enter'], t('keysToDock')], [['a'], t('approve')], [['c'], t('requestChanges')], [['r'], t('reject')], [['m'], t('myWork')], [['/'], t('queueFilter')], [['Esc'], t('keysBackToRow')]] },
    { title: t('keysRoomForms'), rows: [[['⌘/Ctrl', 'Enter'], t('keysSubmitNote')], [['Esc'], t('cancel')]] },
    { title: t('keysRoomInbox'), rows: [[['↑', '↓'], t('keysMove')], [['y'], t('keep')], [['n'], t('drop')], [['u'], t('keysUndecided')], [['e'], t('keysEditRow')], [['⌘/Ctrl', 'S'], t('saveChoices')]] },
    { title: t('keysRoomSingle'), rows: ROOM_TABS.map((s, i) => [[String(i + 1)], t(s.key)]) },
  ];
}

export default function App() {
  return (
    <I18nProvider>
      <Shell />
    </I18nProvider>
  );
}
