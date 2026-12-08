import fs from "node:fs";
import path from "node:path";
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
  __grinditUpDbDriver?: DbDriver;
  __grinditUpBootstrapPromise?: Promise<void>;
};

function createDriver(): DbDriver {
  if (process.env.DATABASE_URL) {
    // Supabase session pooler (:5432) caps total clients at ~15 across all serverless lambdas
    // and throws EMAXCONNSESSION under load. Use Supavisor transaction mode (:6543) instead.
    const connectionString = process.env.DATABASE_URL.replace(
      ".pooler.supabase.com:5432/",
      ".pooler.supabase.com:6543/"
    );
    const pool = new Pool({
      connectionString,
      max: process.env.VERCEL === "1" ? 6 : 5,
      idleTimeoutMillis: 2500,
      allowExitOnIdle: true,
      connectionTimeoutMillis: 10000,
      ssl: connectionString.includes("supabase")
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

  if (process.env.VERCEL === "1") {
    throw new Error(
      "DATABASE_URL environment variable is not set in Vercel Project Settings."
    );
  }

  const useMemory = process.env.GRINDIT_UP_TEST_DB === "memory";
  const dataDir = path.join(process.cwd(), "data", "grindit-up-pg");
  let clientPromise: Promise<import("@electric-sql/pglite").PGlite> | null = null;

  const getPglite = async () => {
    if (!clientPromise) {
      clientPromise = (async () => {
        const { PGlite } = await import("@electric-sql/pglite");
        if (!useMemory) {
          fs.mkdirSync(dataDir, { recursive: true });
        }
        return useMemory ? new PGlite() : new PGlite(dataDir);
      })();
    }
    return clientPromise;
  };

  return {
    async query<T>(sql: string, params: unknown[] = []): Promise<QueryResult<T>> {
      const client = await getPglite();
      const res = await client.query<T>(sql, params);
      return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
    },
    async exec(sql: string): Promise<void> {
      const client = await getPglite();
      await client.exec(sql);
    },
  };
}

function getDriver(): DbDriver {
  if (!globalForDb.__grinditUpDbDriver) {
    globalForDb.__grinditUpDbDriver = createDriver();
  }
  return globalForDb.__grinditUpDbDriver;
}

const SCHEMA_COMPAT_MIGRATIONS = `
  ALTER TABLE faculty_profiles ADD COLUMN IF NOT EXISTS institution_name TEXT;
  ALTER TABLE faculty_profiles ADD COLUMN IF NOT EXISTS id_card_url TEXT;
  ALTER TABLE courses ADD COLUMN IF NOT EXISTS module_count INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE courses ADD COLUMN IF NOT EXISTS whatsapp_group_link TEXT;
  ALTER TABLE course_modules ADD COLUMN IF NOT EXISTS week_number INTEGER;
  ALTER TABLE workshops ADD COLUMN IF NOT EXISTS whatsapp_group_link TEXT;
  ALTER TABLE workshop_registrations ADD COLUMN IF NOT EXISTS participant_name TEXT;
  ALTER TABLE workshop_registrations ADD COLUMN IF NOT EXISTS participant_email TEXT;
  ALTER TABLE workshop_registrations ADD COLUMN IF NOT EXISTS participant_phone TEXT;
  ALTER TABLE workshop_registrations ADD COLUMN IF NOT EXISTS college_name TEXT;
  ALTER TABLE workshop_registrations ADD COLUMN IF NOT EXISTS certificate_type TEXT DEFAULT 'participation';
  ALTER TABLE workshop_registrations ADD COLUMN IF NOT EXISTS certificate_code TEXT;
  ALTER TABLE certificates ADD COLUMN IF NOT EXISTS recipient_email TEXT;
  ALTER TABLE certificates ADD COLUMN IF NOT EXISTS certificate_type TEXT NOT NULL DEFAULT 'achievement';
  ALTER TABLE lessons ADD COLUMN IF NOT EXISTS file_url TEXT;
  ALTER TABLE questions ADD COLUMN IF NOT EXISTS question_type TEXT NOT NULL DEFAULT 'quiz';
  ALTER TABLE questions ADD COLUMN IF NOT EXISTS programming_language TEXT;
  ALTER TABLE questions ADD COLUMN IF NOT EXISTS starter_code TEXT;
  ALTER TABLE questions ADD COLUMN IF NOT EXISTS expected_keywords JSONB NOT NULL DEFAULT '[]'::jsonb;
  ALTER TABLE questions ADD COLUMN IF NOT EXISTS reference_answer TEXT;
  ALTER TABLE main_examinations ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ;
  CREATE TABLE IF NOT EXISTS course_sub_lecturers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    lecturer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(course_id, lecturer_id)
  );
  CREATE TABLE IF NOT EXISTS course_live_classes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    module_id UUID REFERENCES course_modules(id) ON DELETE SET NULL,
    lecturer_id UUID REFERENCES users(id) ON DELETE SET NULL,
    lecturer_name TEXT,
    title TEXT NOT NULL,
    description TEXT,
    scheduled_at TIMESTAMPTZ NOT NULL,
    duration_minutes INTEGER NOT NULL DEFAULT 60,
    meeting_link TEXT,
    recorded_video_url TEXT,
    notes_url TEXT,
    notes_title TEXT,
    status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'completed', 'cancelled')),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS college_workshops (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    workshop_date DATE NOT NULL,
    days_count INTEGER NOT NULL DEFAULT 1,
    days_label TEXT,
    schedule_details TEXT,
    members_going TEXT,
    venue_college TEXT,
    whatsapp_group_link TEXT,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'live', 'completed', 'cancelled')),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS college_workshop_registrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workshop_id UUID NOT NULL REFERENCES college_workshops(id) ON DELETE CASCADE,
    student_name TEXT NOT NULL,
    student_email TEXT NOT NULL,
    college_name TEXT NOT NULL,
    branch TEXT NOT NULL,
    otp_verified BOOLEAN NOT NULL DEFAULT TRUE,
    certificate_issued BOOLEAN NOT NULL DEFAULT FALSE,
    certificate_type TEXT DEFAULT 'participation',
    certificate_code TEXT,
    registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_college_workshop_reg_email
    ON college_workshop_registrations(workshop_id, LOWER(student_email));
  ALTER TABLE certificates ADD COLUMN IF NOT EXISTS college_workshop_id UUID REFERENCES college_workshops(id) ON DELETE SET NULL;
  DO $$
  BEGIN
    ALTER TABLE workshop_registrations ALTER COLUMN user_id DROP NOT NULL;
  EXCEPTION WHEN OTHERS THEN NULL;
  END $$;
  DO $$
  BEGIN
    ALTER TABLE certificates ALTER COLUMN user_id DROP NOT NULL;
  EXCEPTION WHEN OTHERS THEN NULL;
  END $$;
  CREATE UNIQUE INDEX IF NOT EXISTS idx_workshop_reg_email
    ON workshop_registrations(workshop_id, LOWER(participant_email))
    WHERE participant_email IS NOT NULL;
  DO $$
  BEGIN
    ALTER TABLE lessons DROP CONSTRAINT IF EXISTS lessons_lesson_type_check;
    ALTER TABLE lessons ADD CONSTRAINT lessons_lesson_type_check CHECK (lesson_type IN ('video', 'reading', 'file', 'live', 'lab'));
  EXCEPTION WHEN duplicate_object THEN NULL;
  END $$;
  DO $$
  BEGIN
    ALTER TABLE questions DROP CONSTRAINT IF EXISTS questions_question_type_check;
    ALTER TABLE questions ADD CONSTRAINT questions_question_type_check CHECK (question_type IN ('quiz', 'text', 'programming'));
  EXCEPTION WHEN duplicate_object THEN NULL;
  END $$;
  DO $$
  BEGIN
    ALTER TABLE email_logs DROP CONSTRAINT IF EXISTS email_logs_provider_check;
    ALTER TABLE email_logs ADD CONSTRAINT email_logs_provider_check CHECK (provider IN ('resend', 'gmail', 'zoho', 'smtp', 'local_queue'));
  EXCEPTION WHEN duplicate_object THEN NULL;
  END $$;
`;

export async function ensureDatabaseReady(): Promise<void> {
  if (!globalForDb.__grinditUpBootstrapPromise) {
    globalForDb.__grinditUpBootstrapPromise = (async () => {
      const driver = getDriver();

      // In production / Supabase, skip re-reading & re-executing 001_init.sql on every cold start
      // once the core tables already exist.
      if (process.env.DATABASE_URL) {
        const existingSchema = await driver.query<{ tbl: string | null }>(
          `SELECT to_regclass('public.users')::text AS tbl`
        );
        if (existingSchema.rows[0]?.tbl) {
          await driver.exec(SCHEMA_COMPAT_MIGRATIONS);
          return;
        }
      }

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
      globalForDb.__grinditUpBootstrapPromise = undefined;
      throw err;
    });
  }
  return globalForDb.__grinditUpBootstrapPromise;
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
  globalForDb.__grinditUpDbDriver = undefined;
  globalForDb.__grinditUpBootstrapPromise = undefined;
  await ensureDatabaseReady();
}

let facultyColumnsEnsured = false;

export async function ensureFacultyVerificationColumns(): Promise<void> {
  if (facultyColumnsEnsured) return;
  await ensureDatabaseReady();
  await execSql(`
    ALTER TABLE faculty_profiles ADD COLUMN IF NOT EXISTS institution_name TEXT;
    ALTER TABLE faculty_profiles ADD COLUMN IF NOT EXISTS id_card_url TEXT;
  `);
  facultyColumnsEnsured = true;
}

let curriculumColumnsEnsured = false;

export async function ensureCourseCurriculumColumns(): Promise<void> {
  if (curriculumColumnsEnsured) return;
  await ensureDatabaseReady();
  await execSql(SCHEMA_COMPAT_MIGRATIONS);
  curriculumColumnsEnsured = true;
}

export const ensureWorkshopCommunityColumns = ensureCourseCurriculumColumns;
export const ensureCollegeWorkshopColumns = ensureCourseCurriculumColumns;
