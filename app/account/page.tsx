import Link from 'next/link';
import { requireProfile } from '../../lib/auth';
import { demoMode } from '../../lib/config';
import { organizationTypes, workspaceRoles } from '../../lib/registration';
import { connectReady } from '../../lib/stripe-connect';
import { linkStripe, signOut } from '../actions';
import { Feedback, Frame } from '../ui';

export default async function Account({ searchParams }: {
  searchParams: Promise<{ setup?: string; error?: string; notice?: string }>;
}) {
  const profile = await requireProfile();
  const { setup, error, notice } = await searchParams;
  const initial = setup === 'stripe';
  const connected = demoMode ? profile.demo_stripe_connected : Boolean(profile.stripe_account_id);
  const canLink = demoMode || connectReady();
  return <Frame profile={initial ? undefined : profile} simple={initial} active="account">
    <section className="setup">
      <div className="page-heading"><div>
        <span className="eyebrow">{initial ? 'Payment setup' : 'Account'}</span>
        <h1>{initial ? 'Connect your Stripe sandbox' : 'Your account'}</h1>
        <p className="intro">{initial
          ? 'Link an existing Stripe sandbox account now, or continue and connect it later.'
          : 'Review your organization profile and sandbox payment setup.'}</p>
      </div></div>
      <Feedback error={error} notice={notice} />
      <div className="account-grid">
        {(!initial || connected) && <section className="card stack">
          <h2>Organization profile</h2>
          <dl className="account-details">
            <div><dt>Organization</dt><dd>{profile.organization_name}</dd></div>
            <div><dt>Organization type</dt><dd>{organizationTypes.find(type => type.value === profile.organization_type)?.label}</dd></div>
            <div><dt>Workspace role</dt><dd>{workspaceRoles.find(role => role.value === profile.role)?.label}</dd></div>
            <div><dt>Account email</dt><dd>{profile.email}</dd></div>
          </dl>
        </section>}
        <section className="card stack">
          <h2>Stripe Connect</h2>
          <p className="muted">{connected
            ? demoMode ? 'Sample Stripe sandbox account connected in this preview.' : 'Your Stripe sandbox account is connected.'
            : 'Connect a Stripe sandbox account. Sponsorship checkout uses test payments.'}</p>
          {!connected && canLink && <form action={linkStripe}><button className="button">{demoMode ? 'Connect sample Stripe account' : 'Connect Stripe sandbox account'}</button></form>}
          {!canLink && !connected && <p className="preview-note">Stripe Connect is awaiting sandbox configuration.</p>}
          {initial && <Link className="button secondary" href="/workspace">{connected ? 'Open workspace' : 'Skip for now'}</Link>}
        </section>
      </div>
      {!initial && <div className="account-footer"><Link className="back-link" href="/workspace">Back to workspace</Link>
        <form action={signOut}><button className="button small secondary">{demoMode ? 'Start a new demo' : 'Sign out'}</button></form></div>}
    </section>
  </Frame>;
}
