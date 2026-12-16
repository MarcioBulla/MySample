export function templateBlocks(template) {
  return template.split('\n').map(line => line.trim()).filter(Boolean).flatMap(line => {
    if (line === '/calc') return [{ type: 'calculation' }];
    if (line === '/ramp') return [{ type: 'furnaceRamp', value: '[]' }];
    return [{ type: 'heading', value: line }, { type: 'text', value: '' }];
  });
}

export function matchesTemplate(blocks, template) {
  const required = Array.isArray(template) ? template : templateBlocks(template);
  let index = 0;
  for (const block of blocks) {
    const next = required[index];
    if (next && block.type === next.type && (next.type !== 'heading' || block.value.trim() === next.value)) index++;
  }
  return index === required.length;
}

export function openGroups(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS sample_groups (
    key TEXT PRIMARY KEY, name TEXT NOT NULL, template TEXT NOT NULL DEFAULT ''
  );
  INSERT OR IGNORE INTO sample_groups(key,name) VALUES ('test','Test');
  CREATE TABLE IF NOT EXISTS sample_templates (
    uid TEXT PRIMARY KEY REFERENCES samples(uid) ON DELETE CASCADE, template TEXT NOT NULL
  );`);
  db.exec(`CREATE TABLE IF NOT EXISTS record_templates (
    id TEXT PRIMARY KEY, name TEXT UNIQUE COLLATE NOCASE NOT NULL, tag TEXT NOT NULL,
    lin TEXT NOT NULL, blocks TEXT NOT NULL
  );`);
  if (!db.prepare('PRAGMA table_info(sample_groups)').all().some(column => column.name === 'template_id')) {
    db.exec('ALTER TABLE sample_groups ADD COLUMN template_id TEXT REFERENCES record_templates(id)');
  }
  const lookup = db.prepare('SELECT * FROM sample_groups WHERE key=?');
  return {
    templates: () => db.prepare('SELECT id,name FROM record_templates ORDER BY name COLLATE NOCASE').all(),
    load(id) {
      const row = db.prepare('SELECT * FROM record_templates WHERE id=?').get(id);
      return row && { ...row, blocks: JSON.parse(row.blocks) };
    },
    create(id, name, tag, lin, blocks) {
      return db.prepare('INSERT OR IGNORE INTO record_templates VALUES (?,?,?,?,?)')
        .run(id, name, tag, lin, JSON.stringify(blocks)).changes;
    },
    get: key => typeof key === 'string' ? lookup.get(key) : undefined,
    list: () => db.prepare('SELECT * FROM sample_groups ORDER BY name COLLATE NOCASE').all(),
    save(data) {
      const key = data.key;
      const name = typeof data.name === 'string' && data.name.trim();
      const model = data.template_id || null;
      if (model && (typeof model !== 'string' || !this.load(model))) return { status: 400 };
      const template = model ? '' : data.template;
      if (typeof key !== 'string' || !/^[a-z0-9]{1,12}$/.test(key) || key === 'sample' ||
          !name || name.length > 100 || typeof template !== 'string' || template.length > 4000 ||
          templateBlocks(template).length > 80) return { status: 400 };
      const result = data.edit === true
        ? db.prepare('UPDATE sample_groups SET name=?, template=?, template_id=? WHERE key=?').run(name, template, model, key)
        : db.prepare('INSERT OR IGNORE INTO sample_groups(name,template,template_id,key) VALUES (?,?,?,?)').run(name, template, model, key);
      return { status: result.changes ? 200 : 409 };
    },
    snapshot(uid, template) {
      if (Array.isArray(template)) {
        const structure = template.map(({ type, value }) => type === 'heading' ? { type, value } : { type });
        template = Buffer.from(JSON.stringify(structure));
      }
      if (template) db.prepare('INSERT INTO sample_templates VALUES (?,?)').run(uid, template);
    },
    template(uid) {
      const saved = db.prepare('SELECT template FROM sample_templates WHERE uid=?').get(uid)?.template ?? '';
      return typeof saved === 'string' ? saved : JSON.parse(Buffer.from(saved).toString());
    },
  };
}
