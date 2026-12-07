import React from "react";
import { useCurrentFrame } from "remotion";
import { COLORS } from "../theme";

/** Belt strip with chevrons moving left to right. `speed` is in px per frame. */
export const Conveyor: React.FC<{ x: number; y: number; width: number; height?: number; speed?: number; phase?: number }> = ({ x, y, width, height = 34, speed = 6, phase }) => {
  const frame = useCurrentFrame();
  const period = 96;
  const offset = (((phase ?? frame * speed) % period) + period) % period;
  return (
    <div style={{ position: "absolute", left: x, top: y, width, height, background: "#0A1228", borderTop: `4px solid ${COLORS.panelEdge}`, borderBottom: `4px solid ${COLORS.panelEdge}`, overflow: "hidden" }}>
      <svg width={width} height={height} style={{ position: "absolute", left: 0, top: 0 }}>
        {Array.from({ length: Math.ceil(width / period) + 2 }, (_, i) => {
          const cx = i * period - period + offset;
          return <path key={i} d={`M${cx} 6 L${cx + 16} ${height / 2} L${cx} ${height - 6}`} stroke={COLORS.cyan} strokeWidth={4} fill="none" opacity={0.55} />;
        })}
      </svg>
    </div>
  );
};
