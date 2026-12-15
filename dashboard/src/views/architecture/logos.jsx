// The Architecture page's marks: each product's own logo from simple-icons (CC0), drawn in its brand colour on a white
// chip, as an app icon is, so dark marks (GitHub, SQLite) stay visible on the night stage and in dark theme.
// Products with no logo in simple-icons get a lucide icon (Cloudflare's own products in Cloudflare orange) or a
// two-letter mark. Named imports only, so the page chunk carries just these marks.
import { AlarmClock, Archive, AudioLines, Bot, Box, Clapperboard, Container, Database, FileUp, Globe, Laptop, RadioTower, ScanFace } from 'lucide-react';
import {
  siAppstore, siClaude, siCloudflare, siCloudflareworkers, siDocker, siEslint, siFastapi, siFfmpeg, siGithub, siGithubactions, siGoogleplay,
  siLucide, siNodedotjs, siOpenrouter, siPrettier, siPydantic, siPytest, siPython, siReact, siRss, siSimpleicons, siSqlite,
  siTailwindcss, siTypescript, siVite, siYoutube,
} from 'simple-icons';

const SI = {
  siAppstore, siClaude, siCloudflare, siCloudflareworkers, siDocker, siEslint, siFastapi, siFfmpeg, siGithub, siGithubactions, siGoogleplay,
  siLucide, siNodedotjs, siOpenrouter, siPrettier, siPydantic, siPytest, siPython, siReact, siRss, siSimpleicons, siSqlite,
  siTailwindcss, siTypescript, siVite, siYoutube,
};
const LUCIDE = { AlarmClock, Archive, AudioLines, Bot, Box, Clapperboard, Container, Database, FileUp, Globe, Laptop, RadioTower, ScanFace };
const CLOUDFLARE = `#${siCloudflare.hex}`;
/** Cloudflare's products (D1, R2, Durable Objects, Containers, Cron Triggers) have no mark of their own in simple-icons. */
const TINT = { 'lucide:Database': CLOUDFLARE, 'lucide:Archive': CLOUDFLARE, 'lucide:Box': CLOUDFLARE, 'lucide:Container': CLOUDFLARE, 'lucide:AlarmClock': CLOUDFLARE };
const PLAIN = '#3d4350'; // the light theme's --ink-2: the chip is white in both themes

/** A mark from the model's `logo` field. Decorative: its name is always written next to it. */
export function ArchMark({ logo, size = 20 }) {
  if (logo.startsWith('lucide:')) {
    const Icon = LUCIDE[logo.slice(7)];
    return Icon ? <Icon size={size} color={TINT[logo] ?? PLAIN} strokeWidth={1.9} aria-hidden="true" focusable="false" /> : null;
  }
  if (logo.startsWith('mono:')) return <span className="ar-mono" aria-hidden="true">{logo.slice(5)}</span>;
  const icon = SI[logo];
  if (!icon) return null;
  return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false"><path fill={`#${icon.hex}`} d={icon.path} /></svg>;
}

/** The white chip around a mark. Given two logos (a part shown by two products), it shows the first. */
export function ArchTile({ logo, size = 'md' }) {
  const one = Array.isArray(logo) ? logo[0] : logo;
  return <span className="ar-tile" data-size={size}><ArchMark logo={one} size={size === 'sm' ? 14 : size === 'lg' ? 24 : 18} /></span>;
}
