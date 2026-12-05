import 'server-only';
import { randomUUID } from 'node:crypto';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { demoMode, supabaseKey, supabaseUrl } from './config';
import { query, transaction, type Query } from './db';
import type { Profile, Role } from './models';
import type { OrganizationType, RegistrationMethod } from './registration';

export const demoCookie = 'sponsor-ledger-demo';
export const roleCookie = 'sponsor-ledger-role';
const demoProfileCookie = 'sponsor-ledger-demo-profile';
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
    const id = jar.get(demoProfileCookie)?.value;
    const role = jar.get(roleCookie)?.value;
    if (!scope || !uuidPattern.test(scope)) return null;
    if (id && uuidPattern.test(id)) {
      const [profile] = await query<Profile>(
        'select * from sponsor_ledger.profiles where demo_scope = $1 and id = $2', [scope, id],
      );
      return profile ?? null;
    }
    if (role !== 'organizer' && role !== 'sponsor') return null;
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
  const method: RegistrationMethod = user.user_metadata.registration_method === 'stripe' ? 'stripe' : 'email';
  const rawName = typeof user.user_metadata.name === 'string' ? user.user_metadata.name : '';
  const name = rawName.trim().slice(0, 80) || user.email.split('@')[0].slice(0, 80);
  const [profile] = await query<Profile>(`insert into sponsor_ledger.profiles (id, name, email, role, registration_method)
    values ($1, $2, $3, $4, $5) on conflict (id) do update set email = excluded.email returning *`,
    [user.id, name, user.email, role, method]);
  return profile;
}

export async function requireAccount() {
  const profile = await currentProfile();
  if (!profile) redirect('/sign-in');
  return profile;
}

export async function requireProfile() {
  const profile = await requireAccount();
  if (!profile.organization_type) redirect('/onboarding');
  return profile;
}

export async function beginDemoSignup(name: string, email: string, method: RegistrationMethod) {
  if (!demoMode) throw new Error('Demo is disabled');
  const existing = await currentProfile();
  if (existing) return existing;
  const [profile] = await query<Profile>(`insert into sponsor_ledger.profiles
    (id, name, email, role, demo_scope, registration_method)
    values ($1, $2, $3, 'sponsor', $4, $5) returning *`, [randomUUID(), name, email, randomUUID(), method]);
  await setDemoProfile(profile);
  return profile;
}

async function setDemoProfile(profile: Profile) {
  const jar = await cookies();
  if (!profile.demo_scope) throw new Error('Missing demo scope');
  jar.set(demoCookie, profile.demo_scope, cookieOptions);
  jar.set(demoProfileCookie, profile.id, cookieOptions);
  jar.delete(roleCookie);
}

export async function clearDemoSession() {
  const jar = await cookies();
  jar.delete(demoCookie);
  jar.delete(demoProfileCookie);
  jar.delete(roleCookie);
}

export async function useDemoRole(profile: Profile, role: Role) {
  if (!demoMode || !profile.demo_scope) throw new Error('Demo is disabled');
  const [next] = await query<Profile>(
    'select * from sponsor_ledger.profiles where demo_scope = $1 and role = $2 and organization_type is not null',
    [profile.demo_scope, role],
  );
  if (next) await setDemoProfile(next);
}

export async function needsExistingRole(profile: Profile, run: Query = query) {
  const [row] = await run<{ locked: boolean }>(`select
    exists (select 1 from sponsor_ledger.campaigns where organizer_id = $1)
    or exists (select 1 from sponsor_ledger.deals where sponsor_id = $1)
    or exists (select 1 from sponsor_ledger.profiles where demo_scope = $2 and id <> $1) as locked`,
    [profile.id, profile.demo_scope]);
  return row.locked;
}

export async function completeRegistration(
  profile: Profile, name: string, type: OrganizationType, requestedRole: Role,
) {
  return transaction(async run => {
    const [current] = await run<Profile>('select * from sponsor_ledger.profiles where id = $1 for update', [profile.id]);
    if (current.organization_type) return current;
    const locked = await needsExistingRole(current, run);
    const role = locked ? current.role : requestedRole;
    const [completed] = await run<Profile>(`update sponsor_ledger.profiles
      set organization_name = $2, organization_type = $3, role = $4 where id = $1 returning *`,
      [current.id, name, type, role]);
    if (current.demo_scope) {
      const otherRole = role === 'sponsor' ? 'organizer' : 'sponsor';
      const organizer = otherRole === 'organizer';
      const [other] = await run<{ id: string }>(`insert into sponsor_ledger.profiles
        (id, name, email, role, demo_scope, organization_type, organization_name)
        values ($1, $2, $3, $4, $5, $6, $7)
        on conflict (demo_scope, role) where demo_scope is not null do update
          set organization_type = coalesce(profiles.organization_type, excluded.organization_type),
              organization_name = coalesce(profiles.organization_name, excluded.organization_name)
        returning id`, [randomUUID(), organizer ? 'Aanya Rao' : 'Kabir Mehta',
        organizer ? 'organizer@example.test' : 'sponsor@example.test', otherRole, current.demo_scope,
        organizer ? 'community' : 'company', organizer ? 'Campus Builders Collective' : 'Harbor Labs']);
      if (!locked) {
        await run(`insert into sponsor_ledger.campaigns
          (organizer_id, title, category, location, description, target_paise)
          values ($1, 'Campus Build Weekend', 'Technology', 'Chennai',
            'A student hackathon bringing together 200 builders for 24 hours of product development. Sponsors can support the event and collaborate on workshops, signage, and the final showcase.', 15000000),
          ($1, 'The Green Pitch', 'Sustainability', 'Bengaluru',
            'An inter-college pitch event for climate and circular economy ideas. Partners can help fund the student showcase and meet the teams building local solutions.', 8000000),
          ($1, 'Indie Creators Meetup', 'Arts & Media', 'Mumbai',
            'A one-day gathering for independent designers, filmmakers, and storytellers, with portfolio reviews and practical workshops for emerging talent.', 12000000)`,
          [organizer ? other.id : current.id]);
      }
    }
    return completed;
  });
}
