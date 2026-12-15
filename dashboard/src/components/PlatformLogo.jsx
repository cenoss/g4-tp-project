// Where an actor is a label or title (a card, chip, tag, table cell or chart label), it shows as logo + name,
// so readers tell actors apart at a glance. Sentences and descriptions keep the plain name.
// Logos: the four platforms, ETtoday and the rival outlets (icons from each outlet's own site) and Government (a landmark icon).
import { Landmark } from 'lucide-react';
import { siLine, siMeta, siYoutube } from 'simple-icons';
import { useI18n } from '../lib/i18n.jsx';
import { cx } from '../lib/cx.js';
import { usePanels } from '../panels/context.js';
import { ActorPreview, usePreview } from './Preview.jsx';
import ettoday from '../assets/outlets/ettoday.svg';
import nownews from '../assets/outlets/nownews.png';
import setn from '../assets/outlets/setn.png';
import tvbs from '../assets/outlets/tvbs.png';

// Each logo: its viewBox and its [colour, path] parts. Meta, LINE and YouTube are one-colour marks from Simple Icons (CC0);
// Google uses its four-colour "G" (red, blue, yellow, green), as on Google's own sign-in button.
const mono = (icon) => ({ viewBox: '0 0 24 24', parts: [[`#${icon.hex}`, icon.path]] });
const GOOGLE_G = {
  viewBox: '0 0 48 48',
  parts: [
    ['#EA4335', 'M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z'],
    ['#4285F4', 'M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z'],
    ['#FBBC05', 'M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z'],
    ['#34A853', 'M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z'],
  ],
};
const ICONS = { Google: GOOGLE_G, Meta: mono(siMeta), LINE: mono(siLine), YouTube: mono(siYoutube) };

/** ETtoday and the rival outlets: image files from each outlet's site (ETtoday's is its favicon.svg from ettoday.net). */
const IMAGES = { ETtoday: ettoday, NOWnews: nownews, TVBS: tvbs, SETN: setn };
/** Actors drawn with an icon rather than a brand mark. */
const LUCIDE = { Government: Landmark };
/** Marks drawn dark on a transparent ground. */
const DARK_MARKS = new Set(['SETN', 'TVBS']);

export const hasLogo = (name) => [ICONS, IMAGES, LUCIDE].some((set) => Object.hasOwn(set, name ?? ''));

/** An actor's logo. Decorative: the name always sits next to it. Given x/y/size in pixels it works inside an SVG chart. */
export function PlatformLogo({ name, size = '1.15em', className = '', ...rest }) {
  const src = IMAGES[name];
  if (src) {
    // Inside an SVG chart (x/y given) an <image>; in the page an <img>. SETN and TVBS are dark marks: a pale plate keeps them visible on dark surfaces.
    if (rest.x !== undefined) {
      const { x, y, ...more } = rest;
      const px = Number(size);
      return (
        <g>
          {DARK_MARKS.has(name) && <rect className="logo-plate-rect" x={x - 1} y={y - 1} width={px + 2} height={px + 2} rx={3} aria-hidden="true" />}
          <image className={cx('platform-logo outlet-logo', className)} href={src} x={x} y={y} width={size} height={size} aria-hidden="true" {...more} />
        </g>
      );
    }
    return <img className={cx('platform-logo outlet-logo', DARK_MARKS.has(name) && 'logo-dark-plate', className)} src={src} alt="" style={{ width: size, height: size }} {...rest} />;
  }
  const Icon = LUCIDE[name];
  if (Icon) return <Icon className={cx('platform-logo text-ink-2', className)} size={size} strokeWidth={2} aria-hidden="true" focusable="false" {...rest} />;
  const icon = ICONS[name];
  if (!icon) return null;
  return (
    <svg className={cx('platform-logo', className)} viewBox={icon.viewBox} width={size} height={size} aria-hidden="true" focusable="false" {...rest}>
      {icon.parts.map(([fill, d]) => <path key={fill} fill={fill} d={d} />)}
    </svg>
  );
}

/** Static logo + name: for titles and labels that are not themselves controls. */
export function PlatformName({ name, label = name, size }) {
  return <span className="actor-label"><PlatformLogo name={name} size={size} />{label}</span>;
}

/**
 * An actor as a label: logo + name for actors that have a logo, the plain name otherwise. By default it is a button
 * that opens the Actor panel (one gesture, one result, everywhere). `plain` renders it static, for places that are
 * already a control or the panel's own title. Sentences use plain text (`actor(name)`), not this component.
 */
export function Actor({ name, plain = false, size }) {
  const { actor } = useI18n();
  const label = hasLogo(name) ? <PlatformName name={name} label={actor(name)} size={size} /> : actor(name);
  if (plain || name == null || name === 'market') return label;
  return <ActorButton name={name}>{label}</ActorButton>;
}

/** The button form of an actor label: opens the Actor panel; hovering (or i) previews the actor's rating. */
function ActorButton({ name, children }) {
  const { actor, t } = useI18n();
  const { open } = usePanels();
  const preview = usePreview(<ActorPreview name={name} />, t('previewLabel'));
  return (
    <>
      <button type="button" className="actor-link" aria-label={t('openActor', { who: actor(name) })} {...preview.props({ onClick: (e) => { e.preventDefault(); e.stopPropagation(); open('actor', name); } })}>
        {children}
      </button>
      {preview.card}
    </>
  );
}
