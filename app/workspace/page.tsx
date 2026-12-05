import Link from 'next/link';
import { requireProfile } from '../../lib/auth';
import { organizerCampaigns, workspaceDeals } from '../../lib/ledger';
import { formatInr } from '../../lib/milestones';
import { DealList } from '../deal-list';
import { Feedback, Frame } from '../ui';

export default async function Workspace({ searchParams }: {
  searchParams: Promise<{ error?: string }>;
}) {
  const profile = await requireProfile();
  const organizer = profile.role === 'organizer';
  const [deals, campaigns, { error }] = await Promise.all([
    workspaceDeals(profile), organizer ? organizerCampaigns(profile) : [], searchParams,
  ]);
  const ongoing = deals.filter(deal => deal.status === 'proposed' || deal.status === 'active');
  const committed = deals.filter(deal => deal.status === 'active' || deal.status === 'complete');
  return <Frame active="workspace" profile={profile}>
    <section className="page-heading">
      <div><span className="eyebrow">Workspace overview</span><h1>Welcome, {profile.name.split(' ')[0]}</h1>
        <p className="intro">{organizer ? 'See your campaigns, proposals, and confirmed payments.' :
          'Track your sponsorship proposals, milestones, and payments.'}</p></div>
      <Link className="button" href={organizer ? '/campaigns/new' : '/marketplace'}>{organizer ? 'Publish a campaign' : 'Explore campaigns'}</Link>
    </section>
    <Feedback error={error} />
    <div className={`metrics${organizer ? ' organizer-metrics' : ''}`}>
      {organizer && <Link className="card metric-link" href="/campaigns"><span>Published campaigns</span><strong>{campaigns.length}</strong></Link>}
      <Link className="card metric-link" href="/sponsorships"><span>Open sponsorships</span><strong>{ongoing.length}</strong></Link>
      <div className="card"><span>Accepted commitments</span><strong>{formatInr(committed.reduce((sum, deal) => sum + deal.amount_paise, 0))}</strong></div>
      <Link className="card metric-link" href="/payments/transactions"><span>Confirmed payments</span><strong>{formatInr(deals.reduce((sum, deal) => sum + deal.paid_paise, 0))}</strong></Link>
    </div>
    <section className="workspace-section">
      <div className="section-heading"><h2>Recent sponsorships</h2>{deals.length > 0 && <Link className="text-link" href="/sponsorships">View all</Link>}</div>
      <DealList deals={deals.slice(0, 5)} organizer={organizer} />
    </section>
  </Frame>;
}
