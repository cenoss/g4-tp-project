import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronsDownUp, ChevronsUpDown, FileCode2, ListTree, Table2 } from 'lucide-react';
import prd from '../../../G4_PRD.md?raw';
import { useI18n } from '../lib/i18n.jsx';
import { parseAppendices, inlineRuns } from '../lib/prdDoc.js';
import { setActiveSection, useActiveSection } from '../lib/spy.js';
import { buildHash, navigate, useRoute } from '../lib/route.js';
import { Button, Header } from '../components/ui.jsx';
import './appendices.css';

const count = (blocks, type) => blocks.filter((b) => b.type === type).length;
const appendixOf = (id) => /^appendix-[a-z]/.exec(id ?? '')?.[0];

// A card glides open (appendices.css, 0.25 s), so the page may be too short to bring it to the top at once: scroll
// again when the glide ends.
const bringToTop = (id) => {
  const go = () => document.getElementById(id)?.scrollIntoView({ block: 'start' });
  requestAnimationFrame(go);
  setTimeout(go, 300);
};

/**
 * Appendices (#/appendices, #/appendices/appendix-c, #/appendices/appendix-c-2 …): the final PRD's appendices, read from
 * G4_PRD.md at build time so the page and the PRD never differ, and rendered as React elements (no HTML from the file).
 * Each appendix is a collapsible card, closed at first so the page reads as an outline; inside, each ### part folds on
 * its own and starts open. Native <details>: the keyboard works, and the browser's find opens a closed card on a match.
 */
export default function Appendices() {
  const { t, lang } = useI18n();
  const apps = useMemo(() => parseAppendices(prd), []);
  const active = useActiveSection();
  const { section } = useRoute();
  const [open, setOpen] = useState(() => new Set(appendixOf(section) ? [appendixOf(section)] : []));
  const allOpen = open.size === apps.length;

  const toggle = (id, isOpen) => setOpen((o) => {
    if (o.has(id) === isOpen) return o;
    const n = new Set(o);
    if (isOpen) n.add(id); else n.delete(id);
    return n;
  });

  // Open the linked appendix (a tab, a shared link, Back) and bring it, or its part, to the top once it is drawn.
  useEffect(() => {
    const id = appendixOf(section);
    if (!id) return;
    toggle(id, true);
    const part = section !== id ? document.getElementById(section)?.closest('details') : null;
    if (part) part.open = true;
    bringToTop(section);
  }, [section]);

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

  const go = (e, id) => {
    e.preventDefault();
    toggle(id, true);
    navigate(buildHash('appendices', id), { replace: true });
    bringToTop(id);
  };

  return (
    <>
      <Header
        level={1}
        title={t('navAppendices')}
        desc={t('appxSub')}
        action={(
          <Button size="sm" onClick={() => setOpen(allOpen ? new Set() : new Set(apps.map((a) => a.id)))} aria-expanded={allOpen}>
            {allOpen ? <ChevronsDownUp size={15} aria-hidden /> : <ChevronsUpDown size={15} aria-hidden />}
            {t(allOpen ? 'appxCollapseAll' : 'appxExpandAll')}
          </Button>
        )}
      />
      <p className="appx-note">{t('appxNote')}</p>

      <nav className="sec-nav appx-nav no-print" aria-label={t('sectionsNav')}>
        <div className="tabs">
          {apps.map((a) => (
            <a key={a.id} className="tab" href={buildHash('appendices', a.id)} onClick={(e) => go(e, a.id)}
              aria-current={active === a.id ? 'location' : undefined}>
              <span className="appx-letter" aria-hidden>{a.letter}</span>{t(`appx_${a.letter}`)}
            </a>
          ))}
        </div>
      </nav>

      <div className="appx-list">
        {apps.map((a) => {
          const all = [...a.intro, ...a.parts.flatMap((p) => p.blocks)];
          const stats = [
            [ListTree, 'appxParts', a.parts.length],
            [Table2, 'appxTables', count(all, 'table')],
            [FileCode2, 'appxPrompts', count(all, 'code')],
          ].filter(([, , n]) => n > 0);
          return (
            <details key={a.id} id={a.id} className="appx-card scroll-mt-28" open={open.has(a.id)}
              onToggle={(e) => toggle(a.id, e.currentTarget.open)}>
              <summary>
                <span className="appx-badge" aria-hidden>{a.letter}</span>
                <span className="appx-head">
                  <h2 className="appx-title">
                    {t('appxWord')} {a.letter}. {lang === 'en' ? a.title : t(`appx_${a.letter}`)}
                  </h2>
                  <span className="appx-desc">{t(`appxDesc_${a.letter}`)}</span>
                </span>
                <span className="appx-stats">
                  {stats.map(([Icon, key, n]) => (
                    <span key={key} className="appx-stat" title={t(key)}>
                      <Icon size={14} aria-hidden /><span className="sr-only">{t(key)} </span>{n}
                    </span>
                  ))}
                </span>
                <ChevronDown className="appx-chev" size={18} aria-hidden />
              </summary>
              <div className="appx-body">
                {a.intro.length > 0 && <div className="appx-flow">{a.intro.map((b, i) => <Block key={i} b={b} />)}</div>}
                {a.parts.map((p) => (
                  <details key={p.id} id={p.id} className="appx-part scroll-mt-28" open>
                    <summary>
                      <ChevronDown className="appx-chev" size={16} aria-hidden />
                      <h3 className="appx-part-title"><Runs text={p.title} /></h3>
                    </summary>
                    <div className="appx-flow">{p.blocks.map((b, i) => <Block key={i} b={b} />)}</div>
                  </details>
                ))}
              </div>
            </details>
          );
        })}
      </div>
    </>
  );
}

function Runs({ text }) {
  return inlineRuns(text).map((r, i) => (r.code ? <code key={i}>{r.text}</code> : r.bold ? <strong key={i}>{r.text}</strong> : r.text));
}

function Block({ b }) {
  switch (b.type) {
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
