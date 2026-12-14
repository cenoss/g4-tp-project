// One role reaction per member, drawn as accent strokes around the 168-unit photo circle (centre 84,84).
// Decorative only (aria-hidden by the caller); each plays once and fades (team.css, .tm-react).
const R = {
  // Web app and AI: code brackets slide out of the ring, a caret blinks, a spark node fires.
  aldrin: () => (
    <>
      <text className="r-code r-left" x="-6" y="96" textAnchor="end">&lt;</text>
      <text className="r-code r-right" x="174" y="96">/&gt;</text>
      <rect className="r-caret" x="214" y="72" width="3" height="28" rx="1" />
      <g className="r-spark">
        <circle cx="84" cy="-12" r="5" />
        <path d="M84 -26v-8M70 -18l-6-5M98 -18l6-5" />
      </g>
    </>
  ),
  // UI/UX and data viz: the ring redraws as a three-part arc chart, bars rise, swatches pop.
  helena: () => (
    <>
      <circle className="r-arc r-arc-1" cx="84" cy="84" r="96" pathLength="100" />
      <circle className="r-arc r-arc-2" cx="84" cy="84" r="96" pathLength="100" />
      <circle className="r-arc r-arc-3" cx="84" cy="84" r="96" pathLength="100" />
      <g className="r-bars"><rect x="176" y="118" width="8" height="30" rx="1" /><rect x="188" y="104" width="8" height="44" rx="1" /><rect x="200" y="88" width="8" height="60" rx="1" /></g>
      <g className="r-swatches"><circle cx="-10" cy="30" r="6" /><circle cx="-20" cy="52" r="6" /><circle cx="-12" cy="74" r="6" /></g>
    </>
  ),
  // Data and pipeline: records flow down a pipe into the photo while the ring fills like a progress bar.
  adam: () => (
    <>
      <path className="r-pipe" d="M-28 30 H10 Q24 30 24 44" />
      <circle className="r-dot r-dot-1" cx="-24" cy="30" r="5" />
      <circle className="r-dot r-dot-2" cx="-24" cy="30" r="5" />
      <circle className="r-dot r-dot-3" cx="-24" cy="30" r="5" />
      <circle className="r-fill" cx="84" cy="84" r="96" pathLength="100" />
    </>
  ),
  // Validator: a check ticks on and a stamp lands with a small bounce.
  calista: ({ stamp }) => (
    <>
      <path className="r-check" d="M150 6 l14 14 l28 -30" pathLength="100" />
      <g className="r-stamp">
        <rect x="-40" y="146" width="104" height="34" rx="4" />
        <text x="12" y="169" textAnchor="middle">{stamp}</text>
      </g>
    </>
  ),
  // i18n and editing: a speech bubble flips to the other language and back, starting in the reader's own.
  bella: ({ greet }) => (
    <>
      <g className="r-bubble">
        <path d="M150 -24 h56 a10 10 0 0 1 10 10 v26 a10 10 0 0 1 -10 10 h-36 l-12 12 v-12 h-8 a10 10 0 0 1 -10 -10 v-26 a10 10 0 0 1 10 -10 z" />
        <text className="r-hi" x="178" y="6" textAnchor="middle">{greet[0]}</text>
        <text className="r-ni" x="178" y="6" textAnchor="middle">{greet[1]}</text>
      </g>
    </>
  ),
};

export default function Reaction({ id, stamp, greet }) {
  const Body = R[id];
  return (
    <svg className={`tm-react tm-react-${id}`} viewBox="-48 -48 264 264" aria-hidden focusable="false">
      <Body stamp={stamp} greet={greet} />
    </svg>
  );
}
