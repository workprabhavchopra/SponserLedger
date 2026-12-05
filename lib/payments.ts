import 'server-only';
import type Stripe from 'stripe';
import { demoMode } from './config';
import { transaction } from './db';
import { LedgerError, recordPayment, withMilestone } from './ledger';
import type { Milestone, Profile } from './models';
import { stripe } from './stripe';

export function stripeReady() {
  return Boolean(process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_') &&
    process.env.STRIPE_WEBHOOK_SECRET?.startsWith('whsec_') && process.env.NEXT_PUBLIC_APP_URL);
}

export function startCheckout(profile: Profile, dealId: string, milestoneId: string) {
  return withMilestone(profile, dealId, milestoneId, async (run, deal, milestone) => {
    if (deal.sponsor_id !== profile.id || milestone.status !== 'approved')
      throw new LedgerError('Only the sponsor can pay for an approved milestone.');
    if (demoMode) {
      await recordPayment(run, milestone, 'Demo payment');
      return null;
    }
    if (!stripeReady()) throw new LedgerError('Stripe test checkout is not configured.');
    const client = stripe();
    let attempt = milestone.checkout_attempt;
    if (milestone.checkout_session) {
      const previous = await client.checkout.sessions.retrieve(milestone.checkout_session);
      if (previous.status === 'open' && previous.url) return previous.url;
      if (previous.status !== 'expired') throw new LedgerError('Payment is awaiting confirmation. Refresh this deal shortly.');
      attempt += 1;
    }
    const dealUrl = new URL('/deals/' + deal.id, process.env.NEXT_PUBLIC_APP_URL).toString();
    const session = await client.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [{
        quantity: 1,
        price_data: {
          currency: 'inr',
          unit_amount: milestone.amount_paise,
          product_data: { name: milestone.title },
        },
      }],
      metadata: { sponsor_ledger: 'milestone', deal_id: deal.id, milestone_id: milestone.id },
      success_url: dealUrl + '?checkout=returned',
      cancel_url: dealUrl + '?checkout=cancelled',
    }, { idempotencyKey: `sponsor-ledger:${milestone.id}:${attempt}` });
    if (!session.url) throw new Error('Stripe did not return a checkout URL');
    await run('update sponsor_ledger.milestones set checkout_session = $2, checkout_attempt = $3 where id = $1',
      [milestone.id, session.id, attempt]);
    return session.url;
  });
}

export async function settleCheckout(session: Stripe.Checkout.Session) {
  if (session.livemode || session.mode !== 'payment' || session.payment_status !== 'paid' ||
      session.currency !== 'inr' || session.metadata?.sponsor_ledger !== 'milestone') return;

  await transaction(async run => {
    // Acquire the same deal lock as the Checkout action before reading the recorded session.
    const [deal] = await run<{ id: string; status: string }>(`select id, status from sponsor_ledger.deals
      where id::text = $1 for update`, [session.metadata?.deal_id ?? '']);
    if (deal?.status !== 'active') return;
    const [milestone] = await run<Milestone>(`select * from sponsor_ledger.milestones
      where checkout_session = $1 and deal_id = $2`, [session.id, deal.id]);
    if (!milestone || milestone.id !== session.metadata?.milestone_id || milestone.status !== 'approved' ||
        milestone.amount_paise !== session.amount_total) return;
    await recordPayment(run, milestone, 'Stripe test payment');
  });
}
