import React from "react";
import { COLORS, FONTS } from "../theme";

export const ROBOT_W = 340;
export const ROBOT_H = 440;

/** Friendly flat robot: one eye light, model badge on the chest, name plate underneath. (x, y) is the top-left corner. */
export const Robot: React.FC<{ x: number; y: number; name: string; model: string; eye?: number; tilt?: number; arm?: number; scale?: number }> = ({ x, y, name, model, eye = 1, tilt = 0, arm = 0, scale = 1 }) => (
  <svg width={ROBOT_W} height={ROBOT_H} viewBox={`0 0 ${ROBOT_W} ${ROBOT_H}`} style={{ position: "absolute", left: x, top: y, transform: `scale(${scale})`, transformOrigin: "top left", overflow: "visible" }}>
    <defs>
      <radialGradient id="eyeGlow"><stop offset="0" stopColor="#E0F2FE" /><stop offset="1" stopColor={COLORS.cyan} /></radialGradient>
    </defs>
    {/* antenna */}
    <line x1={170} y1={20} x2={170} y2={52} stroke={COLORS.panelEdge} strokeWidth={8} />
    <circle cx={170} cy={16} r={12} fill={COLORS.cyan} opacity={0.5 + 0.5 * eye} />
    {/* head */}
    <g transform={`rotate(${tilt} 170 120)`}>
      <rect x={95} y={52} width={150} height={110} rx={34} fill={COLORS.panel} stroke={COLORS.panelEdge} strokeWidth={6} />
      <rect x={118} y={78} width={104} height={58} rx={28} fill="#0A1228" />
      <circle cx={170} cy={107} r={20} fill="url(#eyeGlow)" opacity={0.35 + 0.65 * eye} />
      <circle cx={170} cy={107} r={34} fill={COLORS.cyan} opacity={0.18 * eye} />
    </g>
    {/* arms */}
    <rect x={30} y={190} width={36} height={110} rx={18} fill={COLORS.panelEdge} transform={`rotate(${10 - arm * 25} 48 196)`} />
    <rect x={274} y={190} width={36} height={110} rx={18} fill={COLORS.panelEdge} transform={`rotate(${-10 + arm * 70} 292 196)`} />
    {/* body and model badge */}
    <rect x={70} y={172} width={200} height={170} rx={30} fill={COLORS.panel} stroke={COLORS.panelEdge} strokeWidth={6} />
    <rect x={95} y={206} width={150} height={52} rx={14} fill={COLORS.bgTop} stroke={COLORS.cyan} strokeWidth={3} />
    <text x={170} y={244} textAnchor="middle" fontFamily={FONTS.en} fontWeight={800} fontSize={30} fill={COLORS.text}>{model}</text>
    <rect x={105} y={280} width={130} height={14} rx={7} fill={COLORS.cyan} opacity={0.35} />
    {/* feet */}
    <rect x={105} y={342} width={50} height={20} rx={8} fill={COLORS.panelEdge} />
    <rect x={185} y={342} width={50} height={20} rx={8} fill={COLORS.panelEdge} />
    {/* name plate */}
    <rect x={10} y={378} width={320} height={50} rx={12} fill={COLORS.bgTop} stroke={COLORS.panelEdge} strokeWidth={4} />
    <text x={170} y={414} textAnchor="middle" fontFamily={FONTS.en} fontWeight={700} fontSize={28} fill={COLORS.text}>{name}</text>
  </svg>
);
