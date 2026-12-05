import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";

export interface QueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number;
}

interface DbDriver {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<QueryResult<T>>;
  exec(sql: string): Promise<void>;
}

const globalForDb = globalThis as unknown as {
  __skilloraDbDriver?: DbDriver;
  __skilloraBootstrapPromise?: Promise<void>;
};

function createDriver(): DbDriver {
  if (process.env.DATABASE_URL) {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_URL.includes("supabase")
        ? { rejectUnauthorized: false }
        : undefined,
    });
    return {
      async query<T>(sql: string, params: unknown[] = []): Promise<QueryResult<T>> {
        const res = await pool.query(sql, params);
        return { rows: res.rows as T[], rowCount: res.rowCount ?? res.rows.length };
      },
      async exec(sql: string): Promise<void> {
        await pool.query(sql);
      },
    };
  }

  const useMemory = process.env.SKILLORA_TEST_DB === "memory";
  const dataDir = path.join(process.cwd(), "data", "skillora-pg");
  if (!useMemory) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const client = useMemory ? new PGlite() : new PGlite(dataDir);

  return {
    async query<T>(sql: string, params: unknown[] = []): Promise<QueryResult<T>> {
      const res = await client.query<T>(sql, params);
      return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
    },
    async exec(sql: string): Promise<void> {
      await client.exec(sql);
    },
  };
}

function getDriver(): DbDriver {
  if (!globalForDb.__skilloraDbDriver) {
    globalForDb.__skilloraDbDriver = createDriver();
  }
  return globalForDb.__skilloraDbDriver;
}

export async function ensureDatabaseReady(): Promise<void> {
  if (!globalForDb.__skilloraBootstrapPromise) {
    globalForDb.__skilloraBootstrapPromise = (async () => {
      const driver = getDriver();
      const migrationPath = path.join(
        process.cwd(),
        "database",
        "migrations",
        "001_init.sql"
      );
      const schemaSql = fs.readFileSync(migrationPath, "utf-8");
      await driver.exec(schemaSql);

      const { seedDatabaseIfEmpty } = await import("./seed");
      await seedDatabaseIfEmpty(driver);
    })().catch((err) => {
      globalForDb.__skilloraBootstrapPromise = undefined;
      throw err;
    });
  }
  return globalForDb.__skilloraBootstrapPromise;
}

export async function query<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  await ensureDatabaseReady();
  return getDriver().query<T>(sql, params);
}

export async function queryOne<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<T | null> {
  const res = await query<T>(sql, params);
  return res.rows[0] ?? null;
}

export async function execSql(sql: string): Promise<void> {
  await ensureDatabaseReady();
  return getDriver().exec(sql);
}

export async function resetDatabaseForTests(): Promise<void> {
  globalForDb.__skilloraDbDriver = undefined;
  globalForDb.__skilloraBootstrapPromise = undefined;
  await ensureDatabaseReady();
}
