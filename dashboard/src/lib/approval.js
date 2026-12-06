// PRD §3.4 H4: two members approve an item. On a night with one reviewer an item can be approved by one member;
// the site then says so (the label on the item, the note on Harbor) until a second member signs.
export const FULL_REVIEW = 2;

export const approversOf = (approvedBy) => (approvedBy ? String(approvedBy).split(/,\s*/).filter(Boolean) : []);

/** Approved, but signed by exactly one member. */
export const approvedByOne = (record, prefix = '') =>
  record[`${prefix}status`] === 'approved' && approversOf(record[`${prefix}approved_by`]).length === 1;

/** True when anything the site shows was approved by one member: the note on Harbor. */
export function anyApprovedByOne(data, manifest) {
  const rows = ['verdicts', 'outlets', 'recommendations', 'watch_briefs'].flatMap((k) => data[k] ?? []);
  return rows.some((r) => approvedByOne(r)) || (!!manifest && approvedByOne(manifest, 'headline_'));
}

/** "Approved by Peter, Helena", or "Approved by Peter (one reviewer; second review pending)". */
export const approvedLabel = (t, names) =>
  names.length === 1 ? t('approvedByOne', { who: names[0] }) : `${t('approvedBy')}: ${names.length ? names.join(', ') : '—'}`;
