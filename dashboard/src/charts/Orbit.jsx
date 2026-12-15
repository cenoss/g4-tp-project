import { useId, useMemo, useState } from 'react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { ORBIT_STANCES as STANCES, orbitActors } from '../lib/model.js';
import { usePanels } from '../panels/context.js';
import { PlatformLogo } from '../components/PlatformLogo.jsx';

/**
 * Port's orbital diagram: ETtoday in the centre, the platforms and rival outlets circling it as logos. The slider
 * (Partner, Both, Rival) pulls the actors with that status onto the inner orbit and pushes the rest outward; the orbit
 * turns slowly, and stops while the pointer or focus is inside it. Each logo opens the actor's panel.
 */
export function Orbit({ asOf }) {
  const { t, actor } = useI18n();
  const { data } = useDash();
  const { open } = usePanels();
  const [stop, setStop] = useState(1); // Both: the middle of the slider
  const stance = STANCES[stop];
  const actors = useMemo(() => orbitActors(data.verdicts, data.outlets, asOf), [data.verdicts, data.outlets, asOf]);
  const near = actors.filter((a) => a.stance === stance);
  const sliderId = useId();

  return (
    <div className="orbit-wrap">
      <div className="orbit" data-stance={stance}>
        <span className="orbit-ring orbit-ring-in" aria-hidden />
        <span className="orbit-ring orbit-ring-out" aria-hidden />
        <ul className="orbit-spin" aria-label={t('orbitListLabel')}>
          {actors.map((a, i) => {
            const label = `${actor(a.name)}: ${t(a.kind === 'outlet' ? 'orbitOutlet' : `v_${a.stance}`)}${a.draft ? ` (${t('draft')})` : ''}`;
            return (
              <li key={a.name} className="orbit-arm" style={{ '--a': `${(360 / actors.length) * i - 90}deg` }}>
                <div className="orbit-body" data-near={a.stance === stance || undefined}>
                  <div className="orbit-upright">
                    <button type="button" className="orbit-node" data-stance={a.stance} data-draft={a.draft || undefined}
                      aria-label={label} title={label} onClick={() => open('actor', a.name)}>
                      <PlatformLogo name={a.name} size="26px" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="orbit-core" aria-hidden><PlatformLogo name="ETtoday" size="100%" /></div>
      </div>

      <div className="orbit-control">
        <label htmlFor={sliderId} className="text-label font-semibold text-ink-2">{t('orbitSlider')}</label>
        <input id={sliderId} type="range" className="orbit-slider" min={0} max={2} step={1} value={stop} data-stance={stance}
          onChange={(e) => setStop(Number(e.target.value))} aria-valuetext={t(`v_${stance}`)} list={`${sliderId}-stops`} />
        <datalist id={`${sliderId}-stops`}>{STANCES.map((s, i) => <option key={s} value={i} label={t(`v_${s}`)} />)}</datalist>
        <div className="orbit-stops" aria-hidden>
          {STANCES.map((s, i) => (
            <button key={s} type="button" tabIndex={-1} className="orbit-stop" data-stance={s} data-on={i === stop || undefined} onClick={() => setStop(i)}>{t(`v_${s}`)}</button>
          ))}
        </div>
        <p className="text-meta text-ink-2" aria-live="polite">
          {near.length
            ? t('orbitNear', { stance: t(`v_${stance}`), names: near.map((a) => actor(a.name)).join(', ') })
            : t('orbitNoneNear', { stance: t(`v_${stance}`) })}
        </p>
      </div>
    </div>
  );
}
