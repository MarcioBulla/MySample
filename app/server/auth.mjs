import { randomBytes, scrypt as deriveKey, timingSafeEqual, createHash, createCipheriv, createDecipheriv, createHmac } from 'node:crypto';
import { readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server';
import { verifiedReagents } from './reagent-catalog.mjs';

const scrypt = promisify(deriveKey);
const duration = 12 * 60 * 60;
const cookieName = 'mysample_session';
const usernamePattern = /^[A-Za-z0-9._@-]{1,64}$/;
const digest = value => createHash('sha256').update(value).digest('hex');
const random = () => randomBytes(32).toString('base64url');
const b64u = value => Buffer.from(value).toString('base64url');
const fromB64u = value => Buffer.from(value, 'base64url');
const base32Alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const encodeBase32 = input => {
  let bits = 0; let value = 0; let output = '';
  for (const byte of input) { value = (value << 8) | byte; bits += 8; while (bits >= 5) { output += base32Alphabet[(value >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits) output += base32Alphabet[(value << (5 - bits)) & 31];
  return output;
};
const decodeBase32 = input => {
  let bits = 0; let value = 0; const output = [];
  for (const char of input.toUpperCase().replace(/=+$/u, '')) {
    const digit = base32Alphabet.indexOf(char); if (digit < 0) throw new Error('invalid-totp');
    value = (value << 5) | digit; bits += 5;
    if (bits >= 8) { output.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(output);
};
const totpAt = (secret, step) => {
  const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(step));
  const hmac = createHmac('sha1', secret).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 15;
  return String((hmac.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, '0');
};
const matchingTotpStep = (secret, code, now = Date.now()) => {
  if (!/^\d{6}$/u.test(code)) return null;
  const current = Math.floor(now / 30000);
  for (const step of [current - 1, current, current + 1]) {
    const expected = Buffer.from(totpAt(secret, step)); const supplied = Buffer.from(code);
    if (expected.length === supplied.length && timingSafeEqual(expected, supplied)) return step;
  }
  return null;
};

export function openAuthentication(directory) {
  const db = new DatabaseSync(join(directory, 'auth.sqlite'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS administrator (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      username TEXT NOT NULL,
      salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      webauthn_user_id TEXT
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS passkeys (
      credential_id TEXT PRIMARY KEY,
      public_key TEXT NOT NULL,
      counter INTEGER NOT NULL DEFAULT 0,
      transports_json TEXT NOT NULL DEFAULT '[]',
      name TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS auth_challenges (
      session_hash TEXT NOT NULL,
      purpose TEXT NOT NULL,
      challenge TEXT NOT NULL,
      origin TEXT NOT NULL,
      rp_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      PRIMARY KEY (session_hash, purpose)
    );
    CREATE TABLE IF NOT EXISTS totp_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      secret_ciphertext TEXT NOT NULL,
      secret_iv TEXT NOT NULL,
      secret_tag TEXT NOT NULL,
      last_used_step INTEGER NOT NULL DEFAULT -1,
      enabled_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS totp_enrollments (
      session_hash TEXT PRIMARY KEY,
      secret_ciphertext TEXT NOT NULL,
      secret_iv TEXT NOT NULL,
      secret_tag TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS pubchem_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      days INTEGER NOT NULL CHECK (days BETWEEN 1 AND 365)
    );
    CREATE TABLE IF NOT EXISTS reagents (
      id INTEGER PRIMARY KEY,
      pubchem_cid INTEGER UNIQUE,
      title TEXT NOT NULL,
      formula TEXT NOT NULL,
      molecular_formula TEXT,
      cas TEXT,
      molar_mass REAL NOT NULL,
      aliases_json TEXT NOT NULL DEFAULT '[]',
      source TEXT NOT NULL CHECK (source IN ('catalog', 'pubchem')),
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS pubchem_search_cache (
      query_key TEXT PRIMARY KEY,
      query_text TEXT NOT NULL,
      terms_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS chemical_lookup_cache (
      query_key TEXT NOT NULL,
      direction TEXT NOT NULL CHECK (direction IN ('name', 'formula')),
      result_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (query_key, direction)
    );
  `);
  const administratorColumns = new Set(db.prepare('PRAGMA table_info(administrator)').all().map(column => column.name));
  if (!administratorColumns.has('author_name')) db.exec("ALTER TABLE administrator ADD COLUMN author_name TEXT NOT NULL DEFAULT ''");
  if (!administratorColumns.has('webauthn_user_id')) db.exec('ALTER TABLE administrator ADD COLUMN webauthn_user_id TEXT');
  db.prepare('UPDATE administrator SET webauthn_user_id = ? WHERE id = 1 AND webauthn_user_id IS NULL').run(random());
  const reagentColumns = new Set(db.prepare('PRAGMA table_info(reagents)').all().map(column => column.name));
  if (!reagentColumns.has('molecular_formula')) db.exec('ALTER TABLE reagents ADD COLUMN molecular_formula TEXT');
  if (!reagentColumns.has('cas')) db.exec('ALTER TABLE reagents ADD COLUMN cas TEXT');
  const bootstrapFile = join(directory, 'bootstrap-token');
  const encryptionKeyFile = join(directory, 'totp-encryption.key');
  if (!existsSync(encryptionKeyFile)) writeFileSync(encryptionKeyFile, randomBytes(32), { flag: 'wx', mode: 0o600 });
  const encryptionKey = readFileSync(encryptionKeyFile);
  if (encryptionKey.length !== 32) throw new Error('invalid-totp-encryption-key');
  db.prepare('DELETE FROM totp_enrollments WHERE expires_at <= ?').run(Date.now());
  db.prepare('DELETE FROM auth_challenges WHERE expires_at <= ?').run(Date.now());
  const seal = value => {
    const iv = randomBytes(12); const cipher = createCipheriv('aes-256-gcm', encryptionKey, iv);
    const ciphertext = Buffer.concat([cipher.update(value), cipher.final()]);
    return { ciphertext: ciphertext.toString('base64url'), iv: iv.toString('base64url'), tag: cipher.getAuthTag().toString('base64url') };
  };
  const unseal = value => {
    const decipher = createDecipheriv('aes-256-gcm', encryptionKey, Buffer.from(value.secret_iv, 'base64url'));
    decipher.setAuthTag(Buffer.from(value.secret_tag, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(value.secret_ciphertext, 'base64url')), decipher.final()]);
  };
  const getAdmin = db.prepare('SELECT username, author_name, salt, password_hash FROM administrator WHERE id = 1');
  if (getAdmin.get()) {
    rmSync(bootstrapFile, { force: true });
  } else {
    try {
      writeFileSync(bootstrapFile, random() + '\n', { flag: 'wx', mode: 0o600 });
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }

  const cookieToken = request => request.headers.cookie?.match(/(?:^|;\s*)mysample_session=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1];
  const normalizeReagentName = value => String(value).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  const pubchemDays = () => db.prepare('SELECT days FROM pubchem_settings WHERE id = 1').get()?.days ?? 7;
  const cacheCutoff = () => Date.now() - pubchemDays() * 86400000;
  const reagentRows = () => db.prepare('SELECT pubchem_cid, title, formula, molecular_formula, cas, molar_mass, aliases_json FROM reagents WHERE updated_at > ? ORDER BY title COLLATE NOCASE').all(cacheCutoff());
  const formatReagent = row => ({
    cid: row.pubchem_cid,
    title: row.title,
    formula: row.formula,
    molecularFormula: row.molecular_formula,
    cas: row.cas,
    molarMass: row.molar_mass,
    aliases: JSON.parse(row.aliases_json),
  });
  const saveReagent = (reagent, aliases = []) => {
    const existing = reagent.pubchemCid
      ? db.prepare('SELECT * FROM reagents WHERE pubchem_cid = ?').get(reagent.pubchemCid)
      : db.prepare('SELECT * FROM reagents WHERE formula = ? AND source = ?').get(reagent.formula, reagent.source ?? 'catalog');
    const oldAliases = existing ? JSON.parse(existing.aliases_json) : [];
    const mergedAliases = [...new Set([...oldAliases, ...(Array.isArray(reagent.aliases) ? reagent.aliases : []), ...aliases]
      .filter(value => typeof value === 'string' && value.trim()).map(value => value.trim()))];
    const source = reagent.source ?? (reagent.pubchemCid ? 'pubchem' : 'catalog');
    const values = [reagent.pubchemCid ?? null, reagent.title, reagent.formula, reagent.molecularFormula ?? null, reagent.cas ?? null, reagent.molarMass, JSON.stringify(mergedAliases), source, Date.now()];
    if (existing) {
      db.prepare('UPDATE reagents SET pubchem_cid = ?, title = ?, formula = ?, molecular_formula = ?, cas = ?, molar_mass = ?, aliases_json = ?, source = ?, updated_at = ? WHERE id = ?')
        .run(...values, existing.id);
    } else {
      db.prepare('INSERT INTO reagents (pubchem_cid, title, formula, molecular_formula, cas, molar_mass, aliases_json, source, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(...values);
    }
  };
  for (const reagent of verifiedReagents) saveReagent({
    pubchemCid: reagent.cid, title: reagent.title, formula: reagent.formula,
    molecularFormula: reagent.molecularFormula ?? reagent.formula, cas: reagent.cas,
    molarMass: reagent.molarMass, aliases: reagent.aliases, source: 'catalog',
  });
  const matchReagents = (query, exact) => {
    const key = normalizeReagentName(query);
    return reagentRows().map(formatReagent).filter(reagent => {
      const names = [reagent.title, ...reagent.aliases].map(normalizeReagentName);
      return names.some(name => exact ? name === key : name.includes(key));
    }).slice(0, 8);
  };
  const cachedPubChemSearch = query => {
    const key = normalizeReagentName(query);
    const result = db.prepare('SELECT terms_json, updated_at FROM pubchem_search_cache WHERE query_key = ?').get(key);
    return result && result.updated_at > cacheCutoff() ? {
      terms: JSON.parse(result.terms_json),
      fresh: true,
    } : { terms: [], fresh: false };
  };
  const savePubChemSearch = (query, terms) => {
    const text = String(query).trim();
    const key = normalizeReagentName(text);
    const cleanTerms = [...new Set(terms.filter(term => typeof term === 'string' && term.trim()).map(term => term.trim()))].slice(0, 8);
    const now = Date.now();
    db.prepare(`INSERT INTO pubchem_search_cache (query_key, query_text, terms_json, updated_at)
      VALUES (?, ?, ?, ?) ON CONFLICT(query_key) DO UPDATE SET
      query_text = excluded.query_text, terms_json = excluded.terms_json, updated_at = excluded.updated_at`)
      .run(key, text, JSON.stringify(cleanTerms), now);
    db.prepare(`DELETE FROM pubchem_search_cache WHERE query_key NOT IN
      (SELECT query_key FROM pubchem_search_cache ORDER BY updated_at DESC LIMIT 500)`).run();
  };
  const lookupKey = (query, direction) => direction === 'formula'
    ? String(query).normalize('NFC').replace(/[₀-₉]/g, digit => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(digit))).replace(/[·*⋅]/g, '·').replace(/\s+/g, '')
    : normalizeReagentName(query);
  const cachedChemicalLookup = (query, direction) => {
    const key = lookupKey(query, direction);
    const result = db.prepare('SELECT result_json, updated_at FROM chemical_lookup_cache WHERE query_key = ? AND direction = ?').get(key, direction);
    return result && result.updated_at > cacheCutoff() ? JSON.parse(result.result_json) : null;
  };
  const saveChemicalLookup = (query, direction, result) => {
    db.prepare(`INSERT INTO chemical_lookup_cache (query_key, direction, result_json, updated_at)
      VALUES (?, ?, ?, ?) ON CONFLICT(query_key, direction) DO UPDATE SET result_json = excluded.result_json, updated_at = excluded.updated_at`)
      .run(lookupKey(query, direction), direction, JSON.stringify(result), Date.now());
    db.prepare(`DELETE FROM chemical_lookup_cache WHERE (query_key, direction) NOT IN
      (SELECT query_key, direction FROM chemical_lookup_cache ORDER BY updated_at DESC LIMIT 500)`).run();
  };
  const sessionHash = request => {
    const token = cookieToken(request);
    return token && digest(token);
  };
  const currentUser = request => {
    const hash = sessionHash(request);
    if (!hash || !db.prepare('SELECT 1 FROM sessions WHERE token_hash = ? AND expires_at > ?').get(hash, Date.now())) return null;
    const { username, author_name: authorName } = getAdmin.get();
    return authorName ? { username, authorName } : { username };
  };
  const sessionCookie = (value, age, secure) =>
    `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure ? '; Secure' : ''}`;

  function issueSession(request, secure) {
    const token = random();
    const old = sessionHash(request);
    if (old) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(old);
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
    db.prepare('INSERT INTO sessions VALUES (?, ?)').run(digest(token), Date.now() + 1000 * duration);
    return sessionCookie(token, duration, secure);
  }

  const verifyPassword = async (username, password) => {
    const account = getAdmin.get();
    if (!account || username !== account.username || typeof password !== 'string' || password.length > 256) return false;
    const derived = await scrypt(password, account.salt, 64);
    const expected = Buffer.from(account.password_hash, 'hex');
    return expected.length === derived.length && timingSafeEqual(derived, expected);
  };
  const userHandle = () => fromB64u(db.prepare('SELECT webauthn_user_id FROM administrator WHERE id = 1').get().webauthn_user_id);
  const listPasskeys = () => db.prepare('SELECT credential_id, name, created_at, transports_json FROM passkeys ORDER BY created_at').all()
    .map(row => ({ id: row.credential_id, name: row.name, createdAt: row.created_at, transports: JSON.parse(row.transports_json) }));
  const storeChallenge = (hash, purpose, options, origin, rpId) => {
    db.prepare(`INSERT INTO auth_challenges (session_hash, purpose, challenge, origin, rp_id, expires_at)
      VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(session_hash, purpose) DO UPDATE SET
      challenge=excluded.challenge, origin=excluded.origin, rp_id=excluded.rp_id, expires_at=excluded.expires_at`)
      .run(hash, purpose, options.challenge, origin, rpId, Date.now() + 5 * 60_000);
  };
  const consumeChallenge = (hash, purpose) => {
    const record = db.prepare('SELECT * FROM auth_challenges WHERE session_hash = ? AND purpose = ? AND expires_at > ?').get(hash, purpose, Date.now());
    db.prepare('DELETE FROM auth_challenges WHERE session_hash = ? AND purpose = ?').run(hash, purpose);
    return record;
  };
  const credentials = () => db.prepare('SELECT credential_id, public_key, counter, transports_json FROM passkeys').all();
  const verifiedAssertion = async (response, challenge) => {
    const row = db.prepare('SELECT * FROM passkeys WHERE credential_id = ?').get(response?.id);
    if (!row) return null;
    const result = await verifyAuthenticationResponse({
      response,
      expectedChallenge: challenge.challenge,
      expectedOrigin: challenge.origin,
      expectedRPID: challenge.rp_id,
      requireUserVerification: true,
      credential: { id: row.credential_id, publicKey: fromB64u(row.public_key), counter: row.counter, transports: JSON.parse(row.transports_json) },
    });
    if (!result.verified || !result.authenticationInfo.userVerified) return null;
    db.prepare('UPDATE passkeys SET counter = ? WHERE credential_id = ?').run(result.authenticationInfo.newCounter, row.credential_id);
    return row;
  };
  const useTotp = (code, now = Date.now()) => {
    const row = db.prepare('SELECT * FROM totp_settings WHERE id = 1 AND enabled_at IS NOT NULL').get();
    if (!row) return false;
    const step = matchingTotpStep(unseal(row), code, now);
    if (step === null || step <= row.last_used_step) return false;
    db.prepare('UPDATE totp_settings SET last_used_step = ? WHERE id = 1').run(step);
    return true;
  };
  const securityStatus = request => currentUser(request) ? {
    username: getAdmin.get().username,
    authorName: getAdmin.get().author_name,
    passkeys: listPasskeys(),
    totpEnabled: Boolean(db.prepare('SELECT 1 FROM totp_settings WHERE id = 1 AND enabled_at IS NOT NULL').get()),
  } : null;

  async function securityAction(action, data, request, origin) {
    const hash = sessionHash(request);
    const user = currentUser(request);
    if (!hash || !user) return reject(401, 'unauthorized');
    const rpId = new URL(origin).hostname;
    if (action === 'author-name') {
      if (typeof data.authorName !== 'string' || data.authorName.length > 100 ||
          /[\u0000-\u001f\u007f]/u.test(data.authorName)) return reject(400, 'invalid-input');
      const authorName = data.authorName.trim();
      db.prepare('UPDATE administrator SET author_name=? WHERE username=?').run(authorName, user.username);
      return { status: 200, body: { authorName } };
    }
    if (action === 'passkey-registration-auth') {
      const keys = credentials();
      if (!keys.length) return reject(409, 'passkey-required');
      const options = await generateAuthenticationOptions({
        rpID: rpId, userVerification: 'required',
        allowCredentials: keys.map(({ credential_id, transports_json }) => ({
          id: credential_id, transports: JSON.parse(transports_json),
        })),
      });
      storeChallenge(hash, 'authorize-passkey-registration', options, origin, rpId);
      return { status: 200, body: options };
    }
    if (action === 'passkey-options') {
      if (credentials().length && data.method !== 'password-totp') {
        const challenge = consumeChallenge(hash, 'authorize-passkey-registration');
        if (!challenge || challenge.origin !== origin) return reject(401, 'verification-failed');
        try {
          const key = await verifiedAssertion(data.authorization, challenge);
          if (!key || !currentUser(request) || !credentials().some(item => item.credential_id === key.credential_id)) {
            return reject(401, 'verification-failed');
          }
        } catch {
          return reject(401, 'verification-failed');
        }
      } else {
        if (!(await verifyPassword(user.username, data.password)) || !currentUser(request)) return reject(401, 'invalid-credentials');
        const totpEnabled = Boolean(db.prepare('SELECT 1 FROM totp_settings WHERE id = 1').get());
        if (credentials().length && (!totpEnabled || data.method !== 'password-totp')) return reject(401, 'verification-failed');
        if (totpEnabled && !useTotp(String(data.code ?? ''))) return reject(401, 'invalid-code');
      }
      const options = await generateRegistrationOptions({
        rpName: 'MySample', rpID: rpId, userName: user.username, userID: userHandle(), userDisplayName: user.username,
        attestationType: 'none', authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
        excludeCredentials: credentials().map(item => ({ id: item.credential_id, transports: JSON.parse(item.transports_json) })),
      });
      storeChallenge(hash, 'register-passkey', options, origin, rpId);
      return { status: 200, body: options };
    }
    if (action === 'passkey-verify') {
      const label = typeof data.name === 'string' ? data.name.trim().slice(0, 64) : '';
      if (!label || !data.response || typeof data.response !== 'object') return reject(400, 'invalid-input');
      const challenge = consumeChallenge(hash, 'register-passkey');
      if (!challenge) return reject(400, 'challenge-expired');
      try {
        const verification = await verifyRegistrationResponse({ response: data.response, expectedChallenge: challenge.challenge,
          expectedOrigin: challenge.origin, expectedRPID: challenge.rp_id, requireUserVerification: true });
        if (!verification.verified || !verification.registrationInfo.userVerified) return reject(400, 'verification-failed');
        const info = verification.registrationInfo;
        const credential = info.credential;
        const id = credential.id;
        db.prepare('INSERT INTO passkeys (credential_id, public_key, counter, transports_json, name, created_at) VALUES (?, ?, ?, ?, ?, ?)')
          .run(id, b64u(credential.publicKey), credential.counter, JSON.stringify(credential.transports ?? []), label, Date.now());
        return { status: 201, body: { security: securityStatus(request) } };
      } catch { return reject(400, 'verification-failed'); }
    }
    if (action === 'totp-options') {
      const keys = credentials();
      if (!keys.length) return reject(409, 'passkey-required');
      const options = await generateAuthenticationOptions({
        rpID: rpId,
        allowCredentials: keys.map(key => ({ id: key.credential_id, transports: JSON.parse(key.transports_json) })),
        userVerification: 'required',
      });
      storeChallenge(hash, 'enable-totp', options, origin, rpId);
      return { status: 200, body: options };
    }
    if (action === 'totp-start') {
      if (credentials().length) {
        const challenge = consumeChallenge(hash, 'enable-totp');
        if (!challenge || challenge.origin !== origin) return reject(401, 'verification-failed');
        try {
          if (!(await verifiedAssertion(data.response, challenge)) || !currentUser(request)) {
            return reject(401, 'verification-failed');
          }
        } catch {
          return reject(401, 'verification-failed');
        }
      } else {
        if (!(await verifyPassword(user.username, data.password)) || credentials().length || !currentUser(request)) {
          return reject(401, 'invalid-credentials');
        }
      }
      if (db.prepare('SELECT 1 FROM totp_settings WHERE id = 1 AND enabled_at IS NOT NULL').get()) return reject(409, 'already-enabled');
      const secret = randomBytes(20);
      const sealed = seal(secret);
      db.prepare(`INSERT INTO totp_enrollments VALUES (?, ?, ?, ?, ?) ON CONFLICT(session_hash) DO UPDATE SET
        secret_ciphertext=excluded.secret_ciphertext, secret_iv=excluded.secret_iv, secret_tag=excluded.secret_tag, expires_at=excluded.expires_at`)
        .run(hash, sealed.ciphertext, sealed.iv, sealed.tag, Date.now() + 10 * 60_000);
      const encoded = encodeBase32(secret);
      const label = encodeURIComponent(`MySample:${user.username}`);
      return { status: 200, body: { secret: encoded, otpauthUrl: `otpauth://totp/${label}?secret=${encoded}&issuer=MySample&algorithm=SHA1&digits=6&period=30` } };
    }
    if (action === 'totp-confirm') {
      const enrollment = db.prepare('SELECT * FROM totp_enrollments WHERE session_hash = ? AND expires_at > ?').get(hash, Date.now());
      if (!enrollment) return reject(400, 'challenge-expired');
      const secret = unseal(enrollment);
      const step = matchingTotpStep(secret, String(data.code ?? ''));
      if (step === null) return reject(400, 'invalid-code');
      db.prepare(`INSERT INTO totp_settings (id, secret_ciphertext, secret_iv, secret_tag, last_used_step, enabled_at)
        VALUES (1, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET secret_ciphertext=excluded.secret_ciphertext,
        secret_iv=excluded.secret_iv, secret_tag=excluded.secret_tag, last_used_step=excluded.last_used_step, enabled_at=excluded.enabled_at`)
        .run(enrollment.secret_ciphertext, enrollment.secret_iv, enrollment.secret_tag, step, Date.now());
      db.prepare('DELETE FROM totp_enrollments WHERE session_hash = ?').run(hash);
      return { status: 200, body: { security: securityStatus(request) } };
    }
    if (action === 'totp-disable') {
      if (!(await verifyPassword(user.username, data.password))) return reject(401, 'invalid-credentials');
      db.prepare('DELETE FROM totp_settings WHERE id = 1').run();
      return { status: 200, body: { security: securityStatus(request) } };
    }
    if (action === 'passkey-remove') {
      const id = String(data.credentialId ?? '');
      if (!id || !(await verifyPassword(user.username, data.password))) return reject(401, 'invalid-credentials');
      const hasTotp = Boolean(db.prepare('SELECT 1 FROM totp_settings WHERE id = 1 AND enabled_at IS NOT NULL').get());
      if (hasTotp && !useTotp(String(data.code ?? ''))) return reject(401, 'invalid-credentials');
      db.prepare('DELETE FROM passkeys WHERE credential_id = ?').run(id);
      return { status: 200, body: { security: securityStatus(request) } };
    }
    if (action === 'password-change-options') {
      const keys = credentials();
      if (!keys.length) return reject(409, 'passkey-required');
      const options = await generateAuthenticationOptions({ rpID: rpId, allowCredentials: keys.map(item => ({ id: item.credential_id, transports: JSON.parse(item.transports_json) })), userVerification: 'required' });
      storeChallenge(hash, 'change-password', options, origin, rpId);
      return { status: 200, body: options };
    }
    if (action === 'password-change') {
      const password = typeof data.password === 'string' ? data.password : '';
      if (password.length < 12 || password.length > 256 || data.confirmPassword !== password) return reject(400, 'invalid-input');
      try {
        if (data.method === 'password-totp') {
          if (!(await verifyPassword(user.username, data.currentPassword)) || !currentUser(request) ||
              !useTotp(String(data.code ?? ''))) return reject(401, 'invalid-credentials');
        } else {
          const challenge = consumeChallenge(hash, 'change-password');
          if (!challenge || challenge.origin !== origin) return reject(400, 'challenge-expired');
          if (!(await verifiedAssertion(data.response, challenge))) return reject(401, 'verification-failed');
        }
        const salt = randomBytes(16).toString('hex');
        const key = await scrypt(password, salt, 64);
        if (!currentUser(request)) return reject(401, 'unauthorized');
        db.prepare('UPDATE administrator SET salt = ?, password_hash = ? WHERE id = 1').run(salt, key.toString('hex'));
        db.prepare('DELETE FROM sessions').run();
        return { status: 200, body: { changed: true }, cookie: issueSession(request, new URL(origin).protocol === 'https:') };
      } catch { return reject(401, 'verification-failed'); }
    }
    return reject(404, 'not-found');
  }

  const reject = (status, error) => ({ status, body: { error } });
  return {
    currentUser,
    securityStatus,
    securityAction,
    saveReagent,
    searchReagents: query => matchReagents(query, false),
    findReagents: name => matchReagents(name, true),
    pubchemDays,
    setPubChemDays: days => db.prepare('INSERT INTO pubchem_settings VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET days = excluded.days').run(days),
    cachedPubChemSearch,
    savePubChemSearch,
    cachedChemicalLookup,
    saveChemicalLookup,
    close: () => db.close(),
    status: request => ({ hasAdmin: Boolean(getAdmin.get()), user: currentUser(request) }),
    async submit(action, data, request, origin) {
      const secure = origin.startsWith('https:');
      if (action === 'login-passkey') {
        const account = getAdmin.get();
        if (!account || typeof data.token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(data.token)) {
          return reject(401, 'verification-failed');
        }
        const challenge = consumeChallenge(digest(data.token + account.password_hash), 'login-passkey');
        if (!challenge || challenge.origin !== origin) return reject(401, 'verification-failed');
        try {
          const credential = await verifiedAssertion(data.response, challenge);
          if (!credential || getAdmin.get().password_hash !== account.password_hash ||
              !db.prepare('SELECT 1 FROM passkeys WHERE credential_id = ?').get(credential.credential_id)) {
            return reject(401, 'verification-failed');
          }
        } catch {
          return reject(401, 'verification-failed');
        }
        return { status: 200, body: { user: { username: account.username } }, cookie: issueSession(request, secure) };
      }
      if (action === 'logout') {
        const hash = sessionHash(request);
        if (hash) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hash);
        return { status: 200, body: { user: null }, cookie: sessionCookie('', 0, secure) };
      }

      const username = typeof data.username === 'string' ? data.username.trim() : '';
      const password = typeof data.password === 'string' ? data.password : '';
      if (action === 'login-passkey-options') {
        const account = getAdmin.get();
        if (account?.username !== username || !usernamePattern.test(username)) return reject(401, 'invalid-credentials');
        const keys = credentials();
        if (!keys.length) return reject(401, 'verification-failed');
        const rpId = new URL(origin).hostname;
        const options = await generateAuthenticationOptions({
          rpID: rpId,
          allowCredentials: keys.map(key => ({ id: key.credential_id, transports: JSON.parse(key.transports_json) })),
          userVerification: 'required',
        });
        const token = random();
        db.prepare('DELETE FROM auth_challenges WHERE expires_at <= ?').run(Date.now());
        storeChallenge(digest(token + account.password_hash), 'login-passkey', options, origin, rpId);
        return { status: 200, body: { options, token } };
      }

      if (!usernamePattern.test(username) || !password || password.length > 256) return reject(400, 'invalid-input');

      if (action === 'setup') {
        if (password.length < 12) return reject(400, 'invalid-input');
        if (getAdmin.get()) return reject(409, 'already-configured');
        let expected;
        try {
          expected = Buffer.from(readFileSync(bootstrapFile, 'utf8').trim());
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
          return reject(409, 'already-configured');
        }
        const supplied = Buffer.from(typeof data.token === 'string' ? data.token.trim() : '');
        if (expected.length === 0 || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
          return reject(403, 'invalid-token');
        }
        const salt = randomBytes(16).toString('hex');
        const key = await scrypt(password, salt, 64);
        const created = db.prepare('INSERT OR IGNORE INTO administrator (id, username, salt, password_hash, webauthn_user_id) VALUES (1, ?, ?, ?, ?)')
          .run(username, salt, key.toString('hex'), random());
        if (!created.changes) return reject(409, 'already-configured');
        rmSync(bootstrapFile, { force: true });
        return { status: 201, body: { user: { username } }, cookie: issueSession(request, secure) };
      }

      const account = getAdmin.get();
      if (!(await verifyPassword(username, password)) || getAdmin.get().password_hash !== account.password_hash) {
        return reject(401, 'invalid-credentials');
      }
      const totpEnabled = Boolean(db.prepare('SELECT 1 FROM totp_settings WHERE id = 1').get());
      if (totpEnabled) {
        if (!data.code) return { status: 401, body: { error: 'factor-required', totpEnabled: true } };
        if (typeof data.code !== 'string' || !useTotp(data.code)) return reject(401, 'invalid-code');
      }
      return { status: 200, body: { user: { username } }, cookie: issueSession(request, secure) };
    },
  };
}
