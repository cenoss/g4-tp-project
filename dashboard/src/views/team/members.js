// Team photos are the untouched originals, served from the public Cloudflare R2 bucket `cdps-tp-team`
// (same pattern as the video in lib/video.js). Upload a replacement to the same key to change a photo:
//   npx wrangler r2 object put cdps-tp-team/team/<file> --file <path> --content-type <type> --remote   (from backend/)
export const TEAM_PHOTOS = 'https://pub-adea1c9b1c7a4fb9988512d9079b066e.r2.dev/team';

// The original is cropped to a face-centred square in the browser: `crop` is [x, y, size] of that square and `w`
// the original's upright width, all in the original's pixels (after its EXIF rotation, which browsers apply).
const face = (w, [x, y, size]) => ({
  width: `${(w / size) * 100}%`,
  left: `${(-x / size) * 100}%`,
  top: `${(-y / size) * 100}%`,
});

// The team in pipeline order (data → visualisation → app → validation → language), left to right on the shoreline.
// Names stay in Latin script in both languages; role and contribution live in i18n (team_<id>_role, team_<id>_blurb).
// accent is one of the site's categorical series tokens, so both themes come for free.
// youtube: the member's video, any YouTube link (watch, youtu.be, shorts or embed). Empty: the photo plays its reaction only.
export const MEMBERS = [
  { id: 'adam', name: 'Adam', img: `${TEAM_PHOTOS}/adam.png`, frame: face(2044, [647, 324, 784]), accent: 'var(--series-3)', tune: true, youtube: 'https://www.youtube.com/watch?v=izke7cgURkU' },
  { id: 'helena', name: 'Helena', img: `${TEAM_PHOTOS}/helena.jpg`, frame: face(763, [153, 260, 451]), accent: 'var(--series-5)', youtube: 'https://www.youtube.com/watch?v=KXbLb-TjhZ0' },
  { id: 'aldrin', name: 'Aldrin', img: `${TEAM_PHOTOS}/aldrin.jpeg`, frame: face(800, [100, 0, 600]), accent: 'var(--series-1)', youtube: 'https://www.youtube.com/watch?v=YxEwOAw1Eus' },
  { id: 'calista', name: 'Calista', img: `${TEAM_PHOTOS}/calista.jpg`, frame: face(1206, [372, 161, 442]), accent: 'var(--series-2)', youtube: 'https://www.youtube.com/watch?v=I_Thx6qkqdQ' },
  { id: 'bella', name: 'Bella', img: `${TEAM_PHOTOS}/bella.jpg`, frame: face(4284, [1123, 2332, 1904]), accent: 'var(--series-4)', youtube: 'https://www.youtube.com/watch?v=XQ5tR037GJY' },
];

/** The 11-character video id in a YouTube link, or null. */
export function youtubeId(url) {
  const m = String(url ?? '').match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
  return m ? m[1] : null;
}
