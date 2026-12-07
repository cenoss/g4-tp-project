import React from "react";
import { useCurrentFrame } from "remotion";
import { Stage } from "../components/TitleCard";
import { Tag } from "../components/Tag";
import { Token } from "../components/Token";
import { COPY } from "../copy";
import { SNAP, fmtDate, fmtDay } from "../data";
import { COLORS, FONTS, SIGNAL } from "../theme";
import { localEnd, localStart } from "../timeline";
import { ease, flipColor, keys, ramp } from "../anim";

const CX = 673, CY = 520, LANE_Y = 395, REST_X = 1115, REST_ROWS = [470, 550, 630, 710], FAR_X = 520;

type Platform = {
  name: string; row: number; from: number; to: number;
  before: string; beforeUnverified: boolean; after: string; afterUnverified: boolean; note: string; note2?: string;
};

// Examples come from snapshot.json (found by date and actor). "Unverified" marks wording the data does not confirm.
const PLATFORMS: Platform[] = [
  { name: "Google", row: 0, from: localStart(5), to: localStart(6) - 4, before: "Sends Readers", beforeUnverified: true, after: "AI Answers Keep Them", afterUnverified: true,
    note: `${fmtDate(SNAP.s2.google.to.date)} · ${SNAP.s2.google.to.event_id}` },
  { name: "LINE", row: 2, from: localStart(6), to: localStart(7) - 4, before: "LINE TODAY Carries ETtoday", beforeUnverified: true, after: "LINE TODAY Adds Reuters International News", afterUnverified: false,
    note: `${fmtDate(SNAP.s2.line.reuters.date)} · ${SNAP.s2.line.reuters.event_id}` },
  { name: "Meta", row: 1, from: localStart(7), to: localStart(8) - 4, before: "Page Reach", beforeUnverified: true, after: "New Terms May Let It Crawl News Sites", afterUnverified: false,
    note: `${fmtDate(SNAP.s2.meta.terms.date)} · ${SNAP.s2.meta.terms.event_id}`, note2: `Put on Hold ${fmtDay(SNAP.s2.meta.hold.date)}` },
  { name: "YouTube", row: 3, from: localStart(8), to: localEnd(8) + 12, before: "Video Reach", beforeUnverified: false,
    after: `Rival TVBS Draws ${SNAP.s2.youtube.tvbs.views_million}M Election-Night Views There`, afterUnverified: false,
    note: `${fmtDate(SNAP.s2.youtube.tvbs.date)} · TVBS's Own Count` },
];

/** Position progress (0 home, 1 far) and colour progress q (0 blue, 0.5 purple, 1 red) over a window. */
const flipState = (frame: number, from: number, to: number) => {
  const W = to - from, out = 0.3 * W, hold = 0.3 * W;
  const pos = keys(frame, [[from, 0], [from + out, 1], [from + out + hold, 1], [from + W, 0]]);
  const q = frame < from ? 0 : keys(frame, [[from, 0], [from + out, 1], [from + out + hold, 1], [from + W, 0.5]]);
  return { pos, q };
};

const place = (row: number, pos: number) => {
  const homeY = REST_ROWS[row];
  // up to the lane, across, (reverse on the way back)
  const up = ramp(pos, 0, 0.2), across = ramp(pos, 0.2, 0.8);
  return { x: REST_X + (FAR_X - REST_X) * across, y: homeY + (LANE_Y - homeY) * up };
};

const Group: React.FC<{ x: number; y: number; w: number; h: number; title: string; sub?: string }> = ({ x, y, w, h, title, sub }) => (
  <div style={{ position: "absolute", left: x - w / 2, top: y - h / 2, width: w, height: h, boxSizing: "border-box", borderRadius: 20, background: COLORS.panel, border: `4px solid ${COLORS.panelEdge}`, textAlign: "center", fontFamily: FONTS.en, color: COLORS.text, padding: "10px 8px" }}>
    <div style={{ fontSize: 36, fontWeight: 800 }}>{title}</div>
    {sub ? <div style={{ fontSize: 28, color: COLORS.textDim, marginTop: 2 }}>{sub}</div> : null}
  </div>
);

/** S2 The Game Keeps Changing: a Value Net where each platform token flips from complementor to rival and back to both. */
export const S2Game: React.FC = () => {
  const frame = useCurrentFrame();
  const build = ease(frame, localStart(4), localStart(4) + 30);
  const title = ease(frame, localStart(7), localStart(7) + 24);
  const active = PLATFORMS.find((p) => frame >= p.from && frame < p.to + 10) ?? null;
  const captionP = active ? Math.min(ease(frame, active.from, active.from + 14), 1 - ramp(frame, active.to - 4, active.to + 10)) : 0;

  return (
    <Stage>
      {/* heading, replaced by the big title in sentence 7 */}
      <div style={{ position: "absolute", left: 96, top: 80, fontFamily: FONTS.en, fontWeight: 700, fontSize: 40, color: COLORS.textDim, opacity: build * (1 - title) }}>The Value Net</div>
      <div style={{ position: "absolute", left: 96, width: 1728, top: 54, textAlign: "center", fontFamily: FONTS.en, fontWeight: 800, fontSize: 64, lineHeight: 1.2, color: COLORS.text, opacity: title, transform: `translateY(${(1 - title) * 20}px)` }}>
        <div>{COPY.s2.title.split(". ")[0] + "."}</div>
        <div>{COPY.s2.title.split(". ")[1]}</div>
        <div style={{ display: "flex", gap: 16, justifyContent: "center", marginTop: 6 }}>
          <div style={{ width: 360, height: 8, borderRadius: 4, background: SIGNAL.cooperation }} />
          <div style={{ width: 360, height: 8, borderRadius: 4, background: SIGNAL.competition }} />
        </div>
      </div>

      <div style={{ opacity: build }}>
        {/* spokes */}
        <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
          {[[CX, 350], [CX, 680], [396, CY], [950, CY]].map(([x, y], i) => (
            <line key={i} x1={CX} y1={CY} x2={x} y2={y} stroke={COLORS.panelEdge} strokeWidth={5} strokeDasharray="2 14" strokeLinecap="round" />
          ))}
        </svg>
        <Group x={CX} y={290} w={470} h={120} title={COPY.s2.customers} sub={COPY.s2.customersSub} />
        <Group x={CX} y={740} w={520} h={120} title={COPY.s2.suppliers} sub={COPY.s2.suppliersSub} />
        <Group x={246} y={540} w={300} h={270} title={COPY.s2.competitors} />
        {["NOWnews", "TVBS", "SETN"].map((n, i) => (
          <Token key={n} label={n} colour={SIGNAL.competition} x={246} y={505 + i * 62} w={200} h={52} size={28} />
        ))}
        <Group x={REST_X} y={540} w={330} h={470} title={COPY.s2.complementors} />
        {/* centre */}
        <div style={{ position: "absolute", left: CX - 85, top: CY - 85, width: 170, height: 170, borderRadius: 85, boxSizing: "border-box", background: COLORS.bgTop, border: `6px solid ${COLORS.cyan}`, boxShadow: `0 0 40px ${COLORS.cyan}66`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONTS.en, fontWeight: 800, fontSize: 36, color: COLORS.text }}>
          {COPY.s2.centre}
        </div>
        {/* flipping platform tokens */}
        {PLATFORMS.map((p) => {
          const { pos, q } = flipState(frame, p.from, p.to);
          const { x, y } = place(p.row, pos);
          return <Token key={p.name} label={p.name} colour={flipColor(q, SIGNAL.cooperation, SIGNAL.both, SIGNAL.competition)} x={x} y={y} w={220} h={64} glow={pos > 0 && pos < 1 ? 0.6 : 0} />;
        })}
      </div>

      {/* one-line real example for the platform that is flipping now */}
      {active ? (
        <div style={{ position: "absolute", left: 1340, top: 300, width: 484, boxSizing: "border-box", padding: "16px 20px", borderRadius: 20, background: COLORS.panel, border: `4px solid ${COLORS.panelEdge}`, fontFamily: FONTS.en, color: COLORS.text, opacity: captionP, transform: `translateX(${(1 - captionP) * 30}px)` }}>
          <div style={{ fontSize: 36, fontWeight: 800 }}>{active.name}</div>
          <div style={{ fontSize: 30, lineHeight: 1.2, marginTop: 8, color: COLORS.textDim }}>Before</div>
          <div style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.2 }}>{active.before} {active.beforeUnverified ? <Tag kind="unverified" size={26} /> : null}</div>
          <div style={{ fontSize: 30, lineHeight: 1.2, marginTop: 10, color: COLORS.textDim }}>After</div>
          <div style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.2 }}>{active.after} {active.afterUnverified ? <Tag kind="unverified" size={26} /> : null}</div>
          <div style={{ fontSize: 28, marginTop: 12, color: COLORS.textDim }}>{active.note}</div>
          {active.note2 ? <div style={{ fontSize: 28, color: COLORS.textDim }}>{active.note2}</div> : null}
        </div>
      ) : null}
    </Stage>
  );
};
