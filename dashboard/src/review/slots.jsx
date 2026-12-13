import { Suspense, lazy } from 'react';
import { ReviewContext, PUBLISHED, useReview } from './context.js';
import LocalOnly from './LocalOnly.jsx';

// The control room's write pieces live in ./write/ and are imported ONLY from here: in the dev preview (the local
// review server) and in a build with REVIEW_API_URL (the review API). A build without it folds `dev` to false, the
// lazy imports below are removed and the published room is read-only. The slots fall back to the read-only pieces
// whenever the server is not reachable (A1), so no write control is ever rendered where writing is impossible.
/* global __REVIEW_API__ */
// Written against the define constant itself (not an imported value), so the bundler can fold it and drop the chunks.
const dev = import.meta.env.DEV || (typeof __REVIEW_API__ !== 'undefined' && __REVIEW_API__ !== null);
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
