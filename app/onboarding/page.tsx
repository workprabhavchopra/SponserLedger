import { redirect } from 'next/navigation';
import { needsExistingRole, requireAccount } from '../../lib/auth';
import { organizationTypes, workspaceRoles } from '../../lib/registration';
import { signOut, submitOnboarding } from '../actions';
import { Feedback, Frame } from '../ui';

export default async function Onboarding({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const profile = await requireAccount();
  if (profile.organization_type) redirect('/workspace');
  const [locked, { error }] = await Promise.all([needsExistingRole(profile), searchParams]);
  return <Frame simple>
    <section className="setup">
      <div className="page-heading">
        <div><span className="eyebrow">Workspace setup</span><h1>Tell us about your organization</h1>
          <p className="intro">Choose what you represent and what you want to do on The Event Folks.</p></div>
        <form action={signOut}><button className="button small secondary">Log out</button></form>
      </div>
      <Feedback error={error} />
      <form action={submitOnboarding} className="card stack setup-form">
        <label>Organization name<input name="organizationName" placeholder="Your community, startup, or company name" required maxLength={100} /></label>
        <fieldset>
          <legend>What type of organization are you?</legend>
          <div className="choice-grid">{organizationTypes.map(type => <label key={type.value} className="choice">
            <input type="radio" name="organizationType" value={type.value} required />
            <span><strong>{type.label}</strong><small>{type.description}</small></span>
          </label>)}</div>
        </fieldset>
        <fieldset>
          <legend>How will you use The Event Folks?</legend>
          {locked ? <>
            <input type="hidden" name="role" value={profile.role} />
            <p className="preview-note">Your existing workspace has the {profile.role} role.</p>
          </> : <div className="choice-grid roles">{workspaceRoles.map(role => <label key={role.value} className="choice">
            <input type="radio" name="role" value={role.value} required />
            <span><strong>{role.label}</strong><small>{role.description}</small></span>
          </label>)}</div>}
        </fieldset>
        <button className="button">{profile.registration_method === 'stripe' ? 'Continue to Stripe setup' : 'Open my workspace'}</button>
      </form>
    </section>
  </Frame>;
}
