import Link from 'next/link';
import { redirect } from 'next/navigation';
import { authenticate } from '../actions';
import { Feedback, Frame } from '../ui';
import { currentProfile } from '../../lib/auth';
import { demoMode, supabaseKey, supabaseUrl } from '../../lib/config';

export default async function SignIn({ searchParams }: {
  searchParams: Promise<{ mode?: string; method?: string; error?: string; notice?: string }>;
}) {
  const { mode, method, error, notice } = await searchParams;
  const signup = mode === 'signup';
  const withStripe = method === 'stripe';
  const methodSelected = withStripe || method === 'email';
  const account = await currentProfile();
  if (account) redirect(account.organization_type ? '/workspace' : '/onboarding');
  const available = demoMode || Boolean(supabaseUrl && supabaseKey);

  return <Frame simple>
    <div className="entry-layout">
      <aside className="entry-panel">
        <span className="eyebrow">The Event Folks</span>
        <h2>Make every sponsorship accountable.</h2>
        <p>Bring organizers and sponsors into one shared record for proposals, deliverables, and payments.</p>
        <ol className="entry-steps" aria-label="Signup steps">
          <li aria-current="step">Create your account</li>
          <li>Set up your organization</li>
          <li>Open your workspace</li>
        </ol>
      </aside>
      <section className="entry-form">
        <span className="eyebrow">{signup ? 'Create account' : 'Welcome back'}</span>
        <h1>{signup ? methodSelected ? withStripe ? 'Connect an existing Stripe account' : 'Sign up with email' : 'Create your account' : 'Sign in'}</h1>
        <p className="intro">{signup
          ? withStripe ? 'Start with the email you want to use for The Event Folks. After setting up your workspace, you can authorize your Stripe sandbox account.'
            : 'Get set up to sponsor campaigns or run your own.'
          : demoMode ? 'Start a sample account to explore the preview.' : 'Open your workspace on The Event Folks.'}</p>
        <Feedback error={error} notice={notice} />
        {demoMode && <p className="preview-note">Demo preview. Use a sample email address. Email verification and Stripe linking are simulated here.</p>}
        {available && signup && !methodSelected && <div className="entry-options">
          <Link className="button" href="/sign-in?mode=signup&method=email">Continue with email</Link>
          <Link className="button secondary" href="/sign-in?mode=signup&method=stripe">Continue with Stripe</Link>
        </div>}
        {available && ((!signup && !demoMode) || (signup && methodSelected)) && <form action={authenticate} className="stack entry-fields">
          <input type="hidden" name="intent" value={signup ? 'signup' : 'login'} />
          <input type="hidden" name="method" value={withStripe ? 'stripe' : 'email'} />
          {signup && <label>Full name<input name="name" autoComplete="name" placeholder={demoMode ? 'Alex Sharma' : undefined} required maxLength={80} /></label>}
          <label>Email address<input type="email" name="email" autoComplete="email" placeholder={demoMode ? 'alex@example.com' : undefined} required maxLength={254} /></label>
          {!demoMode && <label>Password<input type="password" name="password" autoComplete={signup ? 'new-password' : 'current-password'} required minLength={8} maxLength={128} />
            {signup && <small>Use at least 8 characters.</small>}</label>}
          <button className="button">{signup ? 'Create account' : 'Sign in'}</button>
          {signup && <Link className="back-link" href="/sign-in?mode=signup">Choose another signup option</Link>}
        </form>}
        {!available && <Feedback error="Account sign-in is awaiting Supabase configuration." />}
        <p className="account-link">{signup ? 'Already have an account? ' : 'New to The Event Folks? '}
          <Link href={signup ? '/sign-in' : '/sign-in?mode=signup'}>{signup ? 'Sign in' : 'Create an account'}</Link></p>
      </section>
    </div>
  </Frame>;
}
