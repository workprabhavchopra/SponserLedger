import Link from 'next/link';
import { requireProfile } from '../../../lib/auth';
import { paymentMilestones } from '../../../lib/ledger';
import { formatInr } from '../../../lib/milestones';
import { demoMode } from '../../../lib/config';
import { Frame } from '../../ui';
import { PaymentTable } from '../payment-table';

export default async function Transactions() {
  const profile = await requireProfile();
  const rows = await paymentMilestones(profile, true);
  const total = rows.reduce((sum, row) => sum + row.amount_paise, 0);
  return <Frame profile={profile} active="transactions">
    <section className="page-heading">
      <div><h1>Transactions</h1><p className="intro">{demoMode ?
        'Confirmed simulated payments for your sponsorships.' : 'Confirmed Stripe test-mode payments for your sponsorships.'}</p></div>
      <Link className="button secondary" href="/payments">View milestones</Link>
    </section>
    <div className="metrics payment-metrics transaction-metrics">
      <div className="card"><span>Confirmed payments</span><strong>{formatInr(total)}</strong></div>
      <div className="card"><span>Transactions</span><strong>{rows.length}</strong></div>
    </div>
    <section className="workspace-section">
      {rows.length ? <PaymentTable rows={rows} history /> : <div className="card empty">
        <h2>No confirmed payments yet</h2><p>Payments appear here once checkout is confirmed.</p>
      </div>}
    </section>
  </Frame>;
}
