import Link from 'next/link';
import { requireProfile } from '../../lib/auth';
import { paymentMilestones } from '../../lib/ledger';
import { formatInr } from '../../lib/milestones';
import type { PaymentMilestone } from '../../lib/models';
import { Frame } from '../ui';
import { PaymentTable } from './payment-table';

const filters = [
  { value: 'all', label: 'All' },
  { value: 'review', label: 'Awaiting approval' },
  { value: 'approved', label: 'Ready to pay' },
  { value: 'paid', label: 'Paid' },
] as const;

function summarize(rows: PaymentMilestone[]) {
  return formatInr(rows.reduce((amount, row) => amount + row.amount_paise, 0));
}

export default async function Milestones({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const profile = await requireProfile();
  const [rows, { status }] = await Promise.all([paymentMilestones(profile), searchParams]);
  const selected = filters.find(filter => filter.value === status)?.value ?? 'all';
  const waiting = rows.filter(row => ['pending', 'submitted', 'changes'].includes(row.status));
  const approved = rows.filter(row => row.status === 'approved');
  const paid = rows.filter(row => row.status === 'paid');
  const visible = selected === 'review' ? waiting : selected === 'approved' ? approved : selected === 'paid' ? paid : rows;
  return <Frame profile={profile} active="milestones">
    <section className="page-heading">
      <div><h1>Milestones</h1><p className="intro">Track approvals and payments across your accepted sponsorships.</p></div>
    </section>
    <div className="metrics payment-metrics">
      <div className="card"><span>Awaiting approval</span><strong>{summarize(waiting)}</strong></div>
      <div className="card"><span>Ready to pay</span><strong>{summarize(approved)}</strong></div>
      <Link className="card metric-link" href="/payments/transactions"><span>Paid</span><strong>{summarize(paid)}</strong></Link>
    </div>
    <section className="workspace-section">
      <nav aria-label="Filter milestones" className="filter-links">{filters.map(filter =>
        <Link key={filter.value} aria-current={selected === filter.value ? 'page' : undefined}
          href={filter.value === 'all' ? '/payments' : `/payments?status=${filter.value}`}>{filter.label}</Link>
      )}</nav>
      {visible.length ? <PaymentTable rows={visible} /> : <div className="card empty">
        <h2>{selected === 'all' ? 'No active milestones yet' : 'No milestones in this view'}</h2>
        <p>{selected === 'all' ? 'Milestones appear here after an organizer accepts a proposal.' : 'Choose a different status to see other milestones.'}</p>
      </div>}
    </section>
  </Frame>;
}
