export function sampleGroupPrefix(group) {
  return group ? group.toUpperCase() : 'SAMPLE';
}

export function formatSampleTitle(value, group) {
  const prefix = sampleGroupPrefix(group);
  const suffix = String(value ?? '').trim().split(/[\s-]+/u).filter(Boolean);
  if (suffix[0]?.toUpperCase() === prefix) suffix.shift();
  return suffix.length ? [prefix, ...suffix].join('-') : '';
}
