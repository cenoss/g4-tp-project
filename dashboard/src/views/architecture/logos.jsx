// The Architecture page's marks, one tile style for all: a simple-icons mark, a lucide icon, or a two-letter mark
// for a product with neither. All drawn in the current text colour, so the zone colours carry the hue (02-ui-design §4).
// Named imports only, so the page chunk carries just these marks.
import { AlarmClock, Archive, AudioLines, Bot, Box, Clapperboard, Container, Database, FileUp, FlaskConical, Globe, Laptop, RadioTower, ScanFace, Store, Wrench } from 'lucide-react';
import {
  siClaude, siCloudflare, siCloudflareworkers, siDocker, siEslint, siFastapi, siFfmpeg, siGithub, siGithubactions,
  siLucide, siNodedotjs, siOpenrouter, siPrettier, siPydantic, siPytest, siPython, siReact, siRss, siSimpleicons, siSqlite,
  siTailwindcss, siTypescript, siVite, siYoutube,
} from 'simple-icons';

const SI = {
  siClaude, siCloudflare, siCloudflareworkers, siDocker, siEslint, siFastapi, siFfmpeg, siGithub, siGithubactions,
  siLucide, siNodedotjs, siOpenrouter, siPrettier, siPydantic, siPytest, siPython, siReact, siRss, siSimpleicons, siSqlite,
  siTailwindcss, siTypescript, siVite, siYoutube,
};
const LUCIDE = { AlarmClock, Archive, AudioLines, Bot, Box, Clapperboard, Container, Database, FileUp, FlaskConical, Globe, Laptop, RadioTower, ScanFace, Store, Wrench };

/** A mark from the model's `logo` field. Decorative: its name is always written next to it. */
export function ArchMark({ logo, size = 20 }) {
  if (logo.startsWith('lucide:')) {
    const Icon = LUCIDE[logo.slice(7)];
    return Icon ? <Icon size={size} strokeWidth={1.9} aria-hidden="true" focusable="false" /> : null;
  }
  if (logo.startsWith('mono:')) return <span className="ar-mono" aria-hidden="true">{logo.slice(5)}</span>;
  const icon = SI[logo];
  if (!icon) return null;
  return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false"><path fill="currentColor" d={icon.path} /></svg>;
}

/** The tile around a mark. */
export function ArchTile({ logo, size = 'md' }) {
  return <span className="ar-tile" data-size={size}><ArchMark logo={logo} size={size === 'sm' ? 14 : size === 'lg' ? 24 : 18} /></span>;
}
