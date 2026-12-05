import Link from 'next/link';
import type { ReactNode } from 'react';
import { demoMode } from '../lib/config';
import type { DealStatus, MilestoneStatus, Profile } from '../lib/models';
import { demoSignIn } from './actions';

const labels: Record<DealStatus | MilestoneStatus, string> = {
  proposed: 'Awaiting acceptance',
  active: 'Active',
  declined: 'Declined',
  complete: 'Completed',
  pending: 'Needs evidence',
  submitted: 'Under review',
  changes: 'Changes requested',
  approved: 'Ready to pay',
  paid: 'Paid',
};

export function Badge({ status }: { status: keyof typeof labels }) {
  return <span className={`badge badge-${status}`}>{labels[status]}</span>;
}

export function Frame({ children, profile, active, dealId, simple }: {
  children: ReactNode; profile?: Profile | null; active?: 'marketplace' | 'workspace' | 'account';
  dealId?: string; simple?: boolean;
}) {
  return <>
    <header className="topbar">
      <div className="container nav">
        <Link className="brand" href="/"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>Sponsor Ledger</Link>
        {!simple && profile && <nav aria-label="Main navigation">
          <Link href="/marketplace" aria-current={active === 'marketplace' ? 'page' : undefined}>Marketplace</Link>
          <Link href="/workspace" aria-current={active === 'workspace' ? 'page' : undefined}>Workspace</Link>
          <Link href="/account" aria-current={active === 'account' ? 'page' : undefined}>Account</Link>
        </nav>}
        {!simple && (profile ? demoMode && <div className="account"><form action={demoSignIn}>
          <input type="hidden" name="role" value={profile.role === 'organizer' ? 'sponsor' : 'organizer'} />
          {dealId && <input type="hidden" name="dealId" value={dealId} />}
          <button className="button small secondary">Switch to {profile.role === 'organizer' ? 'sponsor' : 'organizer'}</button>
        </form></div> : <Link className="button small secondary" href="/sign-in">Sign in</Link>)}
      </div>
    </header>
    {demoMode && profile && <div className="demo-bar">Demo workspace <span aria-hidden="true">·</span> Viewing as {profile.role}</div>}
    <main className="container content">{children}</main>
    <footer className="container footer"><span>Sponsor Ledger</span>{profile && !simple && <Link href="/marketplace">Marketplace</Link>}</footer>
  </>;
}

export function Feedback({ error, notice }: { error?: string; notice?: string }) {
  return <>
    {error && <p className="feedback error" role="alert">{error}</p>}
    {notice && <p className="feedback" role="status">{notice}</p>}
  </>;
}

export function AmountInput({ label = 'Amount (₹)' }: { label?: string }) {
  return <label>{label}<input type="number" name="amount" min="1000" max="999999" step="0.01" required placeholder="50000" /></label>;
}
