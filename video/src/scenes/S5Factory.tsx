import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { Stage } from "../components/TitleCard";
import { Conveyor } from "../components/Conveyor";
import { Crate, CRATE_H } from "../components/Crate";
import { Robot } from "../components/Robot";
import { InspectionStation } from "../components/InspectionStation";
import { TwoKeyPanel } from "../components/TwoKeyPanel";
import { Lighthouse } from "../components/Lighthouse";
import { Plate, ActionCard } from "../components/Plate";
import { Tag } from "../components/Tag";
import { AGENT_NAMES, COPY, MODEL_BADGE } from "../copy";
import { SNAP, fmtDate, SignalKey } from "../data";
import { COLORS, FONTS, SIGNAL, STATUS } from "../theme";
import { localStart } from "../timeline";
import { ease, ramp } from "../anim";

const ZW = 1920, BELT_Y = 740, CRATE_CY = BELT_Y - CRATE_H / 2;
const zx = (i: number, x: number): number => i * ZW + x;

// --- Zone start frames (local to this scene), driven by the narration: Z1 = sentences 15-16, Z2 = 17, ... ---
const Z = [0, localStart(17), localStart(18), localStart(19), localStart(20), localStart(21), localStart(22), localStart(22) + 60];
const PAN = 22;

// --- Crates: four moves ride the belt from Intake to the vault. Positions come from one belt function. ---
const SC2 = zx(1, 520), SC3 = zx(2, 560), CHUTE = zx(1, 1130), DROP = zx(2, 900), VAULT = zx(2, 1330);
const TAU0 = 14, DT = 36, FALL = 18, LAND0 = TAU0 + FALL;
const X0 = zx(0, 1068);
const T_A2 = Z[1] + 10, T_A3 = Z[2] - 4, V3 = 24, T_END = Z[7] + 200;
const V1 = (SC2 - X0) / (T_A2 - LAND0);
const SPACING = 200 + V1 * DT; // pipes are 200 px apart, so crates land SPACING px apart on the belt
const FT = [LAND0, T_A2, T_A3, T_END];
const FX = [X0, SC2, SC3, SC3 + V3 * (T_END - T_A3)];
const front = (t: number): number => interpolate(t, FT, FX);
const invFront = (x: number): number => interpolate(x, FX, FT);

type CrateDef = { player: string; desc: string; date: string; signal?: SignalKey; relevance?: "high" | "moderate" | "low"; fate: "vault" | "reject" | "drop" };
const CRATES: CrateDef[] = [
  { player: "Meta", desc: "Crawl terms may reach news sites", date: fmtDate(SNAP.crates.meta.date), signal: SNAP.crates.meta.signal as SignalKey, relevance: SNAP.crates.meta.relevance as "high", fate: "vault" },
  { player: "TVBS", desc: `Election-night stream, ${SNAP.s2.youtube.tvbs.views_million}M views`, date: fmtDate(SNAP.crates.tvbs.date), signal: SNAP.crates.tvbs.signal as SignalKey, relevance: SNAP.crates.tvbs.relevance as "moderate", fate: "vault" },
  { player: "Other", desc: "Gadget launch", date: COPY.s5.example, fate: "reject" },
  { player: "Rival", desc: "No source page found", date: COPY.s5.example, signal: "neutral", relevance: "low", fate: "drop" },
];

const crateView = (k: number, t: number) => {
  const land = LAND0 + k * DT, tau = land - FALL;
  if (t < tau) return null;
  const def = CRATES[k];
  let x: number, y = CRATE_CY, rotate = 0, scale = 1, opacity = 1;
  if (t < land) {
    const p = (t - tau) / FALL;
    x = X0 - 200 * k;
    y = 380 + (CRATE_CY - 380) * p * p;
  } else {
    x = front(t) - k * SPACING;
  }
  let stamp = k === 2 ? 0 : ramp(x, SC2 - 30, SC2 + 90);
  let mark: { text: string; colour: string; progress: number } | undefined;
  if (def.fate === "reject") {
    mark = { text: COPY.s5.offTopic, colour: SIGNAL.neutral, progress: ramp(x, SC2 - 40, SC2 + 60) };
    const tf = invFront(CHUTE + k * SPACING);
    if (t > tf) { const q = ramp(t, tf, tf + 26); x = CHUTE + 70 * q; y = CRATE_CY + 130 * q; rotate = 22 * q; scale = 1 - 0.4 * q; opacity = 1 - q; }
  } else {
    const at3 = ramp(x, SC3 - 40, SC3 + 60);
    if (def.fate === "vault") {
      mark = { text: COPY.s5.verified, colour: STATUS.approved, progress: at3 };
      const into = ramp(x, VAULT - 40, VAULT + 130);
      scale = 1 - 0.35 * into; opacity = 1 - into;
    } else {
      mark = { text: COPY.s5.drop, colour: STATUS.rejected, progress: at3 };
      const tf = invFront(DROP + k * SPACING);
      if (t > tf) { const q = ramp(t, tf, tf + 22); x = DROP + 60 * q; y = CRATE_CY + 130 * q; rotate = 18 * q; scale = 1 - 0.4 * q; opacity = 1 - q; }
    }
  }
  return { def, x, y, rotate, scale, opacity, stamp, mark };
};

// --- Small pieces ---
const Sign: React.FC<{ zone: number; text: string }> = ({ zone, text }) => (
  <div style={{ position: "absolute", left: zx(zone, 0), width: ZW, top: 50, display: "flex", justifyContent: "center" }}>
    <div style={{ padding: "4px 40px 8px", borderRadius: 20, background: COLORS.bgTop, border: `5px solid ${COLORS.cyan}`, fontFamily: FONTS.en, fontWeight: 800, fontSize: 64, color: COLORS.text, boxShadow: `0 0 30px ${COLORS.cyan}44` }}>{text}</div>
  </div>
);

const Lock: React.FC<{ size?: number }> = ({ size = 48 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48">
    <rect x={9} y={21} width={30} height={22} rx={5} fill={COLORS.bgTop} stroke={SIGNAL.competition} strokeWidth={4} />
    <path d="M15 21 V15 a9 9 0 0 1 18 0 V21" fill="none" stroke={SIGNAL.competition} strokeWidth={4} />
  </svg>
);

const Pipe: React.FC<{ x: number; label: string; blocked?: boolean }> = ({ x, label, blocked }) => (
  <>
    <div style={{ position: "absolute", left: x - 90, top: 215, width: 180, height: 125, boxSizing: "border-box", borderRadius: "14px 14px 0 0", background: COLORS.panel, border: `5px solid ${blocked ? SIGNAL.competition : COLORS.panelEdge}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", fontFamily: FONTS.en, fontWeight: 700, fontSize: 28, lineHeight: 1.15, color: COLORS.text, padding: "0 8px" }}>
      {label.split(" ").map((w, i) => <div key={i}>{w}</div>)}
    </div>
    <div style={{ position: "absolute", left: x - 100, top: 340, width: 200, height: 14, borderRadius: 7, background: blocked ? SIGNAL.competition : STATUS.approved }} />
    {blocked ? <div style={{ position: "absolute", left: x - 24, top: 366 }}><Lock /></div> : null}
  </>
);

const Vault: React.FC<{ x: number; y: number; w: number; h: number; label: string; sub?: string }> = ({ x, y, w, h, label, sub }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: h, boxSizing: "border-box", borderRadius: 24, background: COLORS.panel, border: `6px solid ${COLORS.cyan}`, fontFamily: FONTS.en, color: COLORS.text, textAlign: "center", padding: 18, boxShadow: `0 0 30px ${COLORS.cyan}44` }}>
    <div style={{ fontSize: sub ? 36 : 30, fontWeight: 800 }}>{label}</div>
    {sub ? <div style={{ fontSize: 34, fontWeight: 800, marginTop: 4 }}>{sub}</div> : null}
    {sub ? <svg width={150} height={150} viewBox="0 0 100 100" style={{ marginTop: 40 }}><circle cx={50} cy={50} r={40} fill="none" stroke={COLORS.cyan} strokeWidth={6} />{[0, 60, 120].map((a) => <line key={a} x1={50} y1={14} x2={50} y2={86} stroke={COLORS.cyan} strokeWidth={5} transform={`rotate(${a} 50 50)`} />)}<circle cx={50} cy={50} r={9} fill={COLORS.cyan} /></svg> : null}
  </div>
);

const Laptop: React.FC<{ x: number; y: number; lit: number; headline: string }> = ({ x, y, lit, headline }) => {
  const box = (bx: number, by: number, w: number, h: number, label: string) => (
    <div key={label} style={{ position: "absolute", left: bx, top: by, width: w, height: h, boxSizing: "border-box", borderRadius: 10, border: `3px solid ${COLORS.panelEdge}`, background: "#0F1E45", fontFamily: FONTS.en, fontWeight: 700, fontSize: 28, color: COLORS.text, padding: "6px 12px" }}>{label}</div>
  );
  const [h1, h2, h3, h4] = COPY.s5.harborPanels;
  return (
    <div style={{ position: "absolute", left: x, top: y, opacity: 0.35 + 0.65 * lit }}>
      <div style={{ position: "relative", width: 800, height: 380, boxSizing: "border-box", borderRadius: 20, background: "#0A1228", border: `8px solid ${COLORS.panelEdge}`, boxShadow: `0 0 ${lit * 60}px ${lit * 10}px ${COLORS.cyan}55` }}>
        {box(16, 14, 748, 92, h1)}
        <div style={{ position: "absolute", left: 28, top: 52, display: "flex", alignItems: "center", gap: 16 }}>
          <Tag kind="approved" size={26} />
          <span style={{ fontFamily: FONTS.en, fontSize: 28, color: COLORS.textDim }}>{headline}</span>
        </div>
        {[0, 1, 2].map((i) => <div key={i} style={{ position: "absolute", left: 32, top: 168 + i * 40, width: 300 - i * 70, height: 12, borderRadius: 6, background: COLORS.panelEdge }} />)}
        {box(16, 120, 364, 226, h2)}
        {box(396, 120, 368, 107, h3)}
        {box(396, 239, 368, 107, h4)}
      </div>
      <div style={{ width: 920, height: 22, marginLeft: -60, borderRadius: "0 0 40px 40px", background: COLORS.panelEdge }} />
    </div>
  );
};

/** Clock face with a gentle hand. */
const Clock: React.FC<{ x: number; y: number; f: number }> = ({ x, y, f }) => (
  <svg width={180} height={180} style={{ position: "absolute", left: x - 90, top: y - 90 }}>
    <circle cx={90} cy={90} r={80} fill={COLORS.bgTop} stroke={COLORS.cyan} strokeWidth={6} />
    {Array.from({ length: 12 }, (_, i) => <line key={i} x1={90} y1={18} x2={90} y2={28} stroke={COLORS.textDim} strokeWidth={4} transform={`rotate(${i * 30} 90 90)`} />)}
    <line x1={90} y1={90} x2={90} y2={34} stroke={COLORS.text} strokeWidth={6} strokeLinecap="round" transform={`rotate(${f * 1.5} 90 90)`} />
    <line x1={90} y1={90} x2={90} y2={56} stroke={COLORS.text} strokeWidth={8} strokeLinecap="round" transform={`rotate(${f * 0.125 + 60} 90 90)`} />
  </svg>
);

const Timer: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <svg width={64} height={64} viewBox="0 0 64 64" style={{ position: "absolute", left: x, top: y }}>
    <circle cx={32} cy={36} r={22} fill="none" stroke={COLORS.cyan} strokeWidth={5} />
    <line x1={32} y1={36} x2={32} y2={22} stroke={COLORS.cyan} strokeWidth={5} strokeLinecap="round" />
    <line x1={32} y1={36} x2={42} y2={40} stroke={COLORS.cyan} strokeWidth={5} strokeLinecap="round" />
    <rect x={26} y={4} width={12} height={8} rx={3} fill={COLORS.cyan} />
  </svg>
);

const Beam: React.FC<{ x1: number; y1: number; x2: number; y2: number; opacity: number; w?: number }> = ({ x1, y1, x2, y2, opacity, w = 90 }) => (
  <svg width={ZW * 8} height={1080} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
    <polygon points={`${x1},${y1} ${x2 - w / 2},${y2} ${x2 + w / 2},${y2}`} fill={COLORS.cyan} opacity={opacity * 0.4} />
  </svg>
);

const RunNow: React.FC<{ x: number; y: number; glow: number }> = ({ x, y, glow }) => (
  <div style={{ position: "absolute", left: x, top: y, width: 190, height: 64, boxSizing: "border-box", borderRadius: 32, background: COLORS.cyan, color: COLORS.bgTop, fontFamily: FONTS.en, fontWeight: 800, fontSize: 32, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 0 ${10 + glow * 40}px ${glow * 8}px ${COLORS.cyan}88` }}>{COPY.s5.runNow}</div>
);

const PLATFORM_PLATES = SNAP.verdicts.map((v) => ({ label: `${v.platform}: ${v.label}`, colour: v.verdict === "both" ? SIGNAL.both : SIGNAL.neutral, status: v.status }));
const RIVAL_PLATES = SNAP.outlets.filter((o) => o.outlet !== "NOWnews").concat(SNAP.outlets.filter((o) => o.outlet === "NOWnews")).map((o) => ({ label: `${o.outlet}: ${o.label}`, colour: o.monitoring_priority === "priority" ? SIGNAL.competition : SIGNAL.neutral, status: o.status }));
const plateOrder = ["Google", "LINE", "YouTube", "Meta"];
const PLATFORMS_ORDERED = plateOrder.map((p) => PLATFORM_PLATES.find((x) => x.label.startsWith(p))!);

/** S5 The News Factory: one belt, eight zones, a camera that pans zone by zone. */
export const S5Factory: React.FC = () => {
  const f = useCurrentFrame();
  const cam = Z.slice(1).reduce((sum, z) => sum + ZW * ease(f, z - PAN, z), 0);
  const pulse = 0.5 + 0.5 * Math.sin(f / 14);

  // crates
  const crates = CRATES.map((_, k) => ({ k, v: crateView(k, f) })).filter((c) => c.v);
  const scanI = Math.max(0, ...crates.map((c) => 1 - Math.min(1, Math.abs((c.v!.x - SC2) / 220))));
  const stationI = Math.max(0, ...crates.map((c) => 1 - Math.min(1, Math.abs((c.v!.x - SC3) / 260))));

  // Z4 plates
  const lt3 = f - Z[3];
  // Z5 two-key panel
  const lt4 = f - Z[4];
  const kv4 = ease(lt4, 8, 30) + ease(lt4, 36, 58);
  const metaReq = ramp(lt4, 66, 72);
  const metaGo = ease(lt4, 80, 100);
  const metaBack = ease(lt4, 112, 124);
  // Z6 cards
  const lt5 = f - Z[5];
  // Z7 two-key panel and roll-on
  const lt6 = f - Z[6];
  const kv6 = ease(lt6, 2, 14) + ease(lt6, 14, 26);
  // Z8
  const lt7 = f - Z[7];
  const stop = Math.sin(Math.PI * ramp(f, Z[7] + 100, Z[7] + 128)); // one red flash, then it resets

  const cap = (kv: number): string => (kv >= 1.9 ? COPY.s5.approve2 : kv >= 0.9 ? COPY.s5.approve1 : "");
  const approvedItems = [
    { label: "REC-001 Card", key: "REC-001" },
    { label: "REC-007 Card", key: "REC-007" },
    { label: `${SNAP.headline.week.replace("2026-", "")} Brief`, key: "brief" },
    { label: `${SNAP.headline.week.replace("2026-", "")} Headline`, key: "headline" },
  ];
  const card003 = SNAP.cards.find((c) => c.rec_id === "REC-003")!;

  // approved items: stacked in Z7, drop to the belt, roll to the lighthouse door and rise into it (left edge x)
  const ROLL0 = Z[6] + 34, ITEM_W = 320, ROLL_V = 24;
  const itemView = (i: number) => {
    const t0 = ROLL0 + i * 7;
    const stackX = zx(6, 650), stackY = 220 + i * 84, beltY = BELT_Y - 76;
    const doorLeft = zx(7, 330) - ITEM_W / 2;
    const drop = ease(f, t0, t0 + 14);
    const arrive = t0 + 14 + (doorLeft - stackX) / ROLL_V;
    const rise = ramp(f, arrive, arrive + 36);
    if (f >= arrive) return { x: doorLeft, y: beltY - (beltY - 300) * rise, opacity: 1 - rise };
    return { x: stackX + Math.max(0, f - (t0 + 14)) * ROLL_V, y: stackY + (beltY - stackY) * drop, opacity: 1 };
  };

  return (
    <Stage>
      <div style={{ position: "absolute", left: 0, top: 0, width: ZW * 8, height: 1080, transform: `translateX(${-cam}px)` }}>
        <Conveyor x={0} y={BELT_Y} width={ZW * 8} phase={front(f) * 0.6} />

        {/* ---------- Z1 Intake ---------- */}
        <Sign zone={0} text={COPY.s5.zones.intake} />
        <div style={{ position: "absolute", left: 250, top: 150, padding: "2px 22px", borderRadius: 999, background: COLORS.bgTop, border: `4px solid ${STATUS.approved}`, fontFamily: FONTS.en, fontWeight: 700, fontSize: 30, color: COLORS.text }}>{COPY.s5.robotsOk}</div>
        {[["YouTube API", 268], ["Team Records", 468], ["App Stores", 668], ["Rival Sites", 868], ["Platform Newsrooms", 1068], ["Reuters Figures", 1268]].map(([l, x]) => <Pipe key={l} x={x as number} label={l as string} />)}
        <Pipe x={1468} label={COPY.s5.blockedPipe} blocked />
        <Clock x={1700} y={300} f={f} />
        <div style={{ position: "absolute", left: 1550, width: 300, top: 400, textAlign: "center", fontFamily: FONTS.en, fontWeight: 800, fontSize: 34, color: COLORS.text }}>{COPY.s5.dailyCollect}</div>
        <RunNow x={1605} y={470} glow={pulse} />

        {/* ---------- Z2 Evidence Analyst ---------- */}
        <Sign zone={1} text={COPY.s5.zones.analyst} />
        <Beam x1={zx(1, 325)} y1={247} x2={SC2} y2={CRATE_CY - CRATE_H / 2} opacity={scanI} />
        <Robot x={zx(1, 130)} y={140} name={AGENT_NAMES.analyst} model={MODEL_BADGE.analyst} eye={0.5 + 0.5 * scanI} arm={scanI} />
        <div style={{ position: "absolute", left: zx(1, 1000), top: BELT_Y + 40, width: 360, height: 60, boxSizing: "border-box", borderRadius: "0 0 30px 30px", background: COLORS.panel, border: `5px solid ${STATUS.rejected}`, borderTop: "none", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONTS.en, fontWeight: 800, fontSize: 32, color: COLORS.text }}>{COPY.s5.rejectedChute}</div>
        <div style={{ position: "absolute", left: zx(1, 1380), top: BELT_Y + 44 }}><Tag kind="rejected" text={COPY.s5.reason} size={28} /></div>

        {/* ---------- Z3 H2 Data Check ---------- */}
        <Sign zone={2} text={COPY.s5.zones.h2} />
        <InspectionStation x={zx(2, 350)} y={170} label={`${COPY.s5.zones.h2}: Peter`} light={stationI} check={ramp(stationI, 0.2, 0.8)} />
        <div style={{ position: "absolute", left: zx(2, 830), top: 330, width: 250, height: 150, boxSizing: "border-box", borderRadius: 14, background: COLORS.panel, border: `4px solid ${stationI > 0.2 ? COLORS.cyan : COLORS.panelEdge}`, fontFamily: FONTS.en, fontWeight: 700, fontSize: 30, color: COLORS.text, padding: 14 }}>
          {COPY.s5.sourcePage}
          {[0, 1, 2].map((i) => <div key={i} style={{ height: 10, borderRadius: 5, background: COLORS.panelEdge, marginTop: 12, width: `${90 - i * 18}%` }} />)}
        </div>
        <Vault x={zx(2, 1320)} y={300} w={470} h={440} label={`${COPY.s5.verifiedData}:`} sub={`${SNAP.counts.events} Events, ${SNAP.counts.figures} Figures`} />

        {/* ---------- Z4 Research Synthesist ---------- */}
        <Sign zone={3} text={COPY.s5.zones.synthesist} />
        <Robot x={zx(3, 130)} y={140} name={AGENT_NAMES.synthesist} model={MODEL_BADGE.synthesist} eye={0.6 + 0.4 * pulse} arm={pulse * (lt3 > 0 && lt3 < 110 ? 1 : 0)} />
        <div style={{ position: "absolute", left: zx(3, 330), top: 440, width: 170, height: 6, borderRadius: 3, background: COLORS.cyan, opacity: 0.35 + 0.5 * pulse }} />
        <div style={{ position: "absolute", left: zx(3, 500), top: 330, width: 240, height: 230, boxSizing: "border-box", borderRadius: 20, background: COLORS.panel, border: `5px solid ${COLORS.cyan}`, fontFamily: FONTS.en, fontWeight: 800, fontSize: 30, color: COLORS.text, textAlign: "center", padding: "78px 8px 0" }}>{COPY.s5.verifiedData}</div>
        {[...PLATFORMS_ORDERED, ...RIVAL_PLATES].map((p, i) => {
          const col = i < 4 ? i % 2 : i === 6 ? 0 : (i - 4) % 2;
          const row = i < 4 ? Math.floor(i / 2) : i === 6 ? 3 : 2;
          const w = i === 6 ? 700 : 490;
          return <Plate key={p.label} x={zx(3, 810 + col * 510)} y={190 + row * 96} w={w} label={p.label} colour={p.colour} status="draft" progress={ease(lt3, 16 + i * 11, 30 + i * 11)} />;
        })}

        {/* ---------- Z5 H3 Ratings Check ---------- */}
        <Sign zone={4} text={COPY.s5.zones.h3} />
        <TwoKeyPanel x={zx(4, 110)} y={240} keys={kv4} caption={cap(kv4)} />
        {[PLATFORMS_ORDERED[0], PLATFORMS_ORDERED[1], PLATFORMS_ORDERED[3]].map((p, i) => {
          const isMeta = p.label.startsWith("Meta");
          const approved = !isMeta && kv4 >= 2;
          const hidden = isMeta ? metaGo * (1 - metaBack) : 0;
          const status = isMeta ? (metaBack > 0.5 ? "draft" : metaReq > 0.5 ? "draft" : "draft") : approved ? "approved" : "draft";
          const text = isMeta ? (metaBack > 0.5 ? COPY.s5.draft0 : metaReq > 0.5 ? COPY.s5.requestChanges : undefined) : undefined;
          return <Plate key={p.label} x={zx(4, 640)} y={230 + i * 100} w={isMeta ? 640 : 500} label={p.label} colour={p.colour} status={status} statusText={text} progress={1 - hidden} dashed={isMeta && metaReq > 0.5} />;
        })}
        <svg width={ZW * 8} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
          <path d={`M${zx(4, 1290)} 430 C${zx(4, 1360)} 430 ${zx(4, 1360)} 560 ${zx(4, 1420)} 560`} fill="none" stroke={COLORS.cyan} strokeWidth={5} strokeDasharray="4 16" strokeLinecap="round" opacity={metaReq} />
          <path d={`M${zx(4, 1420)} 600 C${zx(4, 1330)} 640 ${zx(4, 1180)} 560 ${zx(4, 1290)} 470`} fill="none" stroke={COLORS.cyan} strokeWidth={5} strokeDasharray="4 16" strokeLinecap="round" opacity={metaReq} />
        </svg>
        <Robot x={zx(4, 1440)} y={140} name={AGENT_NAMES.synthesist} model={MODEL_BADGE.synthesist} eye={0.5 + 0.5 * ramp(lt4, 96, 108) * (1 - metaBack)} />
        <div style={{ position: "absolute", left: zx(4, 640), top: 540, opacity: metaReq }}><Tag kind="unverified" text={COPY.s5.example} size={28} /></div>
        <RunNow x={zx(4, 1040)} y={630} glow={ramp(lt4, 96, 104) * (1 - metaBack)} />
        <Timer x={zx(4, 1250)} y={630} />
        {metaGo > 0 && metaGo < 1 ? <Plate x={zx(4, 640) + (zx(4, 1440) - zx(4, 640)) * metaGo * 0.8} y={330 + 130 * metaGo} w={300} h={70} label="Meta" colour={SIGNAL.neutral} status="draft" statusText={COPY.s5.requestChanges.split(" ")[0]} /> : null}

        {/* ---------- Z6 Business Strategist ---------- */}
        <Sign zone={5} text={COPY.s5.zones.strategist} />
        <Robot x={zx(5, 110)} y={140} name={AGENT_NAMES.strategist} model={MODEL_BADGE.strategist} eye={0.6 + 0.4 * pulse} arm={pulse * (lt5 > 0 && lt5 < 125 ? 1 : 0)} />
        {SNAP.cards.map((c, i) => (
          <ActionCard key={c.rec_id} x={zx(5, 520 + i * 440)} y={220} id={c.rec_id} title={c.title} priority={c.priority_label} horizon={c.horizon_label} status={c.status as "approved" | "draft"} progress={ease(lt5, 18 + i * 28, 42 + i * 28)} />
        ))}

        {/* ---------- Z7 H4 Publication Check ---------- */}
        <Sign zone={6} text={COPY.s5.zones.h4} />
        <TwoKeyPanel x={zx(6, 110)} y={240} keys={kv6} caption={cap(kv6)} />
        <div style={{ position: "absolute", left: zx(6, 120), top: 470, width: 440, fontFamily: FONTS.en, fontSize: 30, color: COLORS.textDim, textAlign: "center" }}>Cards · Brief · Headline</div>
        <div style={{ position: "absolute", left: zx(6, 1390), top: 520, width: 340, height: 200, boxSizing: "border-box", borderRadius: "0 0 28px 28px", border: `5px solid ${STATUS.rejected}`, borderTop: "none", background: COLORS.panel, textAlign: "center", fontFamily: FONTS.en, fontWeight: 800, fontSize: 32, color: COLORS.text, paddingTop: 20 }}>
          {COPY.s5.rejectedChute}
          <div style={{ marginTop: 14 }}><Tag kind="rejected" text={COPY.s5.reason} size={28} /></div>
        </div>
        <Plate x={zx(6, 650)} y={220 + 4 * 84} w={ITEM_W + 60} h={70} label="REC-003 Card" colour={COLORS.cyan} status={card003.status as "draft"} />
        {approvedItems.map((it, i) => {
          const v = itemView(i);
          return v.opacity > 0 ? <Plate key={it.key} x={v.x} y={v.y} w={ITEM_W} h={70} label={it.label} colour={COLORS.cyan} status={kv6 >= 2 ? "approved" : "draft"} progress={v.opacity} /> : null;
        })}

        {/* ---------- Z8 ET Lighthouse ---------- */}
        <Sign zone={7} text={COPY.s5.zones.lighthouse} />
        <div style={{ position: "absolute", left: zx(7, 0), top: 0 }}>
          <Lighthouse id="s5" x={330} y={800} height={560} beamDeg={5 + 3 * Math.sin(f / 30)} beamOn={ramp(lt7, 20, 50)} beamLen={1250} spread={9} twin={false} glow={0.5 + 0.5 * ramp(lt7, 10, 40)} />
        </div>
        <Laptop x={zx(7, 880)} y={190} lit={ease(lt7, 30, 60)} headline={SNAP.headline.week.replace("2026-", "")} />
        <div style={{ position: "absolute", left: zx(7, 880), top: 612, width: 840, opacity: ease(lt7, 70, 90) }}>
          <div style={{ fontFamily: FONTS.en, fontWeight: 700, fontSize: 32, color: COLORS.text, display: "flex", alignItems: "center", gap: 14 }}>
            <Lock size={40} />{COPY.s5.readOnly}
          </div>
          <div style={{ marginTop: 14, fontFamily: FONTS.en, fontWeight: 700, fontSize: 32, color: COLORS.text, display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 36, height: 36, borderRadius: 18, background: stop > 0.05 ? SIGNAL.competition : COLORS.panelEdge, boxShadow: `0 0 ${stop * 30}px ${stop * 8}px ${SIGNAL.competition}99` }} />{COPY.s5.proLimit}
          </div>
        </div>
      </div>

      {/* crates ride the belt in world space */}
      <div style={{ position: "absolute", left: 0, top: 0, width: ZW * 8, height: 1080, transform: `translateX(${-cam}px)` }}>
        {crates.map(({ k, v }) => <Crate key={k} x={v!.x} y={v!.y} player={v!.def.player} desc={v!.def.desc} date={v!.def.date} signal={v!.def.signal} stamp={v!.stamp} relevance={v!.def.relevance} mark={v!.mark} rotate={v!.rotate} scale={v!.scale} opacity={v!.opacity} />)}
      </div>
    </Stage>
  );
};

