/**
 * Minimal database layer.
 *
 * One SQL dialect is written once and executed against either SQLite (default,
 * zero-setup local development) or Postgres (production). Queries are authored
 * with `?` placeholders; the Postgres adapter rewrites them to `$1, $2, ...`.
 *
 * All columns are TEXT/INTEGER and timestamps are ISO-8601 strings, which keeps
 * the two dialects behaviourally identical for this schema.
 */

export interface Db {
  all<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  get<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | undefined>;
  run(sql: string, params?: unknown[]): Promise<void>;
  dialect: "sqlite" | "postgres";
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
     id TEXT PRIMARY KEY,
     email TEXT NOT NULL UNIQUE,
     name TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS documents (
     id TEXT PRIMARY KEY,
     owner_id TEXT NOT NULL REFERENCES users(id),
     title TEXT NOT NULL,
     content_html TEXT NOT NULL,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS shares (
     document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
     user_id TEXT NOT NULL REFERENCES users(id),
     role TEXT NOT NULL,
     created_at TEXT NOT NULL,
     PRIMARY KEY (document_id, user_id)
   )`,
  `CREATE INDEX IF NOT EXISTS idx_documents_owner ON documents(owner_id)`,
  `CREATE INDEX IF NOT EXISTS idx_shares_user ON shares(user_id)`,
];

export const SEED_USERS = [
  { id: "usr_ava", email: "ava@folio.test", name: "Ava Mercado" },
  { id: "usr_noah", email: "noah@folio.test", name: "Noah Reyes" },
  { id: "usr_iris", email: "iris@folio.test", name: "Iris Tan" },
];

/** Rewrites `?` placeholders to Postgres `$n`, ignoring `?` inside strings. */
export function toPostgresPlaceholders(sql: string): string {
  let n = 0;
  let inString = false;
  let out = "";
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") inString = !inString;
    if (ch === "?" && !inString) {
      out += `$${++n}`;
    } else {
      out += ch;
    }
  }
  return out;
}

export async function createSqliteDb(file: string): Promise<Db> {
  const { default: Database } = await import("better-sqlite3");
  let conn: import("better-sqlite3").Database;
  try {
    if (file !== ":memory:") {
      const { mkdirSync } = await import("node:fs");
      const { dirname } = await import("node:path");
      mkdirSync(dirname(file), { recursive: true });
    }
    conn = new Database(file);
  } catch (cause) {
    // The usual cause is deploying to a serverless host, where the filesystem
    // is read-only, without setting DATABASE_URL. Say so instead of surfacing
    // a bare EROFS.
    throw new Error(
      `Could not open the SQLite database at "${file}". ` +
        "On a serverless host the filesystem is read-only — set DATABASE_URL to a " +
        "Postgres connection string, or set SQLITE_PATH to a writable directory.",
      { cause },
    );
  }
  conn.pragma("journal_mode = WAL");
  conn.pragma("foreign_keys = ON");

  return {
    dialect: "sqlite",
    async all<T>(sql: string, params: unknown[] = []) {
      return conn.prepare(sql).all(...(params as never[])) as T[];
    },
    async get<T>(sql: string, params: unknown[] = []) {
      return conn.prepare(sql).get(...(params as never[])) as T | undefined;
    },
    async run(sql: string, params: unknown[] = []) {
      conn.prepare(sql).run(...(params as never[]));
    },
  };
}

async function createPostgresDb(url: string): Promise<Db> {
  const { Pool } = await import("pg");
  // TLS is decided by the connection string (`?sslmode=require` for hosted
  // Postgres such as Neon). Do not force `rejectUnauthorized: false` here —
  // that silently disables certificate verification on every remote host.
  const pool = new Pool({ connectionString: url, max: 3 });

  return {
    dialect: "postgres",
    async all<T>(sql: string, params: unknown[] = []) {
      const res = await pool.query(toPostgresPlaceholders(sql), params);
      return res.rows as T[];
    },
    async get<T>(sql: string, params: unknown[] = []) {
      const res = await pool.query(toPostgresPlaceholders(sql), params);
      return res.rows[0] as T | undefined;
    },
    async run(sql: string, params: unknown[] = []) {
      await pool.query(toPostgresPlaceholders(sql), params);
    },
  };
}

export async function migrate(db: Db): Promise<void> {
  for (const statement of SCHEMA) await db.run(statement);
}

/**
 * Idempotent: safe to run on every cold start. Demo accounts are keyed by id,
 * so an existing database picks up renamed emails without losing its documents.
 */
export async function seed(db: Db): Promise<void> {
  for (const user of SEED_USERS) {
    await db.run(
      `INSERT INTO users (id, email, name) VALUES (?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET email = excluded.email, name = excluded.name`,
      [user.id, user.email, user.name],
    );
  }
}

let dbPromise: Promise<Db> | null = null;

/**
 * Lazily connects, migrates and seeds. Memoised per server instance so the
 * schema check runs once per cold start rather than once per request.
 */
export function getDb(): Promise<Db> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const url = process.env.DATABASE_URL;
      const db = url?.startsWith("postgres")
        ? await createPostgresDb(url)
        : await createSqliteDb(process.env.SQLITE_PATH ?? "./data/docs.db");
      await migrate(db);
      await seed(db);
      return db;
    })();
  }
  return dbPromise;
}
