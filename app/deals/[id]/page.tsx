import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireProfile, uuidPattern } from '../../../lib/auth';
import { demoMode } from '../../../lib/config';
import { dealDetails } from '../../../lib/ledger';
import { formatInr } from '../../../lib/milestones';
import { stripeReady } from '../../../lib/payments';
import { actOnDeal } from '../../actions';
import { Badge, Feedback, Frame } from '../../ui';

function DealFields({ dealId, milestoneId }: { dealId: string; milestoneId?: string }) {
  return <>
    <input type="hidden" name="dealId" value={dealId} />
    {milestoneId && <input type="hidden" name="milestoneId" value={milestoneId} />}
  </>;
}

export default async function DealPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; checkout?: string }>;
}) {
  const profile = await requireProfile();
  const [{ id }, { error, checkout }] = await Promise.all([params, searchParams]);
  if (!uuidPattern.test(id)) notFound();
  const details = await dealDetails(id, profile);
  if (!details) notFound();
  const { deal, milestones, activity } = details;
  const isOrganizer = profile.id === deal.organizer_id;
  const paymentEnabled = demoMode || stripeReady();
  const progress = Math.round(deal.paid_paise * 100 / deal.amount_paise);
  const checkoutNotice = checkout === 'returned'
    ? 'If you paid, the ledger will update after Stripe confirms the payment. Refresh this page to check.'
    : checkout === 'cancelled' ? 'Checkout was closed. You can reopen it from the milestone.' : undefined;
  return <Frame profile={profile} active="sponsorships" dealId={deal.id}>
    <Link className="back-link" href="/sponsorships">← Sponsorships</Link>
    <section className="page-heading">
      <div><span className="eyebrow">Sponsorship deal</span><h1>{deal.title}</h1>
        <p className="intro">{deal.sponsor} <span aria-hidden="true">·</span> {deal.organizer}</p></div>
      <Badge status={deal.status} />
    </section>
    <Feedback error={error} notice={checkoutNotice} />
    {deal.status === 'proposed' && <section className="card proposal-review">
      <div><h2>Proposal review</h2><p>{isOrganizer ? 'Review the budget and deliverables below before accepting.' : 'The organizer can accept or decline this proposal.'}</p></div>
      {isOrganizer && <form className="actions" action={actOnDeal}>
        <DealFields dealId={deal.id} />
        <button className="button secondary" name="action" value="decline">Decline</button>
        <button className="button" name="action" value="accept">Accept proposal</button>
      </form>}
    </section>}
    <div className="detail-grid">
      <section className="milestone-list">
        <h2>Milestones</h2>
        {milestones.map(milestone => <article className="card milestone" id={`milestone-${milestone.id}`} key={milestone.id}>
          <div className="milestone-head">
            <div className="milestone-name"><span className="milestone-index" aria-hidden="true">{milestone.position}</span><h3>{milestone.title}</h3></div>
            <Badge status={milestone.status} />
            <strong>{formatInr(milestone.amount_paise)}</strong>
          </div>
          {milestone.evidence_url && <div className="evidence">
            <a href={milestone.evidence_url} target="_blank" rel="noopener noreferrer">View evidence ↗</a>
            <p>{milestone.evidence_note}</p>
          </div>}
          {milestone.review_note && <p className="feedback revision"><strong>Revision requested.</strong> {milestone.review_note}</p>}
          {deal.status === 'active' && isOrganizer && ['pending', 'changes'].includes(milestone.status) &&
            <details className="inner-details">
              <summary>{milestone.status === 'changes' ? 'Resubmit evidence' : 'Submit evidence'}</summary>
              <form className="stack" action={actOnDeal}>
                <DealFields dealId={deal.id} milestoneId={milestone.id} />
                <label>Evidence link<input name="url" type="url" required maxLength={2048} placeholder="https://…" defaultValue={milestone.evidence_url ?? ''} /></label>
                <label>Evidence notes<textarea name="note" rows={3} required maxLength={1000} defaultValue={milestone.evidence_note ?? ''} /></label>
                <button className="button" name="action" value="submit">Send for review</button>
              </form>
            </details>}
          {deal.status === 'active' && !isOrganizer && milestone.status === 'submitted' && <div className="review-actions">
            <form action={actOnDeal}>
              <DealFields dealId={deal.id} milestoneId={milestone.id} />
              <button className="button" name="action" value="approve">Approve evidence</button>
            </form>
            <details className="inner-details">
              <summary>Request changes</summary>
              <form className="stack" action={actOnDeal}>
                <DealFields dealId={deal.id} milestoneId={milestone.id} />
                <label>What needs to change?<textarea name="note" rows={2} required maxLength={1000} /></label>
                <button className="button secondary" name="action" value="requestChanges">Send revision request</button>
              </form>
            </details>
          </div>}
          {deal.status === 'active' && !isOrganizer && milestone.status === 'approved' && (
            demoMode ? <div className="payment-action">
              <Link className="button" href={`/deals/${deal.id}/checkout/${milestone.id}`}>Review test payment</Link>
            </div> : paymentEnabled ? <form action={actOnDeal} className="payment-action">
              <DealFields dealId={deal.id} milestoneId={milestone.id} />
              <button className="button" name="action" value="pay">Pay with Stripe test Checkout</button>
            </form> : <p className="muted">Stripe test Checkout is awaiting configuration.</p>
          )}
        </article>)}
      </section>
      <aside className="detail-side">
        <section className="card totals">
          <h2>Deal summary</h2>
          <div><span>{deal.status === 'proposed' || deal.status === 'declined' ? 'Proposed amount' : 'Total agreed'}</span><strong>{formatInr(deal.amount_paise)}</strong></div>
          <div><span>Paid to date</span><strong>{formatInr(deal.paid_paise)}</strong></div>
          <div className="progress" aria-label={`${progress}% paid`}><span style={{ width: `${progress}%` }} /></div>
          <p className="muted">{demoMode ? 'Payments are simulated in this demo.' : 'Payments use Stripe test mode.'}</p>
        </section>
        <section className="card history">
          <h2>Activity</h2>
          <ol>{activity.map(item => <li key={item.id}>
            <strong>{item.label}</strong>
            <span>{item.actor} · {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }).format(new Date(item.created_at))}</span>
          </li>)}</ol>
        </section>
      </aside>
    </div>
  </Frame>;
}
