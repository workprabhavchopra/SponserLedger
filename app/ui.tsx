import Link from 'next/link';
import type { ReactNode } from 'react';
import { demoMode, supabaseKey, supabaseUrl } from '../lib/config';
import type { DealStatus, MilestoneStatus, Profile } from '../lib/models';
import { AccountMenu } from './account-menu';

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

type WorkspaceSection = 'workspace' | 'campaigns' | 'sponsorships' | 'marketplace' | 'account' |
  'milestones' | 'transactions' | 'stripe';

function WorkspaceNav({ profile, active }: { profile: Profile; active?: WorkspaceSection }) {
  return <aside className="workspace-sidebar">
    <div className="workspace-identity">
      <strong>{profile.organization_name || profile.name}</strong>
      <span>{profile.role === 'organizer' ? 'Organizer' : 'Sponsor'}</span>
    </div>
    <nav aria-label="Workspace navigation" className="workspace-nav">
      <Link href="/workspace" aria-current={active === 'workspace' ? 'page' : undefined}>Overview</Link>
      {profile.role === 'organizer' && <Link href="/campaigns" aria-current={active === 'campaigns' ? 'page' : undefined}>My campaigns</Link>}
      <Link href="/sponsorships" aria-current={active === 'sponsorships' ? 'page' : undefined}>Sponsorships</Link>
    </nav>
    <p className="sidebar-label" id="payments-navigation">Payments</p>
    <nav aria-labelledby="payments-navigation" className="workspace-nav">
      <Link href="/payments" aria-current={active === 'milestones' ? 'page' : undefined}>Milestones</Link>
      <Link href="/payments/transactions" aria-current={active === 'transactions' ? 'page' : undefined}>Transactions</Link>
      <Link href="/payments/stripe" aria-current={active === 'stripe' ? 'page' : undefined}>Stripe</Link>
    </nav>
  </aside>;
}

export function Frame({ children, profile, active, dealId, simple, demo }: {
  children: ReactNode; profile?: Profile | null; active?: WorkspaceSection;
  dealId?: string; simple?: boolean; demo?: boolean;
}) {
  const workspaceProfile = !simple && active && active !== 'marketplace' ? profile : undefined;
  const alternateRole = demoMode && profile ? profile.role === 'organizer' ? 'sponsor' : 'organizer' : undefined;
  return <>
    <header className="topbar">
      <div className="container nav">
        <Link className="brand" href="/"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>The Event Folks</Link>
        {!simple && <nav aria-label="Main navigation" className="header-links">
          <Link href={demo ? "/demo" : "/marketplace"} aria-current={active === 'marketplace' ? 'page' : undefined}>Marketplace</Link>
          {profile && <Link href="/workspace" aria-current={active && active !== 'marketplace' ? 'true' : undefined}>Workspace</Link>}
          {!demo && <Link href="/demo">Judge demo</Link>}
        </nav>}
        {!simple && <div className="header-account">
          {demoMode && profile && <span className="demo-bar">Demo</span>}
          {profile ? <AccountMenu name={profile.name} alternateRole={alternateRole} dealId={dealId} /> :
            supabaseKey && supabaseUrl && !demoMode && <Link className="button small secondary" href="/sign-in">Sign in</Link>}
        </div>}
      </div>
    </header>
    {workspaceProfile ? <div className="container workspace-shell">
      <WorkspaceNav profile={workspaceProfile} active={active} />
      <main className="workspace-content">{children}</main>
    </div> : <main className="container content">{children}</main>}
    <footer className="container footer"><span>The Event Folks</span></footer>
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
