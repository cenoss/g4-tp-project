// Typed access to snapshot.json (built by `npm run snapshot` from dashboard/public/data) plus small formatters.
import snapshot from "./data/snapshot.json";
import { SIGNAL, STATUS } from "./theme";

export const SNAP = snapshot;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-10-23" to "23 Oct 2026". */
export const fmtDate = (iso: string): string => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
/** "2026-10-23" to "23 Oct". */
export const fmtDay = (iso: string): string => fmtDate(iso).replace(/ \d{4}$/, "");
/** 5382 to "5,382". */
export const fmtInt = (n: number): string => n.toLocaleString("en-US");

export type SignalKey = keyof typeof SIGNAL;
export const SIGNAL_LABEL: Record<SignalKey, string> = { cooperation: "Cooperation", competition: "Competition", both: "Both", neutral: "Neutral" };
export const signalColor = (s: string): string => SIGNAL[s as SignalKey] ?? SIGNAL.neutral;

export type StatusKey = keyof typeof STATUS;
export const statusLabel = (s: string): string => (s === "approved" ? "Approved" : s === "draft" ? "Draft" : "Rejected");
