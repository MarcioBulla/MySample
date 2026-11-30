import { randomBytes, scrypt as deriveKey, timingSafeEqual, createHash } from 'node:crypto';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';

const scrypt = promisify(deriveKey);
const duration = 12 * 60 * 60;
const cookieName = 'mysample_session';
const usernamePattern = /^[A-Za-z0-9._@-]{1,64}$/;
const digest = value => createHash('sha256').update(value).digest('hex');
const random = () => randomBytes(32).toString('base64url');

export function openAuthentication(directory) {
  const db = new DatabaseSync(join(directory, 'auth.sqlite'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS administrator (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      username TEXT NOT NULL,
      salt TEXT NOT NULL,
      password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL
    );
  `);
  const bootstrapFile = join(directory, 'bootstrap-token');
  const getAdmin = db.prepare('SELECT username, salt, password_hash FROM administrator WHERE id = 1');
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
  const sessionHash = request => {
    const token = cookieToken(request);
    return token && digest(token);
  };
  const currentUser = request => {
    const hash = sessionHash(request);
    if (!hash || !db.prepare('SELECT 1 FROM sessions WHERE token_hash = ? AND expires_at > ?').get(hash, Date.now())) return null;
    return { username: getAdmin.get().username };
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

  const reject = (status, error) => ({ status, body: { error } });
  return {
    currentUser,
    close: () => db.close(),
    status: request => ({ hasAdmin: Boolean(getAdmin.get()), user: currentUser(request) }),
    async submit(action, data, request, secure) {
      if (action === 'logout') {
        const hash = sessionHash(request);
        if (hash) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hash);
        return { status: 200, body: { user: null }, cookie: sessionCookie('', 0, secure) };
      }

      const username = typeof data.username === 'string' ? data.username.trim() : '';
      const password = typeof data.password === 'string' ? data.password : '';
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
        const created = db.prepare('INSERT OR IGNORE INTO administrator VALUES (1, ?, ?, ?)').run(username, salt, key.toString('hex'));
        if (!created.changes) return reject(409, 'already-configured');
        rmSync(bootstrapFile, { force: true });
        return { status: 201, body: { user: { username } }, cookie: issueSession(request, secure) };
      }

      const account = getAdmin.get();
      const key = await scrypt(password, account?.salt ?? 'mysample-timing-salt', 64);
      const expected = account ? Buffer.from(account.password_hash, 'hex') : Buffer.alloc(64);
      if (!timingSafeEqual(key, expected) || account?.username !== username) return reject(401, 'invalid-credentials');
      return { status: 200, body: { user: { username } }, cookie: issueSession(request, secure) };
    },
  };
}
