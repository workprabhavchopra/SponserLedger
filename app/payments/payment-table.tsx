import Link from 'next/link';
import { formatInr } from '../../lib/milestones';
import type { PaymentMilestone } from '../../lib/models';
import { Badge } from '../ui';

const paymentDate = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' });

export function PaymentTable({ rows, history }: { rows: PaymentMilestone[]; history?: boolean }) {
  return <div className="card payment-table" role="region" tabIndex={0}
    aria-label={history ? 'Confirmed transactions' : 'Sponsorship milestones'}>
    <table>
      <thead><tr><th scope="col">Milestone</th><th scope="col">Partner</th>
        <th scope="col">{history ? 'Confirmed' : 'Status'}</th>{history && <th scope="col">Source</th>}
        <th scope="col" className="payment-amount">Amount</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.id}>
        <th scope="row"><Link className="text-link" href={`/deals/${row.deal_id}#milestone-${row.id}`}>{row.title}</Link>
          <span className="muted">{row.campaign}</span></th>
        <td>{row.counterparty}</td>
        <td>{history ? row.paid_at ? paymentDate.format(new Date(row.paid_at)) : 'Date unavailable' :
          <><Badge status={row.status} />{row.status === 'approved' && row.stripe_checkout && <span className="muted">Checkout opened</span>}</>}</td>
        {history && <td>{row.stripe_checkout ? 'Stripe test mode' : 'Demo'}</td>}
        <td className="payment-amount">{formatInr(row.amount_paise)}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}
