import { distance } from 'rapidfuzz-js/osa';

const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

// Keep identifiers literal. Rank exact fields, prefixes and substrings above typo matches.
export function searchScore(query: string, values: string[], uid = '') {
  const term = normalize(query);
  if (!term) return 1;
  const id = uid.toLowerCase();
  if (id === term) return 110;
  const fields = values.filter(Boolean).map(normalize);
  if (fields.includes(term)) return 100;
  if (id.startsWith(term) || fields.some(value => value.startsWith(term))) return 90;
  if (id.includes(term) || fields.some(value => value.includes(term))) return 80;
  if (term.length > 160 || /^[0-9a-hjkmnp-tv-z]{16}$/.test(term)) return 0;

  const words = fields.flatMap(value => [value, ...value.split(/[^\p{L}\p{N}]+/u)]);
  let score = 70;
  for (const token of term.split(/\s+/)) {
    if (fields.some(value => value.includes(token))) continue;
    if (token.length < 4 || /^\d+$/.test(token)) return 0;
    const limit = token.length >= 8 ? 2 : 1;
    let best = limit + 1;
    for (const word of words) {
      if (Math.abs(word.length - token.length) > limit) continue;
      best = Math.min(best, distance(token, word));
      if (best === 1) break;
    }
    if (best > limit) return 0;
    score -= best;
  }
  return Math.max(1, score);
}

export function rankRecords<T>(records: T[], query: string, score: (record: T) => number) {
  if (!query) return records;
  return records.map(record => ({ record, score: score(record) }))
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map(item => item.record);
}
