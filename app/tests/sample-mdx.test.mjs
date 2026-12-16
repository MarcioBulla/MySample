import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { parseSampleMdx, serializeSampleMdx } from '../server/sample-mdx.mjs';
import { openSamples } from '../server/samples.mjs';

const example = {
  title: 'Sample: β phase', group_key: 'test', tag: 'run', lin: '', author: 'Author',
  label_date: '2026-12-05',
  blocks: [
    { type: 'text', value: ' Preserve *literal* {braces}\n\n and trailing whitespace ' },
    { type: 'heading', value: 'Method' },
    { type: 'code', value: 'const result = `literal`;\n' },
    { type: 'calculation', rows: [{ reagent: 'Salt', measuredMass: 32 }], batchScale: 2.5 },
    { type: 'image', value: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jA9sAAAAASUVORK5CYII=' },
    { type: 'attachment', name: 'trace', extension: '.TIF', value: Buffer.from('attachment bytes').toString('base64') },
  ],
};

function state(t) {
  const directory = mkdtempSync(join(tmpdir(), 'mysample-mdx-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
}

test('MDX round-trips native Markdown, registered blocks and unknown or executable source as inert text', () => {
  const unknown = '<FutureChart\n  value={globalThis.notExecuted()}\n/>';
  const generated = example.blocks.slice(0, 4).map(block => ({ ...block, id: randomUUID() }));
  const opaque = [unknown, 'import X from "./private.mjs"', '{globalThis.notExecuted()}', '## A **formatted** title']
    .map(value => ({ type: 'opaqueMdx', value, id: randomUUID() }));
  const sample = { ...example, uid: '0000000000000001', code: 'TEST-001' };
  const blocks = [...generated, ...opaque];
  const source = serializeSampleMdx(sample, blocks, { tags: ['laboratory'], title: 'ignored' });
  const parsed = parseSampleMdx(source);
  assert.deepEqual(parsed.blocks, blocks);
  assert.equal(parsed.metadata.title, sample.title);
  assert.deepEqual(parsed.metadata.tags, ['laboratory']);
  assert.throws(() => parseSampleMdx(source.replace('schemaVersion: 1', 'schemaVersion: 9')), /Unsupported/);
});

test('migration backs up existing SQLite rows, publishes portable files and stays idempotent after restart', t => {
  const directory = state(t);
  const legacy = new DatabaseSync(join(directory, 'samples.sqlite'));
  legacy.exec(`CREATE TABLE samples (uid TEXT PRIMARY KEY, title TEXT, tag TEXT, lin TEXT,
    author TEXT, label_date TEXT, created_at TEXT, updated_at TEXT, parent_uid TEXT REFERENCES samples(uid),
    blocks TEXT, group_key TEXT, code TEXT)`);
  const parent = '0000000000000001';
  const child = '0000000000000002';
  const insert = legacy.prepare('INSERT INTO samples VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const created = '2026-12-05T15:00:00.000Z';
  const oldBlocks = example.blocks.map(block => block.type === 'attachment' ? { ...block, downloadName: 'original.TIF' } : block);
  insert.run(parent, example.title, 'run', '', 'Author', example.label_date, created, created, null, JSON.stringify(oldBlocks), 'test', 'TEST-001');
  insert.run(child, 'Variation', '', '', 'Author', example.label_date, created, created, parent, '[]', 'test', 'TEST-002');
  legacy.close();
  const first = openSamples(directory);
  const saved = first.record(parent);
  assert.equal(saved.variants[0].uid, child);
  assert.deepEqual(saved.blocks.map(({ id, ...block }) => block), oldBlocks);
  const source = readFileSync(join(directory, saved.document_path), 'utf8');
  assert.match(source, /<SampleAttachment/);
  assert.doesNotMatch(source, /data:image\/png|attachment bytes/);
  const backups = readdirSync(directory).filter(name => name.startsWith('samples-before-mdx-'));
  assert.equal(backups.length, 1);
  const backup = new DatabaseSync(join(directory, backups[0]), { readOnly: true });
  assert.equal(backup.prepare('SELECT blocks FROM samples WHERE uid = ?').get(parent).blocks, JSON.stringify(oldBlocks));
  backup.close();
  first.close();
  const reopened = openSamples(directory);
  try {
    assert.deepEqual(reopened.record(parent), saved);
    assert.equal(reopened.record(child).parent_uid, parent);
    assert.equal(reopened.remove(parent, parent).status, 409);
    assert.deepEqual(readdirSync(directory).filter(name => name.startsWith('samples-before-mdx-')), backups);
  } finally { reopened.close(); }
});

test('updates preserve block IDs and old revisions, reject stale and external edits, and roll back failed writes', t => {
  const directory = state(t);
  const service = openSamples(directory);
  t.after(() => service.close());
  const created = service.save(example, 'Author');
  assert.equal(created.status, 201);
  const before = created.sample;
  const changed = { ...before, title: 'Updated', blocks: before.blocks.toReversed() };
  const updated = service.save(changed, 'Author', before.uid);
  assert.equal(updated.status, 200);
  assert.notEqual(updated.sample.document_path, before.document_path);
  assert.deepEqual(updated.sample.blocks.map(b => b.id), changed.blocks.map(b => b.id));
  assert.equal(parseSampleMdx(readFileSync(join(directory, before.document_path), 'utf8')).metadata.title, before.title);
  assert.equal(service.save(changed, 'Author', before.uid).error, 'stale-sample');

  const path = join(directory, updated.sample.document_path);
  const original = readFileSync(path, 'utf8');
  writeFileSync(path, original + '\n<FutureChart label="from file" />\n');
  assert.equal(service.record(before.uid).document_changed_externally, true);
  assert.equal(service.save(updated.sample, 'Author', before.uid).error, 'sample-document-conflict');
  assert.match(readFileSync(path, 'utf8'), /FutureChart/);
  writeFileSync(path, original);

  const blocked = { ...updated.sample, title: 'Should roll back',
    blocks: [{ id: randomUUID(), type: 'opaqueMdx', value: '<Malformed' }] };
  assert.throws(() => service.save(blocked, 'Author', before.uid));
  assert.deepEqual(service.record(before.uid), updated.sample);
});

test('a symlink in document storage cannot redirect writes', t => {
  const directory = state(t);
  const elsewhere = state(t);
  symlinkSync(elsewhere, join(directory, 'samples'), 'dir');
  const service = openSamples(directory);
  try {
    assert.throws(() => service.save(example, 'Author'), /Unsafe/);
    assert.deepEqual(service.list(), []);
    assert.deepEqual(readdirSync(elsewhere), []);
  } finally { service.close(); }
});

test('deleting a sample purges its revision files and replays pending cleanup after a restart', t => {
  const directory = state(t);
  const initial = openSamples(directory);
  const saved = initial.save(example, 'Author').sample;
  const interrupted = initial.save(example, 'Author').sample;
  const root = join(directory, 'samples');
  assert.equal(initial.remove(saved.uid, saved.uid).status, 200);
  assert.ok(!readdirSync(root).includes(saved.uid));
  initial.close();

  // Simulate a crash after the SQL deletion commits, before filesystem cleanup runs.
  const db = new DatabaseSync(join(directory, 'samples.sqlite'));
  db.exec('PRAGMA foreign_keys = ON; BEGIN');
  db.prepare('DELETE FROM samples WHERE uid = ?').run(interrupted.uid);
  db.prepare('INSERT INTO sample_document_removals VALUES (?)').run(interrupted.uid);
  db.exec('COMMIT');
  db.close();
  assert.ok(readdirSync(root).includes(interrupted.uid));
  const restarted = openSamples(directory);
  try {
    assert.equal(restarted.record(interrupted.uid), undefined);
    assert.ok(!readdirSync(root).includes(interrupted.uid));
  } finally { restarted.close(); }
});
