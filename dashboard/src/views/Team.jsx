import { useEffect, useRef, useState } from 'react';
import { BadgeCheck, ChartColumn, Code, Languages, Workflow } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { Header } from '../components/ui.jsx';
import { MEMBERS } from './team/members.js';
import Reaction from './team/Reaction.jsx';
import './team/team.css';

// The role glyph left on a member's ring once they have signalled back (it is the reaction's still frame too).
const BADGE = { aldrin: Code, helena: ChartColumn, adam: Workflow, calista: BadgeCheck, bella: Languages };
const SWEEP_MS = 2600; // = .tm-beam[data-mode=sweep] animation
const REACT_MS = 1300; // clicks during a reaction are ignored, so mashing cannot stack animations

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Meet the Team: a night harbour where the lamp's beam sweeps the five keepers once on arrival,
 * then swings to whoever is signalled, and that member answers with a reaction drawn from their role.
 * Names, roles and contributions are plain text at all times; the light show is decoration on top.
 */
export default function Team() {
  const { t, lang } = useI18n();
  const stageRef = useRef(null);
  const btnRefs = useRef({});
  const busy = useRef({});
  const lit = useRef(new Set()); // the source of truth for who has answered, so fast clicks never read a stale set
  const [mode, setMode] = useState('idle'); // idle → sweep (once, when the stage is in view) → aim
  const [sweepKey, setSweepKey] = useState(0);
  const [angle, setAngle] = useState(0);
  const [plays, setPlays] = useState({}); // id → replay counter, the key that restarts that member's reaction
  const [signaled, setSignaled] = useState(() => new Set());
  const [said, setSaid] = useState('');

  const startSweep = () => {
    if (reducedMotion()) { setMode('aim'); return; }
    setAngle(0);
    setMode('sweep');
    setSweepKey((k) => k + 1);
  };

  // The sweep starts when half the stage is on screen, and only once.
  useEffect(() => {
    const el = stageRef.current;
    if (!el || mode !== 'idle') return undefined;
    if (!('IntersectionObserver' in window)) { setMode('aim'); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); startSweep(); } }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, [mode]);

  useEffect(() => {
    if (mode !== 'sweep') return undefined;
    const id = setTimeout(() => setMode('aim'), SWEEP_MS);
    return () => clearTimeout(id);
  }, [mode, sweepKey]);

  const signal = (m) => {
    if (busy.current[m.id]) return;
    busy.current[m.id] = true;
    setTimeout(() => { busy.current[m.id] = false; }, REACT_MS);
    // Aim the beam from the lamp (top centre of the stage) at the member's photo.
    const stage = stageRef.current?.getBoundingClientRect();
    const btn = btnRefs.current[m.id]?.getBoundingClientRect();
    if (stage && btn) {
      const dx = btn.left + btn.width / 2 - (stage.left + stage.width / 2);
      const dy = btn.top + btn.height / 2 - (stage.top + 24);
      setAngle((-Math.atan2(dx, dy) * 180) / Math.PI);
    }
    setMode('aim');
    setPlays((p) => ({ ...p, [m.id]: (p[m.id] ?? 0) + 1 }));
    const wasAll = lit.current.size === MEMBERS.length;
    lit.current.add(m.id);
    setSignaled(new Set(lit.current));
    setSaid(!wasAll && lit.current.size === MEMBERS.length ? t('teamAllSignaled') : t('teamSignaled', { name: m.name }));
  };

  const all = signaled.size === MEMBERS.length;

  return (
    <>
      <div>
        <p className="tm-eyebrow">{t('teamEyebrow')}</p>
        <Header level={1} title={t('teamTitle')} />
        <p className="tm-intro">{t('teamIntro')}</p>
      </div>

      <section ref={stageRef} className="tm-stage" data-all={all || undefined} aria-label={t('teamTitle')}>
        <span className="tm-lamp" aria-hidden />
        <span key={sweepKey} className="tm-beam" data-mode={mode} style={{ '--beam': `${angle}deg` }} aria-hidden />

        <div className="tm-foot">
          <span className="tm-hint">{all ? t('teamHintDone') : t('teamHint')}</span>
          <span className="tm-count tnum">{t('teamCount', { n: signaled.size, total: MEMBERS.length })}</span>
          <button type="button" className="tm-again" onClick={startSweep}>{t('teamSweep')}</button>
        </div>

        <ul className="tm-shore" data-sweep={mode === 'sweep' || undefined} key={`s${sweepKey}`}>
          {MEMBERS.map((m, i) => {
            const role = t(`team_${m.id}_role`);
            const Badge = BADGE[m.id];
            const lit = signaled.has(m.id);
            return (
              <li key={m.id} className="tm-member" style={{ '--accent': m.accent, '--i': i }} data-lit={lit || undefined}>
                <button
                  ref={(el) => { btnRefs.current[m.id] = el; }}
                  type="button" className="tm-photo" onClick={() => signal(m)}
                  aria-label={t('teamSignal', { name: m.name, role })} aria-describedby={`tm-${m.id}-blurb`}
                >
                  <span className="tm-ring" data-tune={m.tune || undefined}>
                    <img src={m.img} alt="" decoding="async" style={m.frame} />
                  </span>
                  {plays[m.id] ? <Reaction key={plays[m.id]} id={m.id} stamp={t('teamStamp')} greet={lang === 'zh' ? ['你好', 'Hi'] : ['Hi', '你好']} /> : null}
                  <span className="tm-badge" aria-hidden><Badge size={16} strokeWidth={2} /></span>
                </button>
                <h2 className="tm-name">{m.name}</h2>
                <p className="tm-role">{role}</p>
                <p className="tm-blurb" id={`tm-${m.id}-blurb`}>{t(`team_${m.id}_blurb`)}</p>
              </li>
            );
          })}
        </ul>

        <p className="sr-only" role="status">{said}</p>
      </section>
    </>
  );
}
