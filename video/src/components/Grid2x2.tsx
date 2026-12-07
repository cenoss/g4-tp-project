import React from "react";
import { COLORS, FONTS } from "../theme";

export const cellCentre = (x: number, y: number, w: number, h: number, col: 0 | 1, row: 0 | 1): { x: number; y: number } => ({
  x: x + (w / 2) * (col + 0.5),
  y: y + (h / 2) * (row + 0.5),
});

/** 2x2 matrix. Quadrants are [top-left, top-right, bottom-left, bottom-right]. `focus` (0..3) tints one quadrant. (x, y) = top-left. */
export const Grid2x2: React.FC<{
  x: number; y: number; w: number; h: number; xLabel: string; yLabel: string; quadrants: [string, string, string, string]; focus?: number; focusColour?: string; progress?: number;
}> = ({ x, y, w, h, xLabel, yLabel, quadrants, focus, focusColour = COLORS.cyan, progress = 1 }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: h, fontFamily: FONTS.en, opacity: progress }}>
    {quadrants.map((q, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      return (
        <div key={q} style={{ position: "absolute", left: (w / 2) * col, top: (h / 2) * row, width: w / 2 - 6, height: h / 2 - 6, boxSizing: "border-box", borderRadius: 16, background: focus === i ? `${focusColour}33` : COLORS.panel, border: `4px solid ${focus === i ? focusColour : COLORS.panelEdge}` }}>
          <div style={{ position: "absolute", left: 16, top: 10, fontSize: 30, fontWeight: 700, color: COLORS.text }}>{q}</div>
        </div>
      );
    })}
    <div style={{ position: "absolute", left: 0, top: h + 8, width: w, textAlign: "center", fontSize: 30, color: COLORS.textDim }}>{xLabel} →</div>
    <div style={{ position: "absolute", left: -(h / 2) - 24, top: h / 2 - 20, width: h, textAlign: "center", fontSize: 30, color: COLORS.textDim, transform: "rotate(-90deg)", transformOrigin: "center" }}>{yLabel} →</div>
  </div>
);
