import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { openSamples } from '../server/samples.mjs';

const fixture = {
  title: 'TEST-001', tag: 'tag', lin: 'lin', author: 'Researcher', label_date: '2026-12-05',
  group_key: 'test', blocks: [{ type: 'heading', value: 'Notes' }, { type: 'text', value: 'Preserve me' }, { type: 'portion', value: 'SAXS' }],
};
function directory(t) {
  const path = mkdtempSync(join(tmpdir(), 'mysample-actions-'));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  return path;
}
function createGroup(service, key, template = '') {
  assert.equal(service.groups.save({ key, name: key.toUpperCase(), template }).status, 200);
}

test('moving and ungrouping preserve record and portion IDs and content', t => {
  const path = directory(t);
  const service = openSamples(path);
  try {
    createGroup(service, 'lab');
    const sample = service.save(fixture, 'Researcher').sample;
    const portionId = sample.blocks.find(block => block.type === 'portion').portionUid;
    const moved = service.change(sample.uid, { action: 'move', group_key: 'lab', updated_at: sample.updated_at }, 'Researcher');
    assert.equal(moved.status, 200);
    const inGroup = service.record(sample.uid);
    assert.equal(inGroup.uid, sample.uid);
    assert.equal(inGroup.title, 'LAB-001');
    assert.equal(inGroup.group_key, 'lab');
    assert.equal(inGroup.blocks.find(block => block.type === 'text').value, 'Preserve me');
    assert.equal(inGroup.blocks.find(block => block.type === 'portion').portionUid, portionId);

    const ungrouped = service.change(sample.uid, { action: 'move', group_key: null, updated_at: inGroup.updated_at }, 'Researcher');
    assert.equal(ungrouped.status, 200);
    assert.equal(service.record(sample.uid).title, 'SAMPLE-001');
    assert.equal(service.record(portionId).uid, sample.uid);
  } finally { service.close(); }
});

test('move rejects incompatible destination templates and stale revisions', t => {
  const service = openSamples(directory(t));
  try {
    createGroup(service, 'strict', 'Required heading');
    const sample = service.save(fixture, 'Researcher').sample;
    assert.deepEqual(service.change(sample.uid, { action: 'move', group_key: 'strict', updated_at: sample.updated_at }, 'Researcher'),
      { status: 409, error: 'group-template' });
    assert.deepEqual(service.change(sample.uid, { action: 'move', group_key: null, updated_at: 'stale' }, 'Researcher'),
      { status: 409, error: 'stale-sample' });
  } finally { service.close(); }
});

test('archived records are hidden, can be restored before the deadline, and stay addressable by portion ID', t => {
  const service = openSamples(directory(t));
  try {
    const sample = service.save(fixture, 'Researcher').sample;
    const portionId = sample.blocks.find(block => block.type === 'portion').portionUid;
    const before = Date.now();
    const result = service.change(sample.uid, { action: 'archive', updated_at: sample.updated_at }, 'Researcher');
    assert.equal(result.status, 200);
    assert.equal(service.list().some(row => row.uid === sample.uid), false);
    const archivedAt = Date.parse(service.list(true).find(row => row.uid === sample.uid).delete_at) - 30 * 86400_000;
    assert.ok(archivedAt >= before && archivedAt <= Date.now());
    assert.equal(service.record(sample.uid), undefined);

    const archived = service.list(true).find(row => row.uid === sample.uid);
    assert.equal(service.change(sample.uid, { action: 'restore', updated_at: archived.updated_at }, 'Researcher').status, 200);
    assert.equal(service.record(portionId).uid, sample.uid);
    assert.equal(service.list(true).some(row => row.uid === sample.uid), false);
  } finally { service.close(); }
});

test('archiving a record with dependent variations is rejected', t => {
  const service = openSamples(directory(t));
  try {
    const parent = service.save(fixture, 'Researcher').sample;
    const child = service.save({ ...fixture, title: 'TEST-002', parent_uid: parent.uid }, 'Researcher').sample;
    assert.deepEqual(service.change(parent.uid, { action: 'archive', updated_at: parent.updated_at }, 'Researcher'),
      { status: 409, error: 'has-variations' });
    assert.equal(service.record(parent.uid).uid, parent.uid);
    assert.equal(service.record(child.uid).parent_uid, parent.uid);
  } finally { service.close(); }
});

test('expired archives are permanently removed with their document files on restart', t => {
  const path = directory(t);
  const first = openSamples(path);
  const sample = first.save(fixture, 'Researcher').sample;
  assert.equal(first.change(sample.uid, { action: 'archive', updated_at: sample.updated_at }, 'Researcher').status, 200);
  const root = join(path, 'samples');
  assert.ok(readdirSync(root).includes(sample.uid));
  first.close();

  const db = new DatabaseSync(join(path, 'samples.sqlite'));
  db.prepare('UPDATE samples SET delete_at=? WHERE uid=?').run('2000-01-01T00:00:00.000Z', sample.uid);
  db.close();
  const restarted = openSamples(path);
  try {
    assert.equal(restarted.record(sample.uid), undefined);
    assert.equal(restarted.list(true).some(row => row.uid === sample.uid), false);
    assert.ok(!readdirSync(root).includes(sample.uid));
  } finally { restarted.close(); }
});
