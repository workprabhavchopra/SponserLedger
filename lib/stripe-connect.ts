import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { demoMode } from './config';
import { query } from './db';
import { LedgerError } from './ledger';
import type { Profile } from './models';
import { stripe } from './stripe';

const accountPattern = /^acct_[A-Za-z0-9]+$/;
const statePattern = /^[a-f0-9]{64}$/;

export function connectReady() {
  return Boolean(process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_') &&
    process.env.STRIPE_CONNECT_CLIENT_ID?.startsWith('ca_') && process.env.NEXT_PUBLIC_APP_URL);
}

function digest(state: string) {
  return createHash('sha256').update(state).digest('hex');
}

export async function beginStripeConnection(profile: Profile) {
  if (demoMode) {
    await query('update sponsor_ledger.profiles set demo_stripe_connected = true where id = $1 and demo_scope is not null',
      [profile.id]);
    return null;
  }
  if (!connectReady()) throw new LedgerError('Stripe Connect sandbox is awaiting configuration.');
  if (profile.stripe_account_id) throw new LedgerError('Your Stripe sandbox account is already connected.');
  const state = randomBytes(32).toString('hex');
  await query(`insert into sponsor_ledger.stripe_connection_requests (profile_id, state_digest, expires_at)
    values ($1, $2, now() + interval '15 minutes')
    on conflict (profile_id) do update set state_digest = excluded.state_digest, expires_at = excluded.expires_at`,
    [profile.id, digest(state)]);

  const authorize = new URL('https://connect.stripe.com/oauth/authorize');
  authorize.search = new URLSearchParams({
    response_type: 'code',
    client_id: process.env.STRIPE_CONNECT_CLIENT_ID!,
    scope: 'read_write',
    redirect_uri: new URL('/account/stripe/callback', process.env.NEXT_PUBLIC_APP_URL).href,
    state,
    'stripe_user[email]': profile.email,
  }).toString();
  return authorize.href;
}

export async function verifyStripeConnection(profile: Profile, state: string, code: string | null) {
  if (demoMode || !connectReady() || !statePattern.test(state)) {
    throw new LedgerError('This Stripe connection request is invalid. Start again from your account.');
  }
  // Consume the account-bound state before calling Stripe. Authorization codes must be exchanged at most once.
  const [request] = await query<{ profile_id: string }>(`delete from sponsor_ledger.stripe_connection_requests
    where profile_id = $1 and state_digest = $2 and expires_at > now() returning profile_id`,
    [profile.id, digest(state)]);
  if (!request) throw new LedgerError('This Stripe connection request expired. Start again from your account.');
  if (!code || code.length > 1024) throw new LedgerError('Stripe connection was cancelled or declined.');

  const data = await stripe().oauth.token({ grant_type: 'authorization_code', code }, { maxNetworkRetries: 0 });
  const accountId = data.stripe_user_id;
  if (data.livemode !== false || !accountId || !accountPattern.test(accountId)) {
    throw new LedgerError('Connect an eligible Stripe sandbox account.');
  }
  try {
    await query(`update sponsor_ledger.profiles set stripe_account_id = $2
      where id = $1 and demo_scope is null and stripe_account_id is null`, [profile.id, accountId]);
  } catch (error) {
    if (typeof error === 'object' && error && 'code' in error && error.code === '23505')
      throw new LedgerError('That Stripe account is linked to another Sponsor Ledger profile.');
    throw error;
  }
}
