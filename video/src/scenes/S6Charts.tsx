import React from "react";
import { useCurrentFrame } from "remotion";
import { Stage } from "../components/TitleCard";
import { ChartBar, Legend } from "../components/ChartBar";
import { Grid2x2, cellCentre } from "../components/Grid2x2";
import { SourceLine } from "../components/SourceLine";
import { Token } from "../components/Token";
import { COPY } from "../copy";
import { SNAP, fmtDate, fmtInt } from "../data";
import { COLORS, FONTS, SIGNAL } from "../theme";
import { localStart } from "../timeline";
import { ease, ramp } from "../anim";

const OUT = ["ETtoday", "TVBS", "SETN"] as const;
const USE = "#38BDF8", TRUST = "#E2E8F0";

const Title: React.FC<{ text: string; op: number }> = ({ text, op }) => (
  <div style={{ position: "absolute", left: 96, width: 1728, top: 50, textAlign: "center", fontFamily: FONTS.en, fontWeight: 800, fontSize: 64, color: COLORS.text, opacity: op }}>{text}</div>
);

/** Platform token settling in a matrix: slides from `from` to the quadrant centre. */
const Settle: React.FC<{ label: string; colour: string; from: { x: number; y: number }; to: { x: number; y: number }; t: number }> = ({ label, colour, from, to, t }) => (
  <Token label={label} colour={colour} x={from.x + (to.x - from.x) * t} y={from.y + (to.y - from.y) * t} w={176} h={66} opacity={Math.min(1, t * 3)} glow={t > 0 && t < 1 ? 0.5 : 0} />
);

/** S6 Business Intelligence: four data views, each with a Title Case title and a source line. */
export const S6Charts: React.FC = () => {
  const f = useCurrentFrame();
  const L = (a: number, b: number, last = false): number => ramp(f, a, a + 14) * (last ? 1 : 1 - ramp(f, b - 14, b));
  const c1 = L(10, 222), v1 = L(214, 334), v2 = L(326, 436), yt = L(428, 9999, true);
  const run = fmtDate(SNAP.counts.run_date);

  // C1 data
  const use = SNAP.reuters.weekly_use, trust = SNAP.reuters.trust;
  const groups = OUT.map((o) => ({ label: o, bars: [{ value: use[o].value, colour: USE }, { value: trust[o].value, colour: TRUST }] }));
  const grow = ease(f, 24, 78);
  const callout = ease(f, localStart(24), localStart(24) + 20);
  const series = SNAP.reuters.ettoday_trust_series;
  const lineP = ease(f, localStart(24) + 50, localStart(24) + 110);

  // V1 / V2 matrices
  const G = { x: 330, y: 190, w: 800, h: 500 };
  const tr = cellCentre(G.x, G.y, G.w, G.h, 1, 0);
  const off = { x: 1480, y: 440 };
  const platformTokens = SNAP.verdicts.filter((v) => v.verdict === "both").map((v, i) => ({ name: v.platform, dx: [-95, 95, 0][i], dy: [-20, -20, 55][i] }));
  const meta = SNAP.verdicts.find((v) => v.verdict === "none")!;
  const rivals = SNAP.outlets.filter((o) => o.monitoring_priority === "priority");
  const nown = SNAP.outlets.find((o) => o.monitoring_priority !== "priority")!;

  // YouTube data
  const yd = SNAP.youtube_uploads;
  const ytGroups = OUT.map((o) => ({ label: o, bars: [{ value: yd[o].value, colour: o === "ETtoday" ? "#E2E8F0" : USE }] }));

  return (
    <Stage>
      {/* C1 */}
      <div style={{ opacity: c1 }}>
        <Title text={COPY.s6.c1Title} op={1} />
        <Legend x={170} y={160} items={[{ label: "Weekly Online Use", colour: USE }, { label: "Trust", colour: TRUST }]} />
        <ChartBar x={130} y={210} w={1040} h={560} groups={groups} max={60} progress={grow} format={(v) => `${v}%`} barW={120} />
        <div style={{ position: "absolute", left: 1264, top: 200, width: 560, boxSizing: "border-box", padding: "14px 24px", borderRadius: 22, background: COLORS.panel, border: `5px solid ${COLORS.cyan}`, fontFamily: FONTS.en, fontWeight: 800, fontSize: 44, lineHeight: 1.2, color: COLORS.text, textAlign: "center", textWrap: "balance", opacity: callout, transform: `translateY(${(1 - callout) * 16}px)` }}>{COPY.s6.c1Callout}</div>
        <div style={{ position: "absolute", left: 1264, top: 400, width: 560, opacity: lineP, fontFamily: FONTS.en, color: COLORS.text }}>
          <div style={{ fontSize: 32, fontWeight: 700, textAlign: "center" }}>ETtoday Trust, {series[0].period} to {series[2].period}</div>
          <svg width={560} height={260} style={{ marginTop: 10 }}>
            {(() => {
              const pts = series.map((s, i) => ({ x: 70 + i * 210, y: 60 + ((60 - s.value) / 20) * 150, v: s.value, p: s.period }));
              const visible = pts.map((p, i) => ({ ...p, show: lineP >= i / 2 - 0.001 }));
              return (
                <g>
                  <polyline points={visible.filter((p) => p.show).map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke={USE} strokeWidth={6} strokeLinejoin="round" />
                  {visible.filter((p) => p.show).map((p) => (
                    <g key={p.p}>
                      <circle cx={p.x} cy={p.y} r={10} fill={USE} />
                      <text x={p.x} y={p.y - 20} textAnchor="middle" fontFamily={FONTS.en} fontWeight={800} fontSize={34} fill={COLORS.text}>{p.v}%</text>
                      <text x={p.x} y={236} textAnchor="middle" fontFamily={FONTS.en} fontSize={30} fill={COLORS.textDim}>{p.p}</text>
                    </g>
                  ))}
                </g>
              );
            })()}
          </svg>
        </div>
        <SourceLine text={`Source: ${use.ETtoday.source_short}`} />
      </div>

      {/* V1 platform verdicts */}
      <div style={{ opacity: v1 }}>
        <Title text={COPY.s6.v1Title} op={1} />
        <Grid2x2 x={G.x} y={G.y} w={G.w} h={G.h} xLabel="Cooperation Value" yLabel="Competition Pressure" quadrants={["Competition", "Both", "Neither", "Cooperation"]} focus={1} focusColour={SIGNAL.both} />
        {platformTokens.map((t, i) => <Settle key={t.name} label={t.name} colour={SIGNAL.both} from={off} to={{ x: tr.x + t.dx, y: tr.y + 20 + t.dy }} t={ease(f, 226 + i * 14, 262 + i * 14)} />)}
        <div style={{ opacity: ease(f, 250, 270) }}>
          <Token label={meta.platform} colour={SIGNAL.neutral} x={off.x} y={off.y} w={200} h={66} />
          <div style={{ position: "absolute", left: off.x - 170, width: 340, top: off.y + 50, textAlign: "center", fontFamily: FONTS.en, fontWeight: 800, fontSize: 34, color: COLORS.text }}>{meta.label}</div>
        </div>
        <SourceLine text={`Source: ET Lighthouse verdicts, ${run}`} />
      </div>

      {/* V2 rivals */}
      <div style={{ opacity: v2 }}>
        <Title text={COPY.s6.v2Title} op={1} />
        <Grid2x2 x={G.x} y={G.y} w={G.w} h={G.h} xLabel="Market Commonality" yLabel="Resource Similarity" quadrants={["Alike Resources", "Priority", "Low Overlap", "Same Market"]} focus={1} focusColour={SIGNAL.competition} />
        {rivals.map((r, i) => <Settle key={r.outlet} label={r.outlet} colour={SIGNAL.competition} from={off} to={{ x: tr.x + (i === 0 ? -95 : 95), y: tr.y + 40 }} t={ease(f, 338 + i * 14, 372 + i * 14)} />)}
        <div style={{ opacity: ease(f, 360, 380) }}>
          <Token label={nown.outlet} colour={SIGNAL.neutral} x={off.x} y={off.y} w={220} h={66} dim />
          <div style={{ position: "absolute", left: off.x - 190, width: 380, top: off.y + 50, textAlign: "center", fontFamily: FONTS.en, fontWeight: 800, fontSize: 34, color: COLORS.textDim }}>{nown.label}</div>
        </div>
        <SourceLine text={`Source: ET Lighthouse ratings, ${run}`} />
      </div>

      {/* YouTube uploads */}
      <div style={{ opacity: yt }}>
        <Title text={COPY.s6.ytTitle} op={1} />
        <ChartBar x={330} y={170} w={1260} h={600} groups={ytGroups} max={6000} progress={ease(f, 440, 490)} format={fmtInt} barW={260} />
        <SourceLine text={`Source: ${yd.TVBS.source_name}`} />
      </div>
    </Stage>
  );
};
