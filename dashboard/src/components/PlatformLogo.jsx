// Where an actor is a label or title (a card, chip, tag, table cell or chart label), it shows as logo + name,
// so readers tell actors apart at a glance. Sentences and descriptions keep the plain name.
// Logos: the four platforms, the rival outlets (icons from each outlet's own site) and Government (a landmark icon).
import { Landmark } from 'lucide-react';
import { siLine, siMeta, siYoutube } from 'simple-icons';
import { useI18n } from '../lib/i18n.jsx';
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

/** Rival outlets: image files from each outlet's site. */
const IMAGES = { NOWnews: nownews, TVBS: tvbs, SETN: setn };
/** Actors drawn with an icon rather than a brand mark. */
const LUCIDE = { Government: Landmark };

export const hasLogo = (name) => [ICONS, IMAGES, LUCIDE].some((set) => Object.hasOwn(set, name ?? ''));

/** An actor's logo. Decorative: the name always sits next to it. Given x/y/size in pixels it works inside an SVG chart. */
export function PlatformLogo({ name, size = '1.15em', className = '', ...rest }) {
  const src = IMAGES[name];
  if (src) {
    // Inside an SVG chart (x/y given) an <image>; in the page an <img>.
    return rest.x !== undefined
      ? <image className={`platform-logo outlet-logo ${className}`} href={src} width={size} height={size} aria-hidden="true" {...rest} />
      : <img className={`platform-logo outlet-logo ${className}`} src={src} alt="" style={{ width: size, height: size }} {...rest} />;
  }
  const Icon = LUCIDE[name];
  if (Icon) return <Icon className={`platform-logo actor-icon ${className}`} size={size} strokeWidth={2} aria-hidden="true" focusable="false" {...rest} />;
  const icon = ICONS[name];
  if (!icon) return null;
  return (
    <svg className={`platform-logo ${className}`} viewBox={icon.viewBox} width={size} height={size} aria-hidden="true" focusable="false" {...rest}>
      {icon.parts.map(([fill, d]) => <path key={fill} fill={fill} d={d} />)}
    </svg>
  );
}

/** Logo + name. */
export function PlatformName({ name, label = name }) {
  return <span className="platform-label"><PlatformLogo name={name} />{label}</span>;
}

/** An actor's name; logo + name for actors that have a logo. */
export function Actor({ name }) {
  const { actor } = useI18n();
  return hasLogo(name) ? <PlatformName name={name} label={actor(name)} /> : actor(name);
}
