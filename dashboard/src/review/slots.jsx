import { Suspense, lazy } from 'react';

// Everything that can write lives in files imported only from here, and only in the dev preview
// (import.meta.env.DEV is false in a build, so the code below is removed and the built site has no review code at all).
const dev = import.meta.env.DEV;
const Provider = dev ? lazy(() => import('./ReviewProvider.jsx')) : null;
const Actions = dev ? lazy(() => import('./ReviewActions.jsx').then((m) => ({ default: m.ReviewActions }))) : null;
const List = dev ? lazy(() => import('./ReviewActions.jsx').then((m) => ({ default: m.ReviewList }))) : null;
const Bar = dev ? lazy(() => import('./ReviewBar.jsx')) : null;
const Runs = dev ? lazy(() => import('./Runs.jsx')) : null;
const Inbox = dev ? lazy(() => import('./Inbox.jsx')) : null;

const slot = (Comp) => (props) => (Comp ? <Suspense fallback={null}><Comp {...props} /></Suspense> : null);

export const ReviewActions = slot(Actions);
export const ReviewList = slot(List);
export const ReviewBar = slot(Bar);
export const RunsPage = slot(Runs);
export const InboxPage = slot(Inbox);
export function ReviewGate({ reload, children }) {
  return Provider ? <Suspense fallback={null}><Provider reload={reload}>{children}</Provider></Suspense> : children;
}
