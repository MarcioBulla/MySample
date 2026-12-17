import { openGroups, matchesTemplate } from './groups.mjs';
import { formatSampleTitle, sampleGroupPrefix } from './sample-title.mjs';
import { parseRamp } from './furnace-ramp.mjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { chmodSync, closeSync, fsyncSync, openSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { blockIdPattern, maxDocumentBytes } from './sample-mdx.mjs';
import { scientificBlocks } from './scientific-blocks.mjs';
import { sampleDocumentStore } from './sample-documents.mjs';

const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const uidPattern = /^[0-9A-HJKMNP-TV-Z]{16}$/;
const nextUid = () => Array.from(randomBytes(16), byte => alphabet[byte & 31]).join('');
const rowFields = ['reagent', 'formula', 'molarMass', 'stoichiometricRatio', 'fractionalRatio', 'purity', 'referenceAmount', 'measuredMass', 'unit'];
const text = (value, max) => typeof value === 'string' && value.length <= max ? value : null;

function validateBlock(block) {
  if (!block || !Object.hasOwn(scientificBlocks, block.type)) return null;
  if (block.type === 'portion') {
    const value = text(block.value, 40)?.trim();
    if (!value) return null;
    const portion = { type: 'portion', value };
    for (const key of ['tag', 'lin']) {
      if (block[key] === undefined) continue;
      if (text(block[key], 120) === null) return null;
      portion[key] = block[key];
    }
    if (block.label_date !== undefined) {
      const date = text(block.label_date, 10);
      const day = new Date(date + 'T00:00:00Z');
      if (!date || !Number.isFinite(+day) || day.toISOString().slice(0,10) !== date) return null;
      portion.label_date = date;
    }
    return portion;
  }
  if (block.type === 'furnaceRamp') {
    const points = parseRamp(block.value);
    return points ? { type: block.type, title: text(block.title ?? '', 160) ?? '', value: JSON.stringify(points) } : null;
  }
  if (block.type === 'calculation') {
    const batchScale = block.batchScale === undefined ? 1 : block.batchScale;
    if (typeof batchScale !== 'number' || !Number.isFinite(batchScale) || batchScale < 0) return null;
    if (!Array.isArray(block.rows) || block.rows.length > 150) return null;
    if (block.rows.some(row => !row || typeof row !== 'object' ||
        rowFields.some(key => row[key] != null && !(Number.isFinite(row[key]) || text(row[key], 400) !== null)))) return null;
    return { type: block.type, batchScale, rows: block.rows.map(row =>
      Object.fromEntries(rowFields.map(key => [key, row[key] ?? null]))) };
  }
  if (block.type === 'attachment') {
    const name = text(block.name, 200);
    const extension = text(block.extension ?? '', 200);
    const value = text(block.value, 2_666_668);
    if (!name?.trim() || /[\x00-\x1f\x7f/\\]/.test(name) || value === null || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) return null;
    if (extension === null || (extension && !/^\.[^\x00-\x20\x7f/\\:*?"<>|.]+$/.test(extension)) ||
        Buffer.byteLength(extension) > 190) return null;
    const bytes = Buffer.from(value, 'base64');
    if (bytes.length > 2_000_000 || bytes.toString('base64') !== value) return null;
    return { type: block.type, name: name.trim(), extension, value };
  }
  const limit = block.type === 'image' ? 2_800_000 : block.type === 'opaqueMdx' ? maxDocumentBytes : 50_000;
  const value = text(block.value, limit);
  if (value === null) return null;
  if (block.type === 'image') {
    const match = value.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
    if (!match) return null;
    const bytes = Buffer.from(match[2], 'base64');
    const valid = match[1] === 'png' ? bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) :
      match[1] === 'jpeg' ? bytes.subarray(0, 3).equals(Buffer.from([255,216,255])) :
      bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
    if (!valid) return null;
  }
  return { type: block.type, value };
}

function nameAttachments(blocks, uid, fields) {
  return blocks.map(block => {
    if (block.type !== 'attachment') return block;
    const parts = [...fields, block.name].map(value => Array.from(value.trim().replace(/[\s\x00-\x1f\x7f/\\:*?"<>|]+/g, '-')));
    const filename = () => [uid, ...parts.map(part => part.join(''))].join('_') + block.extension;
    while (Buffer.byteLength(filename()) > 240) {
      parts.reduce((longest, part) => part.length > longest.length ? part : longest).pop();
    }
    return { ...block, downloadName: filename() };
  });
}

export function openSamples(directory) {
  const db = new DatabaseSync(join(directory, 'samples.sqlite'));
  db.exec('PRAGMA busy_timeout = 5000');
  const tableExists = db.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = ?");
  const hadSamples = tableExists.get('samples');
  const hadDocuments = tableExists.get('sample_documents');
  const needsBackup = hadSamples && (hadDocuments
    ? db.prepare('SELECT 1 FROM samples WHERE uid NOT IN (SELECT uid FROM sample_documents) LIMIT 1').get()
    : db.prepare('SELECT 1 FROM samples LIMIT 1').get());
  if (needsBackup) {
    try {
      const snapshot = join(directory, `samples-before-mdx-${randomUUID()}.sqlite`);
      db.prepare('VACUUM INTO ?').run(snapshot);
      chmodSync(snapshot, 0o600);
      const check = new DatabaseSync(snapshot, { readOnly: true });
      try {
        if (check.prepare('PRAGMA quick_check').get().quick_check !== 'ok') throw new Error('Sample backup integrity check failed');
      } finally {
        check.close();
      }
      for (const path of [snapshot, directory]) {
        const fd = openSync(path, 'r');
        try { fsyncSync(fd); } finally { closeSync(fd); }
      }
    } catch (error) {
      db.close();
      throw error;
    }
  }
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS samples (
      uid TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      tag TEXT NOT NULL,
      lin TEXT NOT NULL,
      author TEXT NOT NULL,
      label_date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      parent_uid TEXT REFERENCES samples(uid),
      blocks TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS samples_parent ON samples(parent_uid);
    CREATE TABLE IF NOT EXISTS sample_document_removals (uid TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS sample_documents (
      uid TEXT PRIMARY KEY REFERENCES samples(uid) ON DELETE CASCADE,
      digest TEXT NOT NULL,
      path TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sample_document_revisions (
      uid TEXT REFERENCES samples(uid) ON DELETE CASCADE,
      digest TEXT NOT NULL,
      path TEXT NOT NULL,
      saved_at TEXT NOT NULL,
      saved_by TEXT NOT NULL,
      PRIMARY KEY (uid, digest)
    );
    CREATE TABLE IF NOT EXISTS sample_document_assets (
      uid TEXT NOT NULL,
      digest TEXT NOT NULL,
      block_id TEXT NOT NULL,
      asset TEXT NOT NULL,
      filename TEXT,
      media_type TEXT,
      PRIMARY KEY (uid, digest, block_id),
      FOREIGN KEY (uid, digest) REFERENCES sample_document_revisions(uid, digest) ON DELETE CASCADE
    );
  `);
  if (!db.prepare('PRAGMA table_info(samples)').all().some(column => column.name === 'group_key')) {
    db.exec('ALTER TABLE samples ADD COLUMN group_key TEXT');
  }
  if (!db.prepare('PRAGMA table_info(samples)').all().some(column => column.name === 'code')) {
    db.exec('ALTER TABLE samples ADD COLUMN code TEXT');
  }
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS samples_code ON samples(code)');
  const nextCode = db.prepare("SELECT ? || '-' || printf('%03d', COALESCE(MAX(CAST(substr(code, instr(code, '-') + 1) AS INTEGER)), 0) + 1) AS code FROM samples WHERE code GLOB (? || '-*')");
  const saveCode = db.prepare('UPDATE samples SET code=? WHERE uid=?');
  db.exec(`CREATE TABLE IF NOT EXISTS sample_portions (
    uid TEXT PRIMARY KEY, sample_uid TEXT NOT NULL REFERENCES samples(uid) ON DELETE CASCADE,
    block_id TEXT NOT NULL, name TEXT NOT NULL, UNIQUE(sample_uid, block_id)
  )`);
  const portionColumns = db.prepare('PRAGMA table_info(sample_portions)').all();
  for (const key of ['tag', 'lin', 'label_date']) {
    if (!portionColumns.some(column => column.name === key)) db.exec('ALTER TABLE sample_portions ADD COLUMN ' + key + ' TEXT');
  }
  const portions = db.prepare('SELECT uid, block_id, name, tag, lin, label_date FROM sample_portions WHERE sample_uid=?');
  const savePortion = db.prepare(`INSERT INTO sample_portions(uid,sample_uid,block_id,name,tag,lin,label_date) VALUES (?,?,?,?,?,?,?)
    ON CONFLICT(sample_uid,block_id) DO UPDATE SET name=excluded.name, tag=excluded.tag, lin=excluded.lin, label_date=excluded.label_date`);
  const groups = openGroups(db);
  const prefix = sampleGroupPrefix;
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const row of db.prepare('SELECT uid, group_key FROM samples WHERE code IS NULL ORDER BY created_at, uid').all()) {
      const scope = prefix(row.group_key);
      saveCode.run(nextCode.get(scope, scope).code, row.uid);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  if (!db.prepare('PRAGMA table_info(samples)').all().some(column => column.name === 'delete_at')) {
    db.exec('ALTER TABLE samples ADD COLUMN delete_at TEXT');
  }
  db.exec('CREATE INDEX IF NOT EXISTS sample_expiry ON samples(delete_at) WHERE delete_at IS NOT NULL');
  const metadata = 'delete_at, uid, title, tag, lin, author, label_date, created_at, updated_at, parent_uid, group_key, code';
  const get = db.prepare(`SELECT ${metadata}, blocks,
    (SELECT digest FROM sample_documents WHERE sample_documents.uid = samples.uid) AS document_digest,
    (SELECT path FROM sample_documents WHERE sample_documents.uid = samples.uid) AS document_path
    FROM samples WHERE uid = ?`);
  const parentTitle = db.prepare('SELECT title FROM samples WHERE uid = ?');
  const variants = db.prepare('SELECT uid, title FROM samples WHERE parent_uid = ? AND delete_at IS NULL ORDER BY created_at');
  const list = db.prepare(`SELECT ${metadata},
    COALESCE((SELECT name FROM sample_groups WHERE key=samples.group_key), group_key, '') AS group_name
    FROM samples WHERE (delete_at IS NOT NULL) = ? ORDER BY updated_at DESC`);
  const create = db.prepare(`INSERT OR IGNORE INTO samples
    (uid, title, tag, lin, author, label_date, created_at, updated_at, parent_uid, blocks, group_key, code)
    SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? || '-' ||
      printf('%03d', COALESCE(MAX(CAST(substr(code, instr(code, '-') + 1) AS INTEGER)), 0) + 1)
    FROM samples WHERE code GLOB (? || '-*')`);
  const remove = db.prepare('DELETE FROM samples WHERE uid = ? AND NOT EXISTS (SELECT 1 FROM samples WHERE parent_uid = ?)');
  const update = db.prepare('UPDATE samples SET title=?, tag=?, lin=?, author=?, label_date=?, updated_at=?, blocks=? WHERE uid=? AND updated_at=?');
  const documents = sampleDocumentStore(directory);
  const enqueuePurge = db.prepare('INSERT INTO sample_document_removals VALUES (?)');
  const dequeuePurge = db.prepare('DELETE FROM sample_document_removals WHERE uid = ?');
  function purgeDocuments() {
    for (const { uid } of db.prepare('SELECT uid FROM sample_document_removals').all()) {
      try {
        documents.purge(uid);
        dequeuePurge.run(uid);
      } catch (error) {
        console.error('Sample document cleanup pending', uid, error.code ?? error.message);
      }
    }
  }
  purgeDocuments();
  const putDocument = db.prepare(`INSERT INTO sample_documents (uid, digest, path) VALUES (?, ?, ?)
    ON CONFLICT(uid) DO UPDATE SET digest = excluded.digest, path = excluded.path`);
  const insertRevision = db.prepare('INSERT INTO sample_document_revisions VALUES (?, ?, ?, ?, ?)');
  const insertAsset = db.prepare('INSERT INTO sample_document_assets VALUES (?, ?, ?, ?, ?, ?)');
  function transaction(action) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = action();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function persistDocument(row, blocks, author, metadata) {
    const active = new Set();
    for (const block of blocks) {
      if (block.type !== 'portion') continue;
      active.add(block.id);
      savePortion.run(nextUid(), row.uid, block.id, block.value, block.tag ?? row.tag, block.lin ?? row.lin, block.label_date ?? row.label_date);
    }
    for (const portion of portions.all(row.uid)) {
      if (!active.has(portion.block_id)) db.prepare('DELETE FROM sample_portions WHERE uid=?').run(portion.uid);
    }
    const revision = documents.write(row, blocks, metadata);
    insertRevision.run(row.uid, revision.digest, revision.path, row.updated_at, author);
    for (const asset of revision.assets) {
      insertAsset.run(row.uid, revision.digest, asset.id, asset.asset, asset.downloadName ?? null, asset.mediaType ?? null);
    }
    putDocument.run(row.uid, revision.digest, revision.path);
  }

  const unmigrated = db.prepare('SELECT uid FROM samples WHERE uid NOT IN (SELECT uid FROM sample_documents)');
  if (unmigrated.get()) {
    try {
      transaction(() => {
        for (const { uid } of unmigrated.all()) {
          const row = get.get(uid);
          try {
            const blocks = JSON.parse(row.blocks).map(block => ({ ...block, id: block.id ?? randomUUID() }));
            persistDocument(row, blocks, row.author);
          } catch (error) {
            throw new Error(`Sample MDX migration failed for ${uid}`, { cause: error });
          }
        }
      });
    } catch (error) {
      db.close();
      throw error;
    }
  }

  // Populate the search index without rewriting records or IDs.
  const missing = db.prepare('SELECT DISTINCT sample_uid FROM sample_portions WHERE tag IS NULL OR lin IS NULL OR label_date IS NULL');
  const indexPortion = db.prepare('UPDATE sample_portions SET tag=?, lin=?, label_date=? WHERE sample_uid=? AND block_id=?');
  for (const { sample_uid: uid } of missing.all()) {
    try {
      const row = get.get(uid);
      const { blocks } = documents.read(uid, row.document_digest);
      for (const block of blocks) {
        if (block.type === 'portion') indexPortion.run(block.tag ?? row.tag, block.lin ?? row.lin, block.label_date ?? row.label_date, uid, block.id);
      }
    } catch {
      console.warn('Could not index portion metadata for sample', uid);
    }
  }

  const expired = db.prepare('SELECT uid FROM samples WHERE delete_at <= ?');
  function sweep() {
    const now = new Date().toISOString();
    if (expired.get(now)) transaction(() => {
      for (const { uid } of expired.all(now)) {
        if (remove.run(uid, uid).changes) enqueuePurge.run(uid);
      }
    });
    purgeDocuments();
  }
  sweep();
  const cleanup = setInterval(() => {
    try { sweep(); } catch (error) { console.error('Sample archive cleanup failed', error.code); }
  }, 60_000);
  cleanup.unref();

  function change(uid, data, username) {
    return transaction(() => {
      const row = get.get(uid);
      if (!row) return { status: 404 };
      if (row.updated_at !== data.updated_at) return { status: 409, error: 'stale-sample' };
      const now = Date.now();
      const revision = new Date(Math.max(now, Date.parse(row.updated_at) + 1)).toISOString();
      if (data.action === 'restore') {
        if (!row.delete_at || Date.parse(row.delete_at) <= now) return { status: 409 };
        db.prepare('UPDATE samples SET delete_at=NULL, updated_at=? WHERE uid=?').run(revision, uid);
        return { status: 200 };
      }
      if (row.delete_at) return { status: 409 };
      if (data.action === 'archive') {
        if (db.prepare('SELECT 1 FROM samples WHERE parent_uid=?').get(uid)) return { status: 409, error: 'has-variations' };
        const deadline = new Date(now + 30 * 86400_000).toISOString();
        db.prepare('UPDATE samples SET delete_at=?, updated_at=? WHERE uid=?').run(deadline, revision, uid);
        return { status: 200 };
      }
      if (data.action !== 'move') return { status: 400 };
      const key = data.group_key;
      const group = groups.get(key);
      if ((!group && key !== null) || key === row.group_key) return { status: 400 };
      const model = group?.template_id ? groups.load(group.template_id).blocks : group?.template ?? '';
      const document = documents.read(uid, row.document_digest);
      if (document.changedExternally) return { status: 409, error: 'sample-document-conflict' };
      if (!matchesTemplate(document.blocks, model)) return { status: 409, error: 'group-template' };
      const oldPrefix = prefix(row.group_key) + '-';
      const suffix = row.title.toUpperCase().startsWith(oldPrefix) ? row.title.slice(oldPrefix.length) : row.title;
      const title = prefix(key) + '-' + suffix;
      if (!suffix || title.length > 160) return { status: 400 };
      db.prepare('UPDATE samples SET group_key=?, title=?, updated_at=? WHERE uid=?').run(key, title, revision, uid);
      db.prepare('DELETE FROM sample_templates WHERE uid=?').run(uid);
      groups.snapshot(uid, model);
      persistDocument(get.get(uid), document.blocks, username, document.metadata);
      return { status: 200 };
    });
  }
  const portionOwner = db.prepare('SELECT sample_uid FROM sample_portions WHERE uid=?');
  const record = requestedUid => {
    const row = get.get(requestedUid) ?? get.get(portionOwner.get(requestedUid)?.sample_uid ?? '');
    const uid = row?.uid;
    if (!row || row.delete_at) return undefined;
    const { document_digest, ...sample } = row;
    const document = documents.read(uid, document_digest);
    if (document.blocks.some(block => !validateBlock(block))) throw new Error('Invalid sample document block');
    const ids = new Map(portions.all(uid).map(item => [item.block_id, item.uid]));
    for (const block of document.blocks) {
      if (block.type === 'portion') block.portionUid = ids.get(block.id);
    }
    return { ...sample, parent_title: row.parent_uid ? parentTitle.get(row.parent_uid)?.title : null,
      blocks: document.blocks, variants: variants.all(uid), document_changed_externally: document.changedExternally };
  };
  return {
    groups,
    createTemplate(data) {
      const name = text(data.name, 160)?.trim();
      const tag = text(data.tag ?? '', 120);
      const lin = text(data.lin ?? '', 120);
      if (!name || tag === null || lin === null || !Array.isArray(data.blocks)) return 400;
      const blocks = data.blocks.map(validateBlock);
      if (blocks.includes(null)) return 400;
      const id = randomUUID();
      return groups.create(id, name, tag, lin, blocks) ? id : 409;
    },
    change,
    close: () => { clearInterval(cleanup); db.close(); },
    list: (archived = false) => list.all(Number(archived)).map(row => ({ ...row, portions: portions.all(row.uid) })),
    record,
    remove(uid, confirmation) {
      if (confirmation !== uid) return { status: 400, error: 'invalid-confirmation' };
      const result = transaction(() => {
        if (get.get(uid)?.delete_at) return { status: 409 };
        if (remove.run(uid, uid).changes) {
          enqueuePurge.run(uid);
          return { status: 200 };
        }
        return parentTitle.get(uid) ? { status: 409, error: 'has-variations' } : { status: 404, error: 'not-found' };
      });
      if (result.status === 200) purgeDocuments();
      return result;
    },
    save(data, username, uid) {
      const suppliedTitle = text(data.title, 160)?.trim();
      const tag = text(data.tag ?? '', 120);
      const lin = text(data.lin ?? '', 120);
      const author = text(data.author ?? username, 100);
      const now = new Date().toISOString();
      const date = data.label_date ?? now.slice(0, 10);
      const parent = data.parent_uid ?? null;
      const group = data.group_key || null;
      if (group !== null && !groups.get(group)) return { status: 400 };
      const day = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date + 'T00:00:00Z') : null;
      const ids = new Set();
      const blocks = Array.isArray(data.blocks) ? data.blocks.map(block => {
        const value = validateBlock(block);
        if (!value) return null;
        const id = block.id ?? randomUUID();
        if (typeof id !== 'string' || !blockIdPattern.test(id) || ids.has(id)) return null;
        ids.add(id);
        return { ...value, id };
      }) : null;
      if (!suppliedTitle || tag === null || lin === null || author === null || !day || !Number.isFinite(+day) ||
          day.toISOString().slice(0, 10) !== date || !blocks || blocks.includes(null)) return { status: 400 };
      const result = transaction(() => {
        if (uid) {
          const current = get.get(uid);
          if (!current || current.delete_at) return { status: 404 };
          const title = suppliedTitle === current.title ? current.title : formatSampleTitle(suppliedTitle, current.group_key);
          if (!title || title.length > 160) return { status: 400 };
          if (current.updated_at !== data.updated_at) return { status: 409, error: 'stale-sample' };
          let document;
          try {
            document = documents.read(uid, current.document_digest);
          } catch {
            return { status: 409, error: 'sample-document-conflict' };
          }
          if (document.changedExternally) return { status: 409, error: 'sample-document-conflict' };
          if (!matchesTemplate(blocks, groups.template(uid))) return { status: 400, error: 'group-template' };
          const revision = new Date(Math.max(+new Date(now), +new Date(current.updated_at) + 1)).toISOString();
          const stored = nameAttachments(blocks, uid, [title, tag, lin, author]);
          update.run(title, tag, lin, author, date, revision, JSON.stringify(stored), uid, current.updated_at);
          persistDocument(get.get(uid), stored, username, document.metadata);
          return { status: 200, uid };
        }
        if (parent !== null && (typeof parent !== 'string' || !uidPattern.test(parent) || !get.get(parent) || get.get(parent).delete_at)) return { status: 400 };
        const groupKey = group ?? (parent ? get.get(parent).group_key : null);
        const config = groups.get(groupKey);
        const template = config?.template_id ? groups.load(config.template_id).blocks : config?.template ?? '';
        if (!matchesTemplate(blocks, template)) return { status: 400, error: 'group-template' };
        const scope = prefix(groupKey);
        const title = formatSampleTitle(suppliedTitle, groupKey);
        if (!title || title.length > 160) return { status: 400 };
        for (let attempt = 0; attempt < 3; attempt++) {
          const generated = nextUid();
          const stored = nameAttachments(blocks, generated, [title, tag, lin, author]);
          if (create.run(generated, title, tag, lin, author, date, now, now, parent, JSON.stringify(stored), groupKey, scope, scope).changes) {
            groups.snapshot(generated, template);
            persistDocument(get.get(generated), stored, username);
            return { status: 201, uid: generated };
          }
        }
        throw new Error('Could not allocate sample UID');
      });
      return result.uid ? { status: result.status, sample: record(result.uid) } : result;
    },
  };
}
