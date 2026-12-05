import Link from 'next/link';
import { authenticate, demoSignIn } from '../actions';
import { Feedback, Frame } from '../ui';
import { demoMode, supabaseKey, supabaseUrl } from '../../lib/config';

export default async function SignIn({ searchParams }: {
  searchParams: Promise<{ mode?: string; error?: string; notice?: string }>;
}) {
  const { mode, error, notice } = await searchParams;
  const signup = mode === 'signup';
  return <Frame>
    <section className="narrow">
      <span className="eyebrow">{demoMode ? 'Interactive demo' : 'Your account'}</span>
      <h1>{demoMode ? 'Choose a role' : signup ? 'Create an account' : 'Sign in'}</h1>
      <Feedback error={error} notice={notice} />
      {demoMode ? <>
        <p className="intro">Explore both sides in one private demo workspace. Switch roles anytime from the navigation.</p>
        <form className="role-picker" action={demoSignIn}>
          <button className="card role-card" name="role" value="sponsor"><strong>Sponsor <span aria-hidden="true">↗</span></strong><span>Discover campaigns, propose deals, and review deliverables.</span></button>
          <button className="card role-card" name="role" value="organizer"><strong>Organizer <span aria-hidden="true">↗</span></strong><span>Publish campaigns, accept proposals, and submit evidence.</span></button>
        </form>
      </> : supabaseUrl && supabaseKey ? <>
        <form action={authenticate} className="card stack">
          <input type="hidden" name="intent" value={signup ? 'signup' : 'login'} />
          {signup && <label>Full name<input name="name" autoComplete="name" required maxLength={80} /></label>}
          <label>Email<input type="email" name="email" autoComplete="email" required maxLength={254} /></label>
          <label>Password<input type="password" name="password" autoComplete={signup ? 'new-password' : 'current-password'} required minLength={8} maxLength={128} /></label>
          {signup && <label>Account type<select name="role"><option value="sponsor">Sponsor</option><option value="organizer">Organizer</option></select></label>}
          <button className="button">{signup ? 'Create account' : 'Sign in'}</button>
        </form>
        <p className="account-link"><Link href={signup ? '/sign-in' : '/sign-in?mode=signup'}>{signup ? 'Already registered? Sign in' : 'New to Sponsor Ledger? Create an account'}</Link></p>
      </> : <Feedback error="Account sign-in is awaiting Supabase configuration." />}
    </section>
  </Frame>;
}
