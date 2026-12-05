import Link from 'next/link';
import { redirect } from 'next/navigation';
import { authenticate } from '../actions';
import { Feedback, Frame } from '../ui';
import { currentProfile } from '../../lib/auth';
import { demoMode, supabaseKey, supabaseUrl } from '../../lib/config';

export default async function SignIn({ searchParams }: {
  searchParams: Promise<{ mode?: string; error?: string; notice?: string }>;
}) {
  const { mode, error, notice } = await searchParams;
  const signup = mode === 'signup';
  const account = await currentProfile();
  if (account) redirect(account.organization_type ? '/workspace' : '/onboarding');
  const available = demoMode ? signup : Boolean(supabaseUrl && supabaseKey);

  return <Frame simple>
    <div className="entry-layout">
      <aside className="entry-panel">
        <span className="eyebrow">The Event Folks</span>
        <h2>Make every sponsorship accountable.</h2>
        <p>Bring organizers and sponsors into one shared record for proposals, deliverables, and payments.</p>
      </aside>
      <section className="entry-form">
        <h1>{signup ? 'Create an account' : 'Sign in'}</h1>
        <p className="intro">{available ? 'Use your email to open your workspace.' : 'Explore sample campaigns and payments in the judge demo.'}</p>
        <Feedback error={error} notice={notice} />
        {available && <form action={authenticate} className="stack entry-fields">
          <input type="hidden" name="intent" value={signup ? 'signup' : 'login'} />
          {signup && <label>Full name<input name="name" autoComplete="name" required maxLength={80} /></label>}
          <label>Email address<input type="email" name="email" autoComplete="email" required maxLength={254} /></label>
          {!demoMode && <label>Password<input type="password" name="password" autoComplete={signup ? 'new-password' : 'current-password'} required minLength={8} maxLength={128} />
            {signup && <small>Use at least 8 characters.</small>}</label>}
          <button className="button">{signup ? 'Create account' : 'Sign in'}</button>
        </form>}
        {available && !demoMode && <p className="account-link">{signup ? 'Already have an account? ' : 'New to The Event Folks? '}
          <Link href={signup ? '/sign-in' : '/sign-in?mode=signup'}>{signup ? 'Sign in' : 'Create an account'}</Link></p>}
        <div className="entry-options"><Link className={available ? 'button secondary' : 'button'} href="/demo">Open judge demo</Link></div>
      </section>
    </div>
  </Frame>;
}
