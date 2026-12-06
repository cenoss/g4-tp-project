import { createContext, useContext } from 'react';

// An evidence id is a verified record: an event (EV-20261124-001) or a figure (FIG-0073).
// Clicking one anywhere opens that record in the evidence panel (components/EvidenceDialog.jsx).
export const EvidenceContext = createContext({ open: () => {} });
export const useEvidence = () => useContext(EvidenceContext);

/** Splits text around its evidence ids: even positions are text, odd positions are ids. */
export const splitIds = (text) => String(text ?? '').split(/\b(EV-\d{8}-\d{3}|FIG-\d{4,})\b/);
