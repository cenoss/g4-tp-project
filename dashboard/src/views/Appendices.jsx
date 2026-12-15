import { useEffect, useMemo } from 'react';
import prd from '../../../G4_PRD.md?raw';
import { useI18n } from '../lib/i18n.jsx';
import { parseAppendices, inlineRuns } from '../lib/prdDoc.js';
import { setActiveSection, useActiveSection } from '../lib/spy.js';
import { useRoute } from '../lib/route.js';
import { Header } from '../components/ui.jsx';
import './appendices.css';

/**
 * Appendices (#/appendices, #/appendices/appendix-c …): the final PRD's appendices, read from G4_PRD.md at build time so
 * the page and the PRD never differ. The text is rendered as React elements (no HTML from the file). The appendix in
 * view marks its tab, as on the Warehouse.
 */
export default function Appendices() {
  const { t, lang } = useI18n();
  const apps = useMemo(() => parseAppendices(prd), []);
  const active = useActiveSection();
  const { section } = useRoute();

  // A link straight to one appendix: the app scrolls before this lazy page exists, so the page does it once it is drawn.
  useEffect(() => { if (section) document.getElementById(section)?.scrollIntoView({ block: 'start' }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const ratios = new Map();
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) ratios.set(en.target.id, en.isIntersecting ? en.intersectionRatio : 0);
      const best = [...ratios.entries()].sort((a, b) => b[1] - a[1])[0];
      if (best && best[1] > 0) setActiveSection(best[0]);
    }, { rootMargin: '-96px 0px -55% 0px', threshold: [0, 0.05, 0.25, 0.5] });
    apps.forEach((a) => { const el = document.getElementById(a.id); if (el) io.observe(el); });
    return () => { io.disconnect(); setActiveSection(null); };
  }, [apps]);

  return (
    <>
      <Header level={1} title={t('navAppendices')} desc={t('appxSub')} />
      <p className="appx-note">{t('appxNote')}</p>

      <nav className="sec-nav appx-nav no-print" aria-label={t('sectionsNav')}>
        <div className="tabs">
          {apps.map((a) => (
            <a key={a.id} className="tab" href={`#/appendices/${a.id}`} aria-current={active === a.id ? 'location' : undefined}>
              <span className="appx-letter" aria-hidden>{a.letter}</span>{t(`appx_${a.letter}`)}
            </a>
          ))}
        </div>
      </nav>

      {apps.map((a) => (
        <section key={a.id} id={a.id} aria-labelledby={`${a.id}-title`} className="appx scroll-mt-28">
          <h2 id={`${a.id}-title`} className="text-section text-ink">
            {t('appxWord')} {a.letter}. {lang === 'en' ? a.title : t(`appx_${a.letter}`)}
          </h2>
          {a.blocks.map((b, i) => <Block key={i} b={b} />)}
        </section>
      ))}
    </>
  );
}

function Runs({ text }) {
  return inlineRuns(text).map((r, i) => (r.code ? <code key={i}>{r.text}</code> : r.bold ? <strong key={i}>{r.text}</strong> : r.text));
}

function Block({ b }) {
  switch (b.type) {
    case 'h3': return <h3 className="text-card text-ink"><Runs text={b.text} /></h3>;
    case 'p': return <p><Runs text={b.text} /></p>;
    case 'ul': return <ul>{b.items.map((x, i) => <li key={i}><Runs text={x} /></li>)}</ul>;
    case 'ol': return <ol start={b.start}>{b.items.map((x, i) => <li key={i}><Runs text={x} /></li>)}</ol>;
    case 'code': return <pre className="appx-code" tabIndex={0}><code>{b.text}</code></pre>;
    case 'table': return (
      <div className="appx-table" tabIndex={0} role="region" aria-label={b.head.join(', ')}>
        <table className="data">
          <thead><tr>{b.head.map((h, i) => <th key={i} scope="col"><Runs text={h} /></th>)}</tr></thead>
          <tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}><Runs text={c} /></td>)}</tr>)}</tbody>
        </table>
      </div>
    );
    default: return null;
  }
}
