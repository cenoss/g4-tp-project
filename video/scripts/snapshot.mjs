// Builds src/data/snapshot.json from ../dashboard/public/data (the only source of numbers in the video),
// prints a table of every value used, and flags differences from the values quoted in the brief.
// Scenes read snapshot.json; no number is hardcoded in a scene.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = join(root, "..", "dashboard", "public", "data");
const json = (f) => JSON.parse(readFileSync(join(dataDir, f), "utf8"));

// Minimal CSV parser (quoted fields, doubled quotes, CRLF).
const parseCsv = (text) => {
  const rows = [];
  let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
};

const events = json("events.json");
const figures = parseCsv(readFileSync(join(dataDir, "figures.csv"), "utf8"));
const verdicts = json("verdicts.json");
const outlets = json("outlets.json");
const recs = json("recommendations.json");
const briefs = json("watch_briefs.json");
const manifest = json("manifest.json");

const one = (list, what) => {
  if (list.length !== 1) throw new Error(`Expected exactly one ${what}, found ${list.length}`);
  return list[0];
};
const fig = (subject, metric, period, detail) =>
  one(figures.filter((f) => f.subject === subject && f.metric === metric && f.period === period && (detail === undefined || f.detail === detail)), `figure ${subject}/${metric}/${period}`);
const figRef = (f) => ({ figure_id: f.figure_id, value: Number(f.value), unit: f.unit, source_name: f.source_name, period: f.period });
const evRef = (e) => ({ event_id: e.event_id, date: e.event_date, actor: e.actor, signal: e.signal, relevance: e.relevance, summary_en: e.summary_en });
const ev = (date, actor, pattern) =>
  evRef(one(events.filter((e) => e.event_date === date && e.actor === actor && (!pattern || pattern.test(e.summary_en))), `event ${actor} ${date}`));
const dnrShort = (name) => name.replace("Reuters Institute Digital News Report", "Reuters Institute DNR");

// --- Verdict and outlet display labels (mapped from data values; unknown values stop the build) ---
const verdictLabel = { both: "Both", none: "No Verdict Yet", cooperation: "Cooperation", competition: "Competition" };
const verdictsOut = verdicts.map((v) => {
  if (!(v.verdict in verdictLabel)) throw new Error(`Unknown verdict value: ${v.verdict}`);
  return {
    platform: v.platform, verdict: v.verdict, label: verdictLabel[v.verdict],
    cooperation_value: v.cooperation_value, competition_pressure: v.competition_pressure,
    status: v.status, approvals: v.approvals ?? [],
  };
});
const outletsOut = outlets.filter((o) => o.outlet !== "ETtoday").map((o) => {
  const insufficient = o.market_commonality === "insufficient_evidence" || o.resource_similarity === "insufficient_evidence";
  const label = o.monitoring_priority === "priority" ? "Priority" : insufficient ? "Insufficient Evidence" : null;
  if (!label) throw new Error(`Outlet ${o.outlet}: no display label for priority=${o.monitoring_priority}`);
  return {
    outlet: o.outlet, market_commonality: o.market_commonality, resource_similarity: o.resource_similarity,
    monitoring_priority: o.monitoring_priority, label, status: o.status, approvals: o.approvals ?? [],
  };
});

// --- Action cards. Titles are editorial short forms of action_en (the data has no short title). ---
const CARD_IDS = { "REC-001": "Monthly Traffic-by-Channel Report", "REC-003": "Seek a Place in the Google Taiwan News AI Lab", "REC-007": "Next Major Live Event as One Package" };
const label = (s) => s.split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
const cards = Object.entries(CARD_IDS).map(([id, title]) => {
  const r = one(recs.filter((x) => x.rec_id === id), id);
  return {
    rec_id: id, title, action_en: r.action_en, priority: r.priority, priority_label: label(r.priority),
    horizon: r.horizon, horizon_label: label(r.horizon), status: r.status, approvals: r.approvals ?? [], player: r.player,
  };
});

// --- Reuters Institute figures ---
const OUTLETS3 = ["ETtoday", "TVBS", "SETN"];
const reuters = {
  year: "2026",
  weekly_use: Object.fromEntries(OUTLETS3.map((o) => [o, figRef(fig(o, "weekly_use_pct", "2026", "online"))])),
  trust: Object.fromEntries(OUTLETS3.map((o) => [o, figRef(fig(o, "trust_pct", "2026", ""))])),
  ettoday_trust_series: ["2024", "2025", "2026"].map((y) => figRef(fig("ETtoday", "trust_pct", y, ""))),
};
for (const f of [...Object.values(reuters.weekly_use), ...Object.values(reuters.trust), ...reuters.ettoday_trust_series]) f.source_short = dnrShort(f.source_name);

// --- YouTube uploads, Nov 2026 ---
const youtube_uploads = Object.fromEntries(
  ["ETtoday", "TVBS", "SETN", "NOWnews"].map((o) => [o, figRef(fig(o, "youtube_videos", "2026-11", "all"))]),
);

// --- Four S2 platform-flip examples, found by date and actor ---
const s2 = {
  google: { from: ev("2026-09-17", "Google"), to: ev("2026-11-13", "Google", /Gemini/) },
  meta: { terms: ev("2026-10-23", "Meta"), hold: ev("2026-11-19", "Meta") },
  line: { reuters: ev("2026-11-13", "LINE", /Reuters/) },
  youtube: { tvbs: ev("2026-11-28", "TVBS") },
};
// TVBS view count parsed from the event text (the scene shows it as "6.59M").
s2.youtube.tvbs.views_million = Number(/([\d.]+) million views/.exec(s2.youtube.tvbs.summary_en)?.[1]);
if (!Number.isFinite(s2.youtube.tvbs.views_million)) throw new Error("Could not read TVBS view count from the event text");
// Example moves that ride the factory conveyor (S5), found by id.
const evById = (id) => evRef(one(events.filter((e) => e.event_id === id), id));
const crates = { meta: evById("EV-20261023-001"), tvbs: evById("EV-20261128-001"), youtube: evById("EV-20261001-004") };
const dayGap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
s2.meta.days_on_hold_gap = dayGap(s2.meta.terms.date, s2.meta.hold.date);

// --- W48 headline ---
const w48 = one(briefs.filter((b) => b.week === "2026-W48"), "W48 brief");
const headline = { week: w48.week, text_en: w48.headline_en, status: w48.status, approved_by: w48.approved_by ?? null };

// --- Counts ---
const counts = {
  events: events.length,
  figures: figures.length,
  events_checked: events.filter((e) => e.checked_by).length,
  figures_checked: figures.filter((f) => f.checked_by).length,
  version: manifest.version, run_date: manifest.run_date, sample: manifest.sample,
};

// --- N5 facts check: each spoken claim against the data ---
const hasEv = (pred) => events.filter(pred).map((e) => e.event_id);
const googleTraffic = figures.filter((f) => f.subject === "ETtoday" && /referral|traffic|search/i.test(f.metric + f.detail));
const lineCarriage = hasEv((e) => /ETtoday/.test(e.summary_en) && /LINE/.test(e.summary_en));
const googleAi = hasEv((e) => e.actor === "Google" && /AI Mode|AI Overviews|Gemini|AI answers/i.test(e.summary_en));
const googleCoop = hasEv((e) => e.actor === "Google" && e.signal === "cooperation");
const verdictOf = (p) => verdictsOut.find((v) => v.platform === p)?.verdict;
const rw = reuters.weekly_use, rt = reuters.trust;
const facts = [
  { sentence: 5, claim: "Google sends readers", result: googleTraffic.length ? "match" : "not_in_data", note: googleTraffic.length ? "" : `No verified figure of Google referral traffic to ETtoday. ${googleCoop.length} verified Google cooperation moves exist (tools and programmes). PRD Section 1 states the referral claim without data.` },
  { sentence: 5, claim: "its AI answers keep them", result: googleAi.length ? "partly" : "not_in_data", note: `${googleAi.length} verified Google AI-answer moves (${googleAi.join(", ")}). Approved Google verdict: no verified figure shows an effect on ETtoday's traffic.` },
  { sentence: 6, claim: "LINE TODAY carries ETtoday", result: lineCarriage.length ? "match" : "not_in_data", note: lineCarriage.length ? lineCarriage.join(", ") : "No verified record shows ETtoday on LINE TODAY (LINE verdict and REC-004 both say so)." },
  { sentence: 6, claim: "and now carries Reuters too", result: s2.line.reuters.summary_en.includes("Reuters") ? "match" : "differs", note: s2.line.reuters.event_id },
  { sentence: 24, claim: "ETtoday read more than TVBS", result: rw.ETtoday.value > rw.TVBS.value ? "match" : "differs", note: `${rw.ETtoday.value}% vs ${rw.TVBS.value}%` },
  { sentence: 24, claim: "but trusted less", result: rt.ETtoday.value < rt.TVBS.value ? "match" : "differs", note: `${rt.ETtoday.value}% vs ${rt.TVBS.value}%` },
  { sentence: 25, claim: "Google, LINE, YouTube are Both", result: ["Google", "LINE", "YouTube"].every((p) => verdictOf(p) === "both") ? "match" : "differs", note: verdictsOut.map((v) => `${v.platform}:${v.verdict}`).join(" ") },
  { sentence: 26, claim: "TVBS and SETN are Priority", result: outletsOut.filter((o) => o.monitoring_priority === "priority").map((o) => o.outlet).sort().join() === "SETN,TVBS" ? "match" : "differs", note: outletsOut.map((o) => `${o.outlet}:${o.label}`).join(" ") },
  { sentence: 26, claim: "they publish far more video", result: youtube_uploads.TVBS.value > youtube_uploads.ETtoday.value && youtube_uploads.SETN.value > youtube_uploads.ETtoday.value ? "match" : "differs", note: `Nov 2026 uploads: TVBS ${youtube_uploads.TVBS.value}, SETN ${youtube_uploads.SETN.value}, ETtoday ${youtube_uploads.ETtoday.value}` },
];

// --- Expected values quoted in the brief: any difference is flagged ---
const expected = [
  ["verified events", 32, counts.events], ["verified figures", 85, counts.figures],
  ["ETtoday weekly use %", 38, rw.ETtoday.value], ["ETtoday trust %", 46, rt.ETtoday.value],
  ["TVBS weekly use %", 31, rw.TVBS.value], ["TVBS trust %", 52, rt.TVBS.value],
  ["SETN weekly use %", 20, rw.SETN.value], ["SETN trust %", 36, rt.SETN.value],
  ["ETtoday trust 2024 %", 51, reuters.ettoday_trust_series[0].value], ["ETtoday trust 2026 %", 46, reuters.ettoday_trust_series[2].value],
  ["ETtoday Nov uploads", 957, youtube_uploads.ETtoday.value], ["TVBS Nov uploads", 5382, youtube_uploads.TVBS.value], ["SETN Nov uploads", 3490, youtube_uploads.SETN.value],
  ["Meta terms to hold, days", 27, s2.meta.days_on_hold_gap],
];
const differences = expected.filter(([, e, a]) => e !== a).map(([name, exp, actual]) => ({ name, expected: exp, actual }));

const snapshot = { generated_from: "dashboard/public/data", counts, verdicts: verdictsOut, outlets: outletsOut, cards, reuters, youtube_uploads, s2, crates, headline, facts, differences };
mkdirSync(join(root, "src", "data"), { recursive: true });
writeFileSync(join(root, "src", "data", "snapshot.json"), JSON.stringify(snapshot, null, 2) + "\n");

// --- Print ---
const rows = [
  ["events (rows)", counts.events], ["figures (rows)", counts.figures], ["data version", `${counts.version} (sample=${counts.sample})`],
  ...verdictsOut.map((v) => [`verdict ${v.platform}`, `${v.label} [${v.status}, approvals: ${v.approvals.length}]`]),
  ...outletsOut.map((o) => [`outlet ${o.outlet}`, `${o.label} [${o.status}, approvals: ${o.approvals.length}]`]),
  ...cards.map((c) => [`card ${c.rec_id}`, `${c.priority_label}, ${c.horizon_label} [${c.status}]  ${c.title}`]),
  ...OUTLETS3.map((o) => [`${o} use / trust 2026`, `${rw[o].value}% / ${rt[o].value}%  (${rw[o].source_short}; ${rw[o].figure_id}, ${rt[o].figure_id})`]),
  ["ETtoday trust 2024-2026", reuters.ettoday_trust_series.map((f) => `${f.period}: ${f.value}%`).join("  ")],
  ...Object.entries(youtube_uploads).map(([o, f]) => [`${o} uploads Nov 2026`, `${f.value}  (${f.figure_id})`]),
  ["S2 Google from", `${s2.google.from.date} ${s2.google.from.event_id} ${s2.google.from.signal}`],
  ["S2 Google to", `${s2.google.to.date} ${s2.google.to.event_id} ${s2.google.to.signal}`],
  ["S2 Meta terms / hold", `${s2.meta.terms.date} ${s2.meta.terms.event_id} / ${s2.meta.hold.date} ${s2.meta.hold.event_id}  (${s2.meta.days_on_hold_gap} days)`],
  ["S2 LINE Reuters", `${s2.line.reuters.date} ${s2.line.reuters.event_id}`],
  ["S2 YouTube TVBS", `${s2.youtube.tvbs.date} ${s2.youtube.tvbs.event_id}`],
  ["W48 headline", `${headline.status}, approved by ${headline.approved_by}`],
];
console.log("\nSNAPSHOT VALUES");
for (const [k, v] of rows) console.log(`  ${k.padEnd(28)} ${v}`);
console.log("\nN5 FACTS CHECK (spoken claims vs data)");
for (const f of facts) console.log(`  [${f.result.toUpperCase().padEnd(11)}] #${String(f.sentence).padEnd(2)} ${f.claim}  -- ${f.note}`);
console.log("\nDIFFERENCES FROM THE BRIEF'S EXPECTED VALUES");
if (!differences.length) console.log("  none");
for (const d of differences) console.log(`  ${d.name}: brief says ${d.expected}, data says ${d.actual}`);
const approvalNote = [...verdictsOut, ...outletsOut, ...cards].filter((x) => x.status === "approved" && x.approvals.length < 2).length;
console.log(`\nNOTE  ${approvalNote} items are status "approved" with fewer than 2 approvals (PRD requires two members; data has one). Shown as approved per R2.`);
