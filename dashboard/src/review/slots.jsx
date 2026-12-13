import { Suspense, lazy } from 'react';
import { ReviewContext, PUBLISHED, useReview } from './context.js';
import LocalOnly from './LocalOnly.jsx';

// The control room's write pieces live in ./write/ and are imported ONLY from here, ONLY in the dev preview.
// import.meta.env.DEV is false in a build, so the lazy imports below are removed: the published room is read-only and
// holds no code that can reach the review server. In dev, the slots fall back to the read-only pieces whenever the
// server is not reachable (A1), so no write control is ever rendered where writing is impossible.
const dev = import.meta.env.DEV;
const Provider = dev ? lazy(() => import('./write/ReviewProvider.jsx')) : null;
const SignInC = dev ? lazy(() => import('./write/SignIn.jsx')) : null;
const Decision = dev ? lazy(() => import('./write/DecisionPanel.jsx')) : null;
const Jobs = dev ? lazy(() => import('./write/DecisionPanel.jsx').then((m) => ({ default: m.ItemJobs }))) : null;
const Runs = dev ? lazy(() => import('./write/RunsView.jsx')) : null;
const Inbox = dev ? lazy(() => import('./write/InboxView.jsx')) : null;

export function RoomProvider({ children, ...props }) {
  return Provider
    ? <Suspense fallback={null}><Provider {...props}>{children}</Provider></Suspense>
    : <ReviewContext.Provider value={PUBLISHED}>{children}</ReviewContext.Provider>;
}

/** A write slot: the dev component when the server answers, else the read-only fallback (or nothing). */
const slot = (Comp, Fallback = null) => function Slot(props) {
  const r = useReview();
  if (!Comp || r.mode !== 'local' || r.roomState === 'A1') return Fallback ? <Fallback {...props} /> : null;
  return <Suspense fallback={null}><Comp {...props} /></Suspense>;
};

export const SignIn = slot(SignInC);
export const DecisionPanel = slot(Decision);
export const ItemJobs = slot(Jobs);
export const RunsPanel = slot(Runs, (p) => <LocalOnly what="runs" {...p} />);
export const InboxPanel = slot(Inbox, (p) => <LocalOnly what="inbox" {...p} />);
