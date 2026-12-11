import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanelContext } from './context.js';
import { hashWith, navigate, parseHash, useRoute } from '../lib/route.js';

// One drawer, four kinds of level. The URL is the source of truth: ?open=move:EV-…,evidence:FIG-…
// A level opened from the page or inside the drawer pushes a history entry (so Back steps back one level, then closes);
// Previous / Next replace the top level. Closing a stack that was pushed returns through history; a pasted link is replaced.
const KINDS = ['move', 'actor', 'card', 'evidence'];
const MAX_LEVELS = 4;

export const parseStack = (value) => (value ?? '').split(',').map((part) => {
  const i = part.indexOf(':');
  return { kind: part.slice(0, i), id: part.slice(i + 1) };
}).filter((l) => KINDS.includes(l.kind) && l.id);
export const serializeStack = (stack) => stack.map((l) => `${l.kind}:${l.id}`).join(',');
const currentStack = () => parseStack(parseHash(window.location.hash).query.get('open'));

export function PanelProvider({ children }) {
  const route = useRoute();
  const stack = useMemo(() => parseStack(route.query.get('open')), [route]);
  const pushes = useRef(0);
  const [navList, setNavList] = useState(null); // { kind, ids } the reader came from, for Previous / Next

  // Back or a link can shorten the stack without going through close(): never count more pushes than levels.
  useEffect(() => { pushes.current = Math.min(pushes.current, stack.length); }, [stack.length]);

  const open = useCallback((kind, id, { list, replace = false } = {}) => {
    const cur = currentStack();
    const top = cur.at(-1);
    if (top && top.kind === kind && top.id === id) return;
    const next = (replace && cur.length ? [...cur.slice(0, -1), { kind, id }] : [...cur, { kind, id }]).slice(-MAX_LEVELS);
    if (list) setNavList({ kind, ids: list });
    else if (!cur.length) setNavList(null);
    navigate(hashWith({ open: serializeStack(next) }), { replace });
    if (!replace) pushes.current += 1;
  }, []);

  const close = useCallback(() => {
    const cur = currentStack();
    if (!cur.length) return;
    const n = pushes.current;
    pushes.current = 0;
    if (n === 0) { navigate(hashWith({ open: null }), { replace: true }); return; }
    // Undo the levels this session pushed; if a pasted link left a level underneath, remove that one too.
    window.history.go(-n);
    if (cur.length - n > 0) window.addEventListener('popstate', () => navigate(hashWith({ open: null }), { replace: true }), { once: true });
  }, []);

  // A crumb returns to its level: through history when the levels were pushed, else by replacing the stack.
  const popTo = useCallback((index) => {
    const cur = currentStack();
    const k = cur.length - 1 - index;
    if (k <= 0) return;
    if (k <= pushes.current) { pushes.current -= k; window.history.go(-k); }
    else navigate(hashWith({ open: serializeStack(cur.slice(0, index + 1)) }), { replace: true });
  }, []);

  const hrefFor = useCallback((kind, id) => hashWith({ open: serializeStack([...currentStack(), { kind, id }].slice(-MAX_LEVELS)) }), []);

  const value = useMemo(() => ({ stack, open, close, popTo, hrefFor, navList }), [stack, open, close, popTo, hrefFor, navList]);
  return <PanelContext.Provider value={value}>{children}</PanelContext.Provider>;
}
