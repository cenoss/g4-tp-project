import React from "react";
import { COLORS, FONTS, STATUS } from "../theme";

const Key: React.FC<{ cx: number; cy: number; turn: number }> = ({ cx, cy, turn }) => (
  <g transform={`translate(${cx} ${cy}) rotate(${turn * 90})`}>
    <circle r={34} fill="#0A1228" stroke={COLORS.panelEdge} strokeWidth={5} />
    <rect x={-6} y={-6} width={72} height={12} rx={6} fill={turn > 0.5 ? STATUS.approved : COLORS.cyan} />
    <circle r={14} fill={turn > 0.5 ? STATUS.approved : COLORS.cyan} />
  </g>
);

/** Two-key approval panel. `keys` runs 0 to 2: the first key turns during 0..1, the second during 1..2. (x, y) = top-left. */
export const TwoKeyPanel: React.FC<{ x: number; y: number; keys: number; caption: string; w?: number }> = ({ x, y, keys, caption, w = 440 }) => {
  const k1 = Math.min(1, keys), k2 = Math.max(0, Math.min(1, keys - 1));
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, fontFamily: FONTS.en }}>
      <svg width={w} height={150} viewBox={`0 0 ${w} 150`}>
        <rect x={4} y={4} width={w - 8} height={142} rx={22} fill={COLORS.panel} stroke={COLORS.panelEdge} strokeWidth={5} />
        <Key cx={w * 0.28} cy={75} turn={k1} />
        <Key cx={w * 0.72} cy={75} turn={k2} />
        <circle cx={w / 2} cy={75} r={14} fill={keys >= 2 ? STATUS.approved : "#0A1228"} stroke={keys >= 2 ? STATUS.approved : COLORS.panelEdge} strokeWidth={4} />
      </svg>
      <div style={{ textAlign: "center", marginTop: 6, fontSize: 32, fontWeight: 700, color: keys >= 2 ? STATUS.approved : COLORS.text, minHeight: 40 }}>{caption}</div>
    </div>
  );
};
