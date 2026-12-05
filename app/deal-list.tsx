import Link from 'next/link';
import { formatInr } from '../lib/milestones';
import type { Deal } from '../lib/models';
import { Badge } from './ui';

export function DealList({ deals, organizer }: { deals: Deal[]; organizer: boolean }) {
  if (!deals.length) return <div className="card empty">
    <h3>No sponsorships yet</h3>
    <p>{organizer ? 'Proposals from sponsors will appear here.' : 'Open the marketplace to propose your first sponsorship.'}</p>
  </div>;
  return <div className="card deal-list">{deals.map(deal =>
    <Link href={`/deals/${deal.id}`} className="deal-row" key={deal.id}>
      <div><strong>{deal.title}</strong><span className="muted">{organizer ? deal.sponsor : deal.organizer}</span></div>
      <Badge status={deal.status} /><strong>{formatInr(deal.amount_paise)}</strong><span aria-hidden="true">›</span>
    </Link>)}</div>;
}
