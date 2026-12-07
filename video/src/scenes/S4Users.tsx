import React from "react";
import { useCurrentFrame } from "remotion";
import { Stage } from "../components/TitleCard";
import { ShieldCheck } from "../components/InspectionStation";
import { COPY } from "../copy";
import { COLORS, FONTS } from "../theme";
import { localStart } from "../timeline";
import { ease } from "../anim";

const DocIcon: React.FC = () => (
  <svg width={104} height={104} viewBox="0 0 100 100">
    <rect x={20} y={8} width={60} height={84} rx={8} fill="none" stroke={COLORS.cyan} strokeWidth={7} />
    {[30, 46, 62].map((y) => <line key={y} x1={32} y1={y} x2={68} y2={y} stroke={COLORS.cyan} strokeWidth={7} strokeLinecap="round" />)}
    <circle cx={68} cy={74} r={16} fill={COLORS.bgTop} stroke={COLORS.cyan} strokeWidth={6} />
    <path d="M61 74 L66 79 L76 68" fill="none" stroke={COLORS.cyan} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const GearIcon: React.FC = () => (
  <svg width={104} height={104} viewBox="0 0 100 100">
    {Array.from({ length: 8 }, (_, i) => <rect key={i} x={44} y={4} width={12} height={22} rx={4} fill={COLORS.cyan} transform={`rotate(${i * 45} 50 50)`} />)}
    <circle cx={50} cy={50} r={28} fill="none" stroke={COLORS.cyan} strokeWidth={9} />
    <circle cx={50} cy={50} r={10} fill={COLORS.cyan} />
  </svg>
);

const ICONS = [<DocIcon key="d" />, <ShieldCheck key="s" size={104} />, <GearIcon key="g" />];
const CENTRES = [360, 960, 1560];

/** S4 Who Uses It: three consoles light up in turn as each role is named. */
export const S4Users: React.FC = () => {
  const frame = useCurrentFrame();
  const tag = ease(frame, localStart(14), localStart(14) + 22);
  return (
    <Stage>
      <div style={{ position: "absolute", left: 96, width: 1728, top: 80, textAlign: "center", fontFamily: FONTS.en, fontWeight: 800, fontSize: 64, color: COLORS.text, opacity: tag, transform: `translateY(${(1 - tag) * 20}px)` }}>{COPY.s4.tagline}</div>
      {COPY.s4.consoles.map((c, i) => {
        const on = ease(frame, localStart(11 + i), localStart(11 + i) + 20);
        return (
          <div key={c.label} style={{ position: "absolute", left: CENTRES[i] - 260, top: 230, width: 520, fontFamily: FONTS.en, color: COLORS.text, textAlign: "center", opacity: 0.45 + 0.55 * on }}>
            <div style={{ height: 210, boxSizing: "border-box", borderRadius: 24, background: COLORS.panel, border: `5px solid ${on > 0.5 ? COLORS.cyan : COLORS.panelEdge}`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 0 ${on * 44}px ${on * 8}px ${COLORS.cyan}66` }}>
              <div style={{ width: 400, height: 140, borderRadius: 14, background: "#0A1228", border: `3px solid ${COLORS.cyan}`, display: "flex", alignItems: "center", justifyContent: "center" }}>{ICONS[i]}</div>
            </div>
            <div style={{ width: 300, height: 22, margin: "0 auto", background: COLORS.panelEdge }} />
            <div style={{ fontSize: 38, fontWeight: 800, lineHeight: 1.15, marginTop: 14, minHeight: 88 }}>{c.label}</div>
            <div style={{ display: "inline-block", marginTop: 8, padding: "4px 26px", borderRadius: 999, background: COLORS.cyan, color: COLORS.bgTop, fontSize: 36, fontWeight: 800 }}>{c.verb}</div>
            <div style={{ fontSize: 30, lineHeight: 1.25, marginTop: 14, color: COLORS.textDim }}>{c.note}</div>
          </div>
        );
      })}
    </Stage>
  );
};
