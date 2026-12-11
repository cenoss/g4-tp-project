import { createContext, useContext } from 'react';

// The one drawer's stack: levels of { kind: 'move' | 'actor' | 'card' | 'evidence', id }. The URL (?open=kind:id,kind:id) is the source of truth.
export const PanelContext = createContext({ stack: [], open: () => {}, close: () => {}, hrefFor: () => '#' });
export const usePanels = () => useContext(PanelContext);
