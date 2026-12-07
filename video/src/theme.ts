// Colours, fonts and sizes. Signal and status colours mean the same thing everywhere (brief, Section 1).

export const COLORS = {
  bgTop: "#0B1530",
  bgBottom: "#0F1E45",
  panel: "#16275A",
  panelEdge: "#27407F",
  cyan: "#38BDF8",
  text: "#FFFFFF",
  textDim: "#CBD5E1",
  subZh: "#BAE6FD",
  bandBg: "rgba(11,21,48,0.75)",
} as const;

/** Signal colours, same legend as the site's Watch Tower. */
export const SIGNAL = {
  cooperation: "#3B82F6",
  competition: "#EF4444",
  both: "#8B5CF6",
  neutral: "#94A3B8",
} as const;

/** Status colours. Rejected is a muted red outline, never a fill. */
export const STATUS = {
  approved: "#22C55E",
  draft: "#F59E0B",
  rejected: "#B45454",
} as const;

export const FONTS = {
  en: "'Inter Variable', 'Noto Sans TC Variable', sans-serif",
  zh: "'Noto Sans TC Variable', 'Inter Variable', sans-serif",
} as const;

/** Minimum sizes at 1080p (R6). */
export const SIZES = {
  title: 64,
  body: 36,
  label: 28,
  subtitle: 38,
} as const;

export const VIDEO = { width: 1920, height: 1080, fps: 30, frames: 3600 } as const;

/** Title-safe area: 90% of the frame, centred (R6). */
export const SAFE = {
  x: 96,
  y: 54,
  width: 1728,
  height: 972,
} as const;
