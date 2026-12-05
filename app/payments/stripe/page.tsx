import Link from 'next/link';
import { requireProfile } from '../../../lib/auth';
import { demoMode } from '../../../lib/config';
import { stripeReady } from '../../../lib/payments';
import { connectReady } from '../../../lib/stripe-connect';
import { linkStripe } from '../../actions';
import { Feedback, Frame } from '../../ui';

export default async function StripeSettings({ searchParams }: {
  searchParams: Promise<{ setup?: string; notice?: string; error?: string }>;
}) {
  const profile = await requireProfile();
  const { setup, notice, error } = await searchParams;
  const initial = setup === '1';
  const connected = demoMode ? profile.demo_stripe_connected : Boolean(profile.stripe_account_id);
  const canLink = demoMode || connectReady();
  return <Frame profile={profile} simple={initial} active="stripe">
    <section className="setup">
      <div className="page-heading"><div>
        <h1>{initial ? 'Connect your Stripe sandbox' : 'Stripe settings'}</h1>
        <p className="intro">{initial ? 'Link a sandbox account now or finish setup from your workspace.' :
          'Check your account connection and whether test checkout is configured.'}</p>
      </div></div>
      <Feedback error={error} notice={notice} />
      <div className="account-grid">
        <section className="card stack">
          <div className="section-heading"><h2>Stripe Connect</h2>
            <span className={connected ? 'badge badge-complete' : 'badge'}>{connected ? 'Connected' : 'Not connected'}</span></div>
          <p>{connected
            ? demoMode ? 'A sample connection is active in this demo.' : 'A Stripe sandbox account is linked to your organization profile.'
            : 'Link an existing Stripe sandbox account to your profile.'}</p>
          {!connected && canLink && <form action={linkStripe}>
            <button className="button">{demoMode ? 'Connect sample Stripe account' : 'Connect Stripe sandbox account'}</button>
          </form>}
          {!connected && !canLink && <p className="preview-note">Stripe Connect configuration is required before linking.</p>}
          {initial && <Link className="button secondary" href="/workspace">Continue to workspace</Link>}
        </section>
        <section className="card stack">
          <h2>Checkout configuration</h2>
          <dl className="account-details stripe-checks">
            <div><dt>Environment</dt><dd>{demoMode ? 'Simulated demo' : 'Stripe test mode'}</dd></div>
            <div><dt>Checkout and webhook</dt><dd>{demoMode ? 'Simulated in this preview' : stripeReady() ? 'Configuration present' : 'Setup required'}</dd></div>
          </dl>
          <Link className="text-link" href="/payments/transactions">View transactions</Link>
        </section>
      </div>
    </section>
  </Frame>;
}
