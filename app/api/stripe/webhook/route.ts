import type Stripe from 'stripe';
import { demoMode } from '../../../../lib/config';
import { settleCheckout, stripeReady } from '../../../../lib/payments';
import { stripe } from '../../../../lib/stripe';

export async function POST(request: Request) {
  if (demoMode || !stripeReady()) return new Response('Webhook unavailable', { status: 404 });
  const signature = request.headers.get('stripe-signature');
  if (!signature) return new Response('Missing signature', { status: 400 });
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(await request.text(), signature, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return new Response('Invalid signature', { status: 400 });
  }
  if (event.livemode) return new Response('Test events only', { status: 400 });
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    await settleCheckout(event.data.object);
  }
  return Response.json({ received: true });
}
