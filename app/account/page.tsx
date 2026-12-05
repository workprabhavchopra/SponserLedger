import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireProfile } from '../../lib/auth';
import { organizationTypes, workspaceRoles } from '../../lib/registration';
import { saveAccountSettings } from '../actions';
import { Feedback, Frame } from '../ui';

export default async function Account({ searchParams }: {
  searchParams: Promise<{ setup?: string; error?: string; notice?: string }>;
}) {
  const profile = await requireProfile();
  const { setup, error, notice } = await searchParams;
  if (setup === 'stripe') redirect('/payments/stripe?setup=1');

  return <Frame profile={profile} active="account">
    <section className="setup">
      <div className="page-heading"><div>
        <h1>Account settings</h1>
        <p className="intro">Manage your profile and how your organization appears on The Event Folks.</p>
      </div></div>
      <Feedback error={error} notice={notice} />
      <form className="card stack settings-form" action={saveAccountSettings}>
        <fieldset className="stack">
          <legend>Personal profile</legend>
          <label>Full name<input required name="name" maxLength={80} defaultValue={profile.name} autoComplete="name" /></label>
          <label>Sign-in email<input type="email" value={profile.email} readOnly /></label>
        </fieldset>
        <fieldset className="stack">
          <legend>Organization</legend>
          <label>Organization name<input required name="organizationName" maxLength={100}
            defaultValue={profile.organization_name ?? ''} autoComplete="organization" /></label>
          <label>Organization type<select name="organizationType" required defaultValue={profile.organization_type ?? ''}>
            {organizationTypes.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}
          </select></label>
          <dl className="account-details"><div><dt>Workspace role</dt>
            <dd>{workspaceRoles.find(role => role.value === profile.role)?.label}</dd></div></dl>
        </fieldset>
        <button className="button">Save changes</button>
      </form>
      <section className="card integration-shortcut">
        <div><h2>Payment settings</h2><p className="muted">Review your Stripe sandbox connection and checkout configuration.</p></div>
        <Link className="button secondary" href="/payments/stripe">Stripe settings</Link>
      </section>
    </section>
  </Frame>;
}
