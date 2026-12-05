import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireProfile, uuidPattern } from '../../../../../lib/auth';
import { demoMode } from '../../../../../lib/config';
import { dealDetails } from '../../../../../lib/ledger';
import { formatInr } from '../../../../../lib/milestones';
import { actOnDeal } from '../../../../actions';
import { Frame } from '../../../../ui';

export default async function DemoCheckout({ params }: { params: Promise<{ id: string; milestoneId: string }> }) {
  if (!demoMode) notFound();
  const profile = await requireProfile();
  const { id, milestoneId } = await params;
  if (!uuidPattern.test(id) || !uuidPattern.test(milestoneId)) notFound();
  const details = await dealDetails(id, profile);
  const milestone = details?.milestones.find(item => item.id === milestoneId);
  if (!details || details.deal.sponsor_id !== profile.id || details.deal.status !== 'active' || milestone?.status !== 'approved')
    notFound();
  const dealUrl = '/deals/' + id;
  return <Frame profile={profile} simple>
    <section className="narrow">
      <Link href={dealUrl} className="back-link">Back to deal</Link>
      <h1>Review test payment</h1>
      <p className="intro">This preview simulates checkout. It does not collect card details or move money.</p>
      <div className="card stack">
        <h2>{milestone.title}</h2>
        <p>{details.deal.title} · {details.deal.organizer}</p>
        <p><strong>{formatInr(milestone.amount_paise)}</strong></p>
        <form action={actOnDeal} className="actions">
          <input type="hidden" name="dealId" value={id} />
          <input type="hidden" name="milestoneId" value={milestoneId} />
          <button className="button" name="action" value="pay">Confirm test payment</button>
          <Link className="button secondary" href={dealUrl}>Cancel</Link>
        </form>
      </div>
    </section>
  </Frame>;
}
