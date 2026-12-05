import Link from 'next/link';
import { requireProfile } from '../../lib/auth';
import { workspaceDeals } from '../../lib/ledger';
import { Frame } from '../ui';
import { DealList } from '../deal-list';

export default async function Sponsorships() {
  const profile = await requireProfile();
  const deals = await workspaceDeals(profile);
  const organizer = profile.role === 'organizer';
  return <Frame profile={profile} active="sponsorships">
    <section className="page-heading">
      <div><h1>Sponsorships</h1>
        <p className="intro">{organizer ? 'Review incoming proposals and track work and payments.' :
          'Review your proposals, approve evidence, and track payments.'}</p></div>
      {!organizer && <Link className="button" href="/marketplace">Explore campaigns</Link>}
    </section>
    <DealList deals={deals} organizer={organizer} />
  </Frame>;
}
