import 'server-only';
import Stripe from 'stripe';

export function stripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key?.startsWith('sk_test_')) throw new Error('Stripe sandbox secret required');
  return new Stripe(key, { timeout: 15_000, maxNetworkRetries: 1 });
}
