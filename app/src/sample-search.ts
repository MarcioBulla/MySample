import { workspaceRequest } from './workspace-request';
import { rankRecords, searchScore } from './search-ranking';

type Metadata = { uid: string; tag: string; lin: string };
type Match = Metadata & { name: string };
type Sample = Metadata & { title: string; portions?: Match[] };

export async function sampleIndex(): Promise<Match[]> {
  const response = await workspaceRequest('/api/samples', { cache: 'no-store' });
  if (!response.ok) throw new Error('Sample lookup unavailable');
  const { samples }: { samples: Sample[] } = await response.json();
  return [
    ...samples.map(({ uid, title, tag, lin }) => ({ uid, name: title, tag, lin })),
    ...samples.flatMap(({title, portions}) =>
      (portions ?? []).map(part => ({ ...part, name: title + ' · ' + part.name }))),
  ];
}

export function findSamples(records: Match[], query: string) {
  return records
    .filter(({ uid, name, tag, lin }) =>
      [uid, name, tag, lin].some((value) => value?.toLowerCase().includes(query)),
    )
    .sort((a, b) => Number(b.uid.toLowerCase().startsWith(query)) - Number(a.uid.toLowerCase().startsWith(query)));
}

export function renderMatch(element: HTMLElement, record: Match) {
  const code = document.createElement('code');
  code.textContent = [record.uid, record.tag && 'TAG ' + record.tag, record.lin && 'LIN ' + record.lin]
    .filter(Boolean)
    .join(' · ');
  element.replaceChildren(record.name, code);
}

export function setupSampleSearch() {
  const input = document.querySelector<HTMLInputElement>('#global-search');
  const results = document.querySelector<HTMLElement>('[data-sample-results]');
  const empty = document.getElementById('search-empty');
  if (!input || !results || !empty) return;
  const items = Array.from(document.querySelectorAll<HTMLElement>('[data-search-item]'));
  let index: Promise<Match[]> | undefined;
  let version = 0;
  const refresh = async () => {
    const run = ++version;
    const query = input.value.trim().toLowerCase();
    items.forEach(item => { item.hidden = !searchScore(query, [item.textContent ?? '']); });
    results.replaceChildren();
    empty.hidden = items.some((item) => !item.hidden);
    if (!query) return;
    try {
      const records = await (index ??= sampleIndex());
      if (run !== version) return;
      const matches = rankRecords(records, query, item =>
        searchScore(query, [item.name, item.tag, item.lin], item.uid));
      for (const match of matches) {
        const row = document.createElement('li');
        const link = document.createElement('a');
        const url = new URL(results.dataset.sampleResults!, location.origin);
        url.searchParams.set('id', match.uid);
        link.href = url.href;
        renderMatch(link, match);
        row.append(link);
        results.append(row);
        empty.hidden = true;
      }
    } catch {
      if (run === version) index = undefined;
    }
  };
  input.addEventListener('input', refresh);
  input.closest('dialog')?.addEventListener('close', () => {
    index = undefined;
    input.value = '';
    void refresh();
  });
}
