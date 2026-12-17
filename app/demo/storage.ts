import { batches } from './fixtures';
import messages from '../../scripts/demo-copy.json';

const key = 'mysample.pages.workspace.v1';
const strings = () => messages[document.documentElement.lang.split('-')[0] as keyof typeof messages];
type Block = { id: string; type: string; value?: string; portionUid?: string; tag?: string; lin?: string; label_date?: string };
type RecordData = {
  uid: string; title: string; blocks: Block[]; group_key: string | null;
  updated_at?: string; delete_at?: string | null;
};
type Group = { key: string; name: string; template: string; template_id: string };
type Workspace = { samples: RecordData[]; groups: Group[]; templates: { id: string; name: string }[] };

function load(): Workspace {
  const saved = localStorage.getItem(key);
  return saved ? JSON.parse(saved) : {
    samples: batches(strings()),
    groups: [{ key: 'test', name: 'Test', template: '', template_id: '' }],
    templates: [],
  };
}

export function reset() {
  if (!confirm(strings().confirmReset)) return;
  try {
    localStorage.removeItem(key);
    location.reload();
  } catch { alert(strings().storageError); }
}

function identifier() {
  const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => alphabet[byte & 31]).join('');
}

function describe(record: RecordData, groups: Group[]) {
  return {
    ...record, code: record.title,
    group_name: groups.find(group => group.key === record.group_key)?.name ?? '',
    portions: record.blocks.filter(block => block.type === 'portion').map(block => ({
      uid: block.portionUid, name: block.value, tag: block.tag, lin: block.lin, label_date: block.label_date,
    })),
  };
}

// Only called by the standalone Pages build. Never forward demo data to a server.
export async function request(path: string, options: RequestInit = {}) {
  const { pathname, searchParams } = new URL(path, location.origin);
  const method = options.method ?? 'GET';
  const data = options.body ? JSON.parse(String(options.body)) : {};
  const fail = (status = 400) => Response.json({ error: 'demo-request' }, { status });
  if (pathname === '/api/auth/status') return Response.json({ user: { authorName: 'M. Bulla' } });
  try {
    const workspace = load();
    const { groups, samples, templates } = workspace;
    const save = (result: unknown) => {
      localStorage.setItem(key, JSON.stringify(workspace));
      return Response.json(result);
    };
    if (pathname === '/api/groups') {
      if (method === 'GET') return Response.json({ groups, templates });
      const old = groups.find(group => group.key === data.key);
      if (method !== 'POST' || Boolean(old) !== data.edit || !data.name.trim()) return fail();
      if (old) Object.assign(old, data);
      else groups.push(data);
      return save({ groups });
    }
    if (pathname === '/api/templates') {
      if (method === 'GET') return Response.json({ template: templates.find(t => t.id === searchParams.get('id')) });
      const template = { ...data, id: identifier() };
      templates.push(template);
      return save(template);
    }
    if (pathname === '/api/samples' && method === 'GET') {
      const archived = searchParams.get('archived') === '1';
      return Response.json({ samples: samples.filter(s => Boolean(s.delete_at) === archived &&
        (!s.delete_at || Date.parse(s.delete_at) > Date.now())).map(s => describe(s, groups)) });
    }
    const id = pathname.split('/')[3];
    const current = samples.find(s => s.uid === id || s.blocks.some(b => id && b.portionUid === id));
    if (method === 'GET' && current) return Response.json({ sample: describe(current, groups) });
    if (!current && !(method === 'POST' && pathname === '/api/samples')) return fail(404);
    if (method === 'DELETE' && current && data.confirmation === current.uid) {
      samples.splice(samples.indexOf(current), 1);
      return save({});
    }
    if (method === 'PATCH' && current) {
      if (data.action === 'move') current.group_key = data.group_key;
      else if (data.action === 'archive') current.delete_at = new Date(Date.now() + 30 * 86400000).toISOString();
      else if (data.action === 'restore') current.delete_at = null;
      else return fail();
      return save({ sample: describe(current, groups) });
    }
    if (!['POST', 'PUT'].includes(method) || !data.title?.trim()) return fail();
    const blocks = data.blocks.map((block: Block) => block.type !== 'portion' ? block : {
      ...block, portionUid: current?.blocks.find(b => b.id === block.id)?.portionUid ?? identifier(),
    });
    const sample = { ...data, blocks, uid: current?.uid ?? identifier(), updated_at: new Date().toISOString() };
    if (current) samples.splice(samples.indexOf(current), 1);
    samples.unshift(sample);
    return save({ sample: describe(sample, groups) });
  } catch {
    alert(strings().storageError);
    return fail(507);
  }
}
