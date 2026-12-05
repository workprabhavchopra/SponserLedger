import { NextResponse } from 'next/server';
import { currentProfile } from '../../../../lib/auth';
import { LedgerError } from '../../../../lib/ledger';
import { verifyStripeConnection } from '../../../../lib/stripe-connect';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const profile = await currentProfile();
  if (!profile) return NextResponse.redirect(new URL('/sign-in', url));
  if (!profile.organization_type) return NextResponse.redirect(new URL('/onboarding', url));

  const destination = new URL('/payments/stripe', process.env.NEXT_PUBLIC_APP_URL ?? url.origin);
  try {
    await verifyStripeConnection(profile, url.searchParams.get('state') ?? '', url.searchParams.get('code'));
    destination.searchParams.set('notice', 'Stripe sandbox account connected.');
  } catch (error) {
    destination.searchParams.set('error', error instanceof LedgerError ? error.message :
      'Stripe could not connect this account. Check the account’s sandbox settings and try again.');
  }
  return NextResponse.redirect(destination);
}
