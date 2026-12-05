import Link from 'next/link';
import { demoMode } from '../lib/config';
import { Badge, Frame } from './ui';

export default function Home() {
  return <Frame>
    <section className="hero">
      <div>
        <span className="eyebrow">Sponsorship marketplace</span>
        <h1>Sponsor work<br />you can verify.</h1>
        <p>Find sponsorship partners, agree on deliverables, and pay when the work is approved. Every milestone has a record both sides can see.</p>
        <div className="actions">
          <Link className="button" href="/marketplace">Explore campaigns <span aria-hidden="true">↗</span></Link>
          <Link className="button secondary" href="/sign-in">{demoMode ? 'Try both roles' : 'Create an account'}</Link>
        </div>
      </div>
      <aside className="hero-card" aria-label="Sample sponsorship">
        <div className="sample-header"><span className="eyebrow">Sample sponsorship</span><Badge status="active" /></div>
        <h2>Campus Build Weekend</h2>
        <p>Chennai · Technology</p>
        <div className="sample-progress"><span>Paid to date</span><strong>₹15,000 <small>/ ₹50,000</small></strong></div>
        <div className="progress" aria-label="30% paid"><span style={{ width: '30%' }} /></div>
        <div className="sample-row"><span>Event promotion</span><Badge status="paid" /></div>
        <div className="sample-row"><span>On-site visibility</span><Badge status="submitted" /></div>
        <div className="sample-row"><span>Post-event report</span><Badge status="pending" /></div>
      </aside>
    </section>
    <section className="steps" aria-label="How sponsorships work">
      <article><span className="eyebrow">Discover</span><h2>Find the right event</h2><p>Browse campaigns by topic or city. Organizers can publish directly to the marketplace.</p></article>
      <article><span className="eyebrow">Agree</span><h2>Set three milestones</h2><p>Sponsors propose deliverables and a budget. Organizers review and accept the proposal.</p></article>
      <article><span className="eyebrow">Review & pay</span><h2>Approve the evidence</h2><p>Organizers submit proof of delivery. Sponsors review it and pay each approved milestone.</p></article>
    </section>
  </Frame>;
}
