import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireProfile, uuidPattern } from '../../lib/auth';
import { organizerCampaigns } from '../../lib/ledger';
import { formatInr } from '../../lib/milestones';
import { Frame } from '../ui';

export default async function Campaigns({ searchParams }: { searchParams: Promise<{ published?: string }> }) {
  const profile = await requireProfile();
  if (profile.role !== 'organizer') redirect('/workspace');
  const [campaigns, { published }] = await Promise.all([organizerCampaigns(profile), searchParams]);
  const latest = typeof published === 'string' && uuidPattern.test(published)
    ? campaigns.find(campaign => campaign.id === published) : undefined;
  return <Frame profile={profile} active="campaigns">
    <section className="page-heading">
      <div><h1>My campaigns</h1>
        <p className="intro">See your published listings and how they appear in the marketplace.</p></div>
      <Link className="button" href="/campaigns/new">Publish a campaign</Link>
    </section>
    {latest && <div className="feedback publish-feedback" role="status">
      <span><strong>Campaign published.</strong> {latest.title} is now on the marketplace.</span>
      <Link className="text-link" href={`/marketplace?campaign=${latest.id}`}>View listing</Link>
    </div>}
    {campaigns.length ? <div className="card deal-list">{campaigns.map(campaign =>
      <Link key={campaign.id} className="deal-row" href={`/marketplace?campaign=${campaign.id}`}>
        <div><strong>{campaign.title}</strong><span className="muted">{campaign.category} · {campaign.location}</span></div>
        <span className="badge badge-complete">Published</span>
        <strong>{formatInr(campaign.target_paise)}</strong><span aria-hidden="true">›</span>
      </Link>)}</div> : <div className="card empty">
        <h2>No campaigns yet</h2><p>Publish your first campaign to start receiving sponsorship proposals.</p>
      </div>}
  </Frame>;
}
