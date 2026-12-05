import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import postgres from 'postgres';
import { demoMode } from './config';

export type Query = <T>(statement: string, params?: (string | number | null)[]) => Promise<T[]>;
type Database = { query: Query; transaction: <T>(work: (run: Query) => Promise<T>) => Promise<T> };

const state = globalThis as typeof globalThis & { sponsorLedgerDatabase?: Promise<Database> };

async function applyDemoMigration(db: PGlite, name: string) {
  const sql = await readFile(join(process.cwd(), 'supabase/migrations', name), 'utf8');
  await db.transaction(async tx => { await tx.exec(sql); });
}

async function open(): Promise<Database> {
  if (demoMode) {
    const { PGlite } = await import('@electric-sql/pglite');
    const path = process.env.SPONSOR_LEDGER_DEMO_DIR || join(process.cwd(), '.sponsor-ledger-demo');
    const db = await PGlite.create(path);
    try {
      const schema = await db.query<{ schema: string | null }>("select to_regnamespace('sponsor_ledger') as schema");
      if (!schema.rows[0]?.schema) {
        await applyDemoMigration(db, '20261205_sponsor_ledger.sql');
      }
      const onboarding = await db.query<{ relation: string | null }>(
        "select to_regclass('sponsor_ledger.stripe_connection_requests') as relation",
      );
      if (!onboarding.rows[0]?.relation) {
        await applyDemoMigration(db, '20261206_account_onboarding.sql');
      }
    } catch (error) {
      await db.close();
      throw error;
    }
    const run = (client: Pick<PGlite, 'query'>): Query => async <T>(statement: string, params: (string | number | null)[] = []) =>
      (await client.query<T>(statement, params)).rows;
    return { query: run(db), transaction: work => db.transaction(tx => work(run(tx))) };
  }

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required outside demo mode');
  const db = postgres(url, { ssl: 'verify-full', prepare: false, max: 5 });
  return {
    query: async <T>(statement: string, params: (string | number | null)[] = []) =>
      Array.from(await db.unsafe(statement, params)) as T[],
    transaction: async <T>(work: (run: Query) => Promise<T>): Promise<T> => {
      // Wrap the result so postgres.js cannot interpret a result array as queued queries.
      const result = await db.begin(async tx => ({
        value: await work(async <R>(statement: string, params: (string | number | null)[] = []) =>
          Array.from(await tx.unsafe(statement, params)) as R[]),
      }));
      return result.value;
    },
  };
}

async function database() {
  state.sponsorLedgerDatabase ??= open().catch(error => {
    delete state.sponsorLedgerDatabase;
    throw error;
  });
  return state.sponsorLedgerDatabase;
}

export const query: Query = async (statement, params) => (await database()).query(statement, params);
export async function transaction<T>(work: (run: Query) => Promise<T>) {
  return (await database()).transaction(work);
}
