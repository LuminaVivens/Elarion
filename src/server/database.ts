import 'server-only';

import Database from 'better-sqlite3';
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type { LegacyWorldStateV1, PublicUser, WorldState } from '@/lib/gameTypes';
import { createInitialWorld, normalizeWorld } from '@/lib/worldEngine';

const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

interface UserRow {
  id: string;
  username: string;
  display_name: string;
  password_salt: string;
  password_hash: string;
}

interface WorldRow {
  user_id: string;
  state_json: string;
}

const globalDatabase = globalThis as unknown as {
  elarionDb?: Database.Database;
  elarionStorage?: { mode: 'persistent' | 'temporary'; directory: string };
};

function openDatabase(dataDirectory: string) {
  mkdirSync(dataDirectory, { recursive: true });
  const db = new Database(path.join(dataDirectory, 'elarion.db'));
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      display_name TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS worlds (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      state_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);
  return db;
}

function canUseTemporaryFallback(error: unknown) {
  const code = typeof error === 'object' && error && 'code' in error ? error.code : undefined;
  return ['EACCES', 'EROFS', 'EPERM', 'ENOENT', 'SQLITE_CANTOPEN', 'SQLITE_READONLY'].includes(
    String(code),
  );
}

function createDatabase() {
  const configuredDirectory = process.env.ELARION_DATA_DIR;
  const dataDirectory = configuredDirectory ?? path.join(process.cwd(), 'data');

  try {
    const db = openDatabase(dataDirectory);
    globalDatabase.elarionStorage = { mode: 'persistent', directory: dataDirectory };
    return db;
  } catch (error) {
    if (configuredDirectory || !canUseTemporaryFallback(error)) throw error;

    const temporaryDirectory = path.join('/tmp', 'elarion');
    console.warn('Elarion: katalog danych jest niedostępny; używam katalogu tymczasowego.');
    const db = openDatabase(temporaryDirectory);
    globalDatabase.elarionStorage = { mode: 'temporary', directory: temporaryDirectory };
    return db;
  }
}

export function getStorageInfo() {
  return globalDatabase.elarionStorage ?? { mode: 'persistent' as const, directory: '' };
}

export function getDb() {
  globalDatabase.elarionDb ??= createDatabase();
  return globalDatabase.elarionDb;
}

function toPublicUser(row: UserRow): PublicUser {
  return { id: row.id, username: row.username, displayName: row.display_name };
}

function hashPassword(password: string, salt: string) {
  return scryptSync(password, salt, 64).toString('hex');
}

export function createAccount(username: string, displayName: string, password: string): PublicUser {
  const db = getDb();
  const id = randomUUID();
  const salt = randomBytes(16).toString('hex');
  const passwordHash = hashPassword(password, salt);
  const now = Date.now();

  const create = db.transaction(() => {
    db.prepare(
      `INSERT INTO users (id, username, display_name, password_salt, password_hash, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(id, username, displayName, salt, passwordHash, now);

    const world = createInitialWorld(now);
    db.prepare('INSERT INTO worlds (user_id, state_json, updated_at) VALUES (?, ?, ?)').run(
      id,
      JSON.stringify(world),
      now,
    );
  });

  create();
  return { id, username, displayName };
}

export function verifyAccount(username: string, password: string): PublicUser | null {
  const row = getDb()
    .prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE')
    .get(username) as UserRow | undefined;
  if (!row) return null;

  const candidate = Buffer.from(hashPassword(password, row.password_salt), 'hex');
  const expected = Buffer.from(row.password_hash, 'hex');
  if (candidate.length !== expected.length || !timingSafeEqual(candidate, expected)) return null;
  return toPublicUser(row);
}

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function createSession(userId: string) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = Date.now() + SESSION_DURATION_MS;
  getDb()
    .prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .run(hashToken(token), userId, expiresAt);
  return { token, expiresAt };
}

export function getUserForSession(token: string | undefined): PublicUser | null {
  if (!token) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT users.*, sessions.expires_at
       FROM sessions JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ?`,
    )
    .get(hashToken(token)) as (UserRow & { expires_at: number }) | undefined;

  if (!row) return null;
  if (row.expires_at <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
    return null;
  }
  return toPublicUser(row);
}

export function deleteSession(token: string | undefined) {
  if (!token) return;
  getDb().prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
}

export function loadWorld(userId: string): WorldState {
  const db = getDb();
  const row = db.prepare('SELECT * FROM worlds WHERE user_id = ?').get(userId) as WorldRow | undefined;
  if (row) {
    const persisted = JSON.parse(row.state_json) as WorldState | LegacyWorldStateV1;
    return normalizeWorld(persisted);
  }

  const world = createInitialWorld();
  db.prepare('INSERT INTO worlds (user_id, state_json, updated_at) VALUES (?, ?, ?)').run(
    userId,
    JSON.stringify(world),
    world.updatedAt,
  );
  return world;
}

export function saveWorld(userId: string, world: WorldState) {
  getDb()
    .prepare(
      `INSERT INTO worlds (user_id, state_json, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at`,
    )
    .run(userId, JSON.stringify(world), world.updatedAt);
}
