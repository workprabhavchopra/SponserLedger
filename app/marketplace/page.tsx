import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sendProposal } from '../actions';
import { CampaignListing } from '../campaign-listing';
import { AmountInput, Feedback, Frame } from '../ui';
import { requireProfile, uuidPattern } from '../../lib/auth';
import { marketplace } from '../../lib/ledger';

export default async function Marketplace({ searchParams }: {
  searchParams: Promise<{ q?: string; error?: string; campaign?: string }>;
}) {
  const { q, error, campaign } = await searchParams;
  const profile = await requireProfile();
  if (campaign !== undefined && (typeof campaign !== 'string' || !uuidPattern.test(campaign))) notFound();
  const selected = campaign ?? null;
  const term = !selected && typeof q === 'string' ? q.trim().slice(0, 120) : '';
  const campaigns = await marketplace(profile, term, selected);
  if (selected && !campaigns.length) notFound();

  return <Frame profile={profile} active="marketplace">
    {selected && <Link className="back-link" href="/marketplace">Back to marketplace</Link>}
    <section className="page-heading">
      <div><h1>{selected ? 'Campaign listing' : 'Discover campaigns'}</h1>
        {!selected && <p className="intro">Find events to sponsor and propose deliverables in a single deal.</p>}</div>
      {!selected && profile.role === 'organizer' && <Link className="button" href="/campaigns/new">Publish a campaign</Link>}
    </section>
    <Feedback error={error} />
    {!selected && <form className="search" action="/marketplace">
      <label className="sr-only" htmlFor="campaign-search">Search campaigns</label>
      <input id="campaign-search" name="q" defaultValue={term} maxLength={120} placeholder="Search by event, category, or city" />
      <button className="button secondary">Search</button>
      {term && <Link href="/marketplace">Clear</Link>}
    </form>}
    {campaigns.length ? <div className={selected ? 'listing-detail' : 'campaign-grid'}>{campaigns.map(item =>
      <article className="card campaign" key={item.id}>
        <CampaignListing title={item.title} category={item.category} location={item.location}
          organizer={item.organizer} description={item.description} targetPaise={item.target_paise} />
        {profile.role === 'sponsor' && <details className="proposal">
          <summary className="button secondary">Propose sponsorship</summary>
          <form action={sendProposal} className="stack">
            <input type="hidden" name="campaignId" value={item.id} />
            <AmountInput label="Total sponsorship (₹)" />
            <label>First milestone · 30%<input name="milestone1" required maxLength={100} defaultValue="Pre-event promotion" /></label>
            <label>Second milestone · 50%<input name="milestone2" required maxLength={100} defaultValue="On-site sponsor visibility" /></label>
            <label>Final milestone · 20%<input name="milestone3" required maxLength={100} defaultValue="Post-event impact report" /></label>
            <button className="button">Send proposal</button>
          </form>
        </details>}
      </article>)}</div> : <div className="card empty">
      <h2>{term ? 'No matching campaigns' : 'No campaigns yet'}</h2>
      <p>{term ? 'Try a different event, category, or city.' : 'Published campaigns will appear here.'}</p>
    </div>}
  </Frame>;
}
