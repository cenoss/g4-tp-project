// Summary mode hides rejected items; Detail mode shows them with the reviewer's reason. One filter, applied once,
// to the data every view reads, so no view has to remember it.
const live = (r) => r.status !== 'rejected';

export function hideRejected(data) {
  const out = { ...data };
  for (const key of ['verdicts', 'outlets', 'recommendations', 'watch_briefs']) if (Array.isArray(out[key])) out[key] = out[key].filter(live);
  return out;
}
