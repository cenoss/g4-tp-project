import React from "react";
import { COLORS } from "../theme";

/** Own-drawn ET Lighthouse logo: tower, lamp room and a rotating cyan beam. (x, y) = base centre of the tower.
 * `beamDeg` is the beam direction in degrees (0 = right, 90 = down, -90 = up); a second beam points the other way. */
export const Lighthouse: React.FC<{ id: string; x: number; y: number; height: number; beamDeg: number; beamOn?: number; beamLen?: number; spread?: number; twin?: boolean; glow?: number }> = ({
  id, x, y, height, beamDeg, beamOn = 1, beamLen = 1400, spread = 9, twin = true, glow = 1,
}) => {
  const base = height * 0.34, top = height * 0.2, towerH = height * 0.72;
  const lampY = y - towerH - height * 0.1, lampH = height * 0.14, lampW = top * 1.15;
  const beam = (deg: number, key: string) => {
    const a1 = ((deg - spread) * Math.PI) / 180, a2 = ((deg + spread) * Math.PI) / 180, am = (deg * Math.PI) / 180;
    const p = (a: number) => `${x + beamLen * Math.cos(a)},${lampY + beamLen * Math.sin(a)}`;
    return (
      <g key={key}>
        <linearGradient id={`${id}-${key}`} gradientUnits="userSpaceOnUse" x1={x} y1={lampY} x2={x + beamLen * Math.cos(am)} y2={lampY + beamLen * Math.sin(am)}>
          <stop offset="0" stopColor={COLORS.cyan} stopOpacity={0.62 * beamOn} />
          <stop offset="1" stopColor={COLORS.cyan} stopOpacity={0} />
        </linearGradient>
        <polygon points={`${x},${lampY} ${p(a1)} ${p(a2)}`} fill={`url(#${id}-${key})`} />
      </g>
    );
  };
  const stripes = [0.18, 0.5, 0.82];
  return (
    <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
      {beam(beamDeg, "a")}
      {twin ? beam(beamDeg + 180, "b") : null}
      <circle cx={x} cy={lampY} r={lampH * 2.6} fill={COLORS.cyan} opacity={0.16 * glow} />
      <polygon points={`${x - base / 2},${y} ${x + base / 2},${y} ${x + top / 2},${y - towerH} ${x - top / 2},${y - towerH}`} fill="#E2E8F0" />
      {stripes.map((s, i) => {
        const y1 = y - towerH * (s + 0.12), y2 = y - towerH * s;
        const w = (yy: number) => top + (base - top) * ((yy - (y - towerH)) / towerH);
        return <polygon key={i} points={`${x - w(y2) / 2},${y2} ${x + w(y2) / 2},${y2} ${x + w(y1) / 2},${y1} ${x - w(y1) / 2},${y1}`} fill={COLORS.bgBottom} opacity={0.85} />;
      })}
      <rect x={x - top * 0.75} y={y - towerH - 8} width={top * 1.5} height={14} rx={5} fill={COLORS.panelEdge} />
      <rect x={x - lampW / 2} y={lampY - lampH / 2} width={lampW} height={lampH} rx={8} fill="#E0F2FE" opacity={0.55 + 0.45 * glow} stroke={COLORS.cyan} strokeWidth={4} />
      <polygon points={`${x - lampW * 0.62},${lampY - lampH / 2} ${x + lampW * 0.62},${lampY - lampH / 2} ${x},${lampY - lampH / 2 - height * 0.1}`} fill={COLORS.panelEdge} />
      <rect x={x - base * 0.75} y={y - 6} width={base * 1.5} height={16} rx={6} fill={COLORS.panelEdge} />
    </svg>
  );
};
