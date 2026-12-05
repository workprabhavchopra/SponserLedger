import 'server-only';
import { randomUUID } from 'node:crypto';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { demoMode, supabaseKey, supabaseUrl } from './config';
import { query, transaction } from './db';
import type { Profile, Role } from './models';

export const demoCookie = 'sponsor-ledger-demo';
const roleCookie = 'sponsor-ledger-role';
const cookieOptions = { httpOnly: true, sameSite: 'lax' as const, path: '/', maxAge: 60 * 60 * 24 * 14 };
export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function supabase() {
  if (!supabaseUrl || !supabaseKey) return null;
  const jar = await cookies();
  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (items: { name: string; value: string; options: CookieOptions }[]) => {
        try {
          items.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          // Middleware handles session refresh for Server Components.
        }
      },
    },
  });
}

export async function currentProfile(): Promise<Profile | null> {
  if (demoMode) {
    const jar = await cookies();
    const scope = jar.get(demoCookie)?.value;
    const role = jar.get(roleCookie)?.value;
    if (!scope || !uuidPattern.test(scope) || (role !== 'organizer' && role !== 'sponsor')) return null;
    const [profile] = await query<Profile>(
      'select * from sponsor_ledger.profiles where demo_scope = $1 and role = $2', [scope, role],
    );
    return profile ?? null;
  }
  const client = await supabase();
  if (!client) return null;
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email || !user.email_confirmed_at) return null;
  const [existing] = await query<Profile>(
    'select * from sponsor_ledger.profiles where id = $1 and demo_scope is null', [user.id],
  );
  if (existing?.email === user.email) return existing;
  const role: Role = user.user_metadata.role === 'organizer' ? 'organizer' : 'sponsor';
  const rawName = typeof user.user_metadata.name === 'string' ? user.user_metadata.name : '';
  const name = rawName.trim().slice(0, 80) || user.email.split('@')[0].slice(0, 80);
  const [profile] = await query<Profile>(`insert into sponsor_ledger.profiles (id, name, email, role)
    values ($1, $2, $3, $4) on conflict (id) do update set email = excluded.email returning *`,
    [user.id, name, user.email, role]);
  return profile;
}

export async function requireProfile() {
  const profile = await currentProfile();
  if (!profile) redirect('/sign-in');
  return profile;
}

export async function useDemoRole(role: Role) {
  if (!demoMode) throw new Error('Demo is disabled');
  const jar = await cookies();
  const existing = jar.get(demoCookie)?.value;
  const known = existing && uuidPattern.test(existing) &&
    (await query<{ id: string }>('select id from sponsor_ledger.profiles where demo_scope = $1 limit 1', [existing]))[0];
  const scope = known ? existing! : randomUUID();

  if (!known) {
    const organizer = randomUUID();
    await transaction(async run => {
      await run(`insert into sponsor_ledger.profiles (id, name, email, role, demo_scope)
        values ($1, 'Aanya Rao', 'organizer@example.test', 'organizer', $2),
               ($3, 'Kabir Mehta', 'sponsor@example.test', 'sponsor', $2)`,
        [organizer, scope, randomUUID()]);
      await run(`insert into sponsor_ledger.campaigns
        (organizer_id, title, category, location, description, target_paise)
        values ($1, 'Campus Build Weekend', 'Technology', 'Chennai',
          'A student hackathon bringing together 200 builders for 24 hours of product development. Sponsors can support the event and collaborate on workshops, signage, and the final showcase.', 15000000),
        ($1, 'The Green Pitch', 'Sustainability', 'Bengaluru',
          'An inter-college pitch event for climate and circular economy ideas. Partners can help fund the student showcase and meet the teams building local solutions.', 8000000),
        ($1, 'Indie Creators Meetup', 'Arts & Media', 'Mumbai',
          'A one-day gathering for independent designers, filmmakers, and storytellers, with portfolio reviews and practical workshops for emerging talent.', 12000000)`, [organizer]);
    });
  }

  jar.set(demoCookie, scope, { ...cookieOptions, secure: false });
  jar.set(roleCookie, role, { ...cookieOptions, secure: false });
}
