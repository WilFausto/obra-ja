/**
 * Banco de testes em memória (PGlite + PostGIS) que imita o ambiente do
 * Supabase o suficiente para testar as migrações, os gatilhos e o RLS:
 * papéis anon/authenticated, schema auth com auth.users e auth.uid().
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";

const ROOT = join(__dirname, "..", "..");
const MIGRATIONS_DIR = join(ROOT, "supabase", "migrations");

const SUPABASE_SHIM = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;

  create schema auth;
  grant usage on schema auth to anon, authenticated;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text,
    phone text,
    raw_user_meta_data jsonb not null default '{}'::jsonb
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant execute on function auth.uid() to anon, authenticated;

  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;

export type TestDb = Awaited<ReturnType<typeof createTestDb>>;

export async function createTestDb() {
  const db = await PGlite.create({ extensions: { postgis } });
  await db.exec(SUPABASE_SHIM);

  const files = readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) {
    await db.exec(readFileSync(join(MIGRATIONS_DIR, file), "utf8"));
  }
  await db.exec(readFileSync(join(ROOT, "supabase", "seed.sql"), "utf8"));

  /** Executa como superusuário (equivale ao service role / painel). */
  async function admin<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
    await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false);");
    const res = await db.query<T>(sql, params);
    return res.rows;
  }

  /** Executa como um usuário autenticado, sujeito ao RLS. */
  async function as<T = Record<string, unknown>>(userId: string | null, sql: string, params: unknown[] = []) {
    await db.exec("reset role;");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId ?? ""]);
    await db.exec(userId ? "set role authenticated;" : "set role anon;");
    try {
      const res = await db.query<T>(sql, params);
      return res.rows;
    } finally {
      await db.exec("reset role;");
    }
  }

  /** Cria uma conta como o Supabase Auth faria. */
  async function createUser(name: string, phone: string) {
    const rows = await admin<{ id: string }>(
      "insert into auth.users (phone, raw_user_meta_data) values ($1, jsonb_build_object('full_name', $2::text)) returning id",
      [phone, name],
    );
    return rows[0].id;
  }

  return { db, admin, as, createUser };
}
