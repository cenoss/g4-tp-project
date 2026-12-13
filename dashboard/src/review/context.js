import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { PUBLISHED } from '../lib/reviewConn.js';

// The control room's connection value. The published build (and any state without the dev provider) reads PUBLISHED,
// so StatusStrip, QueueView, ItemInspector and HistoryView serve state B and state A with the same code.
export { PUBLISHED };
export const ReviewContext = createContext(PUBLISHED);
export const useReview = () => useContext(ReviewContext);

// One polite live region for the whole room (#room-live). announce() sets a message once; an identical message is not
// re-announced until something else was said, so pollers never chatter.
export const LiveContext = createContext({ message: '', announce: () => {} });
export const useLive = () => useContext(LiveContext);

export function useLiveRegion() {
  const [message, setMessage] = useState('');
  const last = useRef('');
  const announce = useCallback((text) => {
    if (!text || text === last.current) return;
    last.current = text;
    setMessage(text);
  }, []);
  const reset = useCallback(() => { last.current = ''; }, []);
  return { message, announce, reset };
}
