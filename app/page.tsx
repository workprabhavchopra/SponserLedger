import Link from 'next/link';
import { currentProfile } from '../lib/auth';
import { Badge, Frame } from './ui';

export default async function Home() {
  const profile = await currentProfile();
  return <Frame profile={profile?.organization_type ? profile : undefined}>
    <section className="hero">
      <div>
        <span className="eyebrow">Sponsorship marketplace</span>
        <h1>Fund progress.<br /><em>Pay for results.</em></h1>
        <p>Find developer communities, agree on what success looks like, and pay as each milestone is approved.</p>
        <div className="actions">
          <Link className="button" href={profile ? profile.organization_type ? '/workspace' : '/onboarding' : '/sign-in?mode=signup'}>
            {profile ? profile.organization_type ? 'Open workspace' : 'Continue setup' : 'Create an account'}
          </Link>
          <Link className="button secondary" href="/marketplace">Explore Marketplace</Link>
        </div>
      </div>
      <aside className="hero-card" aria-label="Sample sponsorship">
        <div className="sample-header"><span className="eyebrow">Sample sponsorship</span><Badge status="active" /></div>
        <h2>Campus Build Weekend</h2>
        <p>Chennai · Technology</p>
        <div className="sample-progress"><span>Paid to date</span><strong>₹15,000 <small>/ ₹50,000</small></strong></div>
        <div className="progress" aria-label="30% paid"><span style={{ width: '30%' }} /></div>
        <div className="sample-row"><span><strong>30%</strong> Event promotion</span><Badge status="paid" /></div>
        <div className="sample-row"><span><strong>50%</strong> On-site visibility</span><Badge status="submitted" /></div>
        <div className="sample-row"><span><strong>20%</strong> Post-event report</span><Badge status="pending" /></div>
      </aside>
    </section>
    <section className="steps" aria-label="How sponsorships work">
      <article><span className="eyebrow">Discover</span><h2>Find the right event</h2><p>Browse campaigns by topic or city. Organizers can publish directly to the marketplace.</p></article>
      <article><span className="eyebrow">Agree</span><h2>Set three milestones</h2><p>Sponsors propose deliverables and a budget. Organizers review and accept the proposal.</p></article>
      <article><span className="eyebrow">Review & pay</span><h2>Approve the evidence</h2><p>Organizers submit proof of delivery. Sponsors review it and pay each approved milestone.</p></article>
    </section>
  </Frame>;
}
