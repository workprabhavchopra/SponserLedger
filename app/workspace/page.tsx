import Link from 'next/link';
import { requireProfile } from '../../lib/auth';
import { workspace } from '../../lib/ledger';
import { formatInr } from '../../lib/milestones';
import { publishCampaign } from '../actions';
import { AmountInput, Badge, Feedback, Frame } from '../ui';

export default async function Workspace({ searchParams }: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const profile = await requireProfile();
  const [[deals, campaigns], { error, notice }] = await Promise.all([workspace(profile), searchParams]);
  const organizer = profile.role === 'organizer';
  return <Frame active="workspace" profile={profile}>
    <section className="page-heading">
      <div><span className="eyebrow">{organizer ? 'Organizer' : 'Sponsor'} workspace</span><h1>Welcome, {profile.name.split(' ')[0]}</h1>
        <p className="intro">Manage sponsorships, track milestones, and see confirmed payments.</p></div>
      <Link className="button" href={organizer ? '#publish' : '/marketplace'}>{organizer ? 'Publish a campaign' : 'Explore campaigns'}</Link>
    </section>
    <Feedback error={error} notice={notice} />
    <div className="metrics">
      <div className="card"><span>Open sponsorships</span><strong>{deals.filter(deal => ['proposed', 'active'].includes(deal.status)).length}</strong></div>
      <div className="card"><span>Accepted commitments</span><strong>{formatInr(deals.filter(deal => ['active', 'complete'].includes(deal.status)).reduce((sum, deal) => sum + deal.amount_paise, 0))}</strong></div>
      <div className="card"><span>Confirmed payments</span><strong>{formatInr(deals.reduce((sum, deal) => sum + deal.paid_paise, 0))}</strong></div>
    </div>
    <section className="workspace-section">
      <h2>Sponsorships</h2>
      {deals.length ? <div className="card deal-list">{deals.map(deal => <Link href={`/deals/${deal.id}`} className="deal-row" key={deal.id}>
        <div><strong>{deal.title}</strong><span className="muted">{organizer ? deal.sponsor : deal.organizer}</span></div>
        <Badge status={deal.status} /><strong>{formatInr(deal.amount_paise)}</strong><span aria-hidden="true">↗</span>
      </Link>)}</div> : <div className="card empty"><h3>No sponsorships yet</h3><p>{organizer ? 'Proposals from sponsors will appear here.' : 'Propose a sponsorship from the marketplace to get started.'}</p></div>}
    </section>
    {organizer && <div className="workspace-grid">
      <section className="workspace-section">
        <h2>Your campaigns</h2>
        <div className="card deal-list">{campaigns.length ? campaigns.map(campaign => <div className="deal-row campaign-row" key={campaign.id}>
          <div><strong>{campaign.title}</strong><span className="muted">{campaign.category} · {campaign.location}</span></div>
          <strong>{formatInr(campaign.target_paise)}</strong>
        </div>) : <p className="empty">Your published campaigns will appear here.</p>}</div>
      </section>
      <section className="workspace-section" id="publish">
        <h2>Publish a campaign</h2>
        <form className="card stack" action={publishCampaign}>
          <label>Campaign name<input name="title" required maxLength={100} /></label>
          <div className="field-pair">
            <label>Category<input name="category" required maxLength={50} placeholder="Technology" /></label>
            <label>City or region<input name="location" required maxLength={70} placeholder="Chennai" /></label>
          </div>
          <AmountInput label="Funding target (₹)" />
          <label>What are you organizing?<textarea name="description" required maxLength={1500} rows={4} /></label>
          <button className="button">Publish to marketplace</button>
        </form>
      </section>
    </div>}
  </Frame>;
}
