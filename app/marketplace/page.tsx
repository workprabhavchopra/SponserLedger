import Link from 'next/link';
import { sendProposal } from '../actions';
import { AmountInput, Feedback, Frame } from '../ui';
import { currentProfile } from '../../lib/auth';
import { demoMode } from '../../lib/config';
import { marketplace } from '../../lib/ledger';
import { formatInr } from '../../lib/milestones';

export default async function Marketplace({ searchParams }: {
  searchParams: Promise<{ q?: string; error?: string }>;
}) {
  const { q, error } = await searchParams;
  const term = typeof q === 'string' ? q.trim().slice(0, 120) : '';
  const profile = await currentProfile();
  const available = demoMode ? Boolean(profile) : Boolean(process.env.DATABASE_URL);
  const campaigns = available ? await marketplace(profile, term) : [];
  return <Frame profile={profile} active="marketplace">
    <section className="page-heading">
      <div><span className="eyebrow">Marketplace</span><h1>Discover campaigns</h1><p className="intro">Find events to sponsor and propose deliverables in a single deal.</p></div>
      {profile?.role === 'organizer' && <Link className="button" href="/workspace#publish">Publish a campaign</Link>}
    </section>
    <Feedback error={error} />
    {available ? <>
      <form className="search" action="/marketplace">
        <label className="sr-only" htmlFor="campaign-search">Search campaigns</label>
        <input id="campaign-search" name="q" defaultValue={term} maxLength={120} placeholder="Search by event, category, or city" />
        <button className="button secondary">Search</button>
        {term && <Link href="/marketplace">Clear</Link>}
      </form>
      {campaigns.length ? <div className="campaign-grid">{campaigns.map(campaign => <article className="card campaign" key={campaign.id}>
        <div className="campaign-heading"><span className="category">{campaign.category}</span><span className="muted">{campaign.location}</span></div>
        <h2>{campaign.title}</h2>
        <p className="muted">Organized by {campaign.organizer}</p>
        <p className="campaign-description">{campaign.description}</p>
        <div className="campaign-target"><span>Funding target</span><strong>{formatInr(campaign.target_paise)}</strong></div>
        {profile?.role === 'sponsor' && <details className="proposal">
          <summary className="button secondary">Propose sponsorship</summary>
          <form action={sendProposal} className="stack">
            <input type="hidden" name="campaignId" value={campaign.id} />
            <AmountInput label="Total sponsorship (₹)" />
            <label>First milestone · 30%<input name="milestone1" required maxLength={100} defaultValue="Pre-event promotion" /></label>
            <label>Second milestone · 50%<input name="milestone2" required maxLength={100} defaultValue="On-site sponsor visibility" /></label>
            <label>Final milestone · 20%<input name="milestone3" required maxLength={100} defaultValue="Post-event impact report" /></label>
            <button className="button">Send proposal</button>
          </form>
        </details>}
        {!profile && <Link className="button secondary" href="/sign-in">Sign in to sponsor</Link>}
      </article>)}</div> : <div className="card empty"><h2>{term ? 'No matching campaigns' : 'No campaigns yet'}</h2><p>{term ? 'Try a different event, category, or city.' : 'Published campaigns will appear here.'}</p></div>}
    </> : <div className="card empty"><h2>{demoMode ? 'Open a demo workspace' : 'Marketplace setup is pending'}</h2>
      {demoMode && <Link className="button" href="/sign-in">Enter demo</Link>}
    </div>}
  </Frame>;
}
