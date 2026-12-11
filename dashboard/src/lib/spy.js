import { useSyncExternalStore } from 'react';

// Which Warehouse section is in view. Analytics sets it; the sidebar and the section tabs read it.
let active = null;
const subs = new Set();
export const setActiveSection = (id) => { if (id !== active) { active = id; subs.forEach((f) => f()); } };
export const useActiveSection = () => useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => active, () => null);
