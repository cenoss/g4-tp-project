import React from "react";
import { COLORS, FONTS } from "../theme";

export type BarGroup = { label: string; bars: { value: number; colour: string; text?: string }[] };

/** Grouped bar chart. `progress` 0 to 1 grows the bars. Value labels sit above each bar. (x, y) = top-left of the plot box. */
export const ChartBar: React.FC<{
  x: number; y: number; w: number; h: number; groups: BarGroup[]; max: number; progress: number; format?: (v: number) => string; barW?: number; highlight?: number;
}> = ({ x, y, w, h, groups, max, progress, format = (v) => String(v), barW = 110, highlight }) => {
  const labelH = 50, topPad = 50, plotH = h - labelH - topPad;
  const gw = w / groups.length;
  const n = groups[0].bars.length;
  const gap = 14;
  const clusterW = n * barW + (n - 1) * gap;
  return (
    <svg width={w} height={h} style={{ position: "absolute", left: x, top: y, overflow: "visible" }}>
      <line x1={0} y1={topPad + plotH} x2={w} y2={topPad + plotH} stroke={COLORS.panelEdge} strokeWidth={4} />
      {groups.map((g, gi) => {
        const gx = gi * gw + (gw - clusterW) / 2;
        return (
          <g key={g.label} opacity={highlight === undefined || highlight === gi ? 1 : 0.5}>
            {g.bars.map((b, bi) => {
              const bh = (b.value / max) * plotH * progress;
              const bx = gx + bi * (barW + gap);
              return (
                <g key={bi}>
                  <rect x={bx} y={topPad + plotH - bh} width={barW} height={bh} rx={8} fill={b.colour} />
                  <text x={bx + barW / 2} y={topPad + plotH - bh - 12} textAnchor="middle" fontFamily={FONTS.en} fontWeight={800} fontSize={34} fill={COLORS.text} opacity={progress > 0.85 ? 1 : 0}>
                    {b.text ?? format(b.value)}
                  </text>
                </g>
              );
            })}
            <text x={gi * gw + gw / 2} y={topPad + plotH + 42} textAnchor="middle" fontFamily={FONTS.en} fontWeight={700} fontSize={34} fill={COLORS.text}>{g.label}</text>
          </g>
        );
      })}
    </svg>
  );
};

/** Small legend: coloured square + label. */
export const Legend: React.FC<{ x: number; y: number; items: { label: string; colour: string }[] }> = ({ x, y, items }) => (
  <div style={{ position: "absolute", left: x, top: y, display: "flex", gap: 36, fontFamily: FONTS.en, fontSize: 30, color: COLORS.text }}>
    {items.map((it) => (
      <div key={it.label} style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ width: 28, height: 28, borderRadius: 6, background: it.colour }} />
        {it.label}
      </div>
    ))}
  </div>
);
