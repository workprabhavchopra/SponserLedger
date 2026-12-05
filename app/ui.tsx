import Link from 'next/link';
import type { ReactNode } from 'react';
import { demoMode } from '../lib/config';
import type { DealStatus, MilestoneStatus, Profile } from '../lib/models';
import { demoSignIn, signOut } from './actions';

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

type WorkspaceSection = 'workspace' | 'campaigns' | 'sponsorships' | 'marketplace' | 'account';

function WorkspaceNav({ profile, active, dealId }: {
  profile: Profile; active?: WorkspaceSection; dealId?: string;
}) {
  const links: { section: WorkspaceSection; href: string; label: string }[] = [
    { section: 'workspace', href: '/workspace', label: 'Overview' },
    ...(profile.role === 'organizer' ? [{ section: 'campaigns' as const, href: '/campaigns', label: 'My campaigns' }] : []),
    { section: 'sponsorships', href: '/sponsorships', label: 'Sponsorships' },
    { section: 'marketplace', href: '/marketplace', label: 'Marketplace' },
    { section: 'account', href: '/account', label: 'Account' },
  ];
  return <aside className="workspace-sidebar">
    <div className="workspace-identity">
      <strong>{profile.organization_name || profile.name}</strong>
      <span>{profile.role === 'organizer' ? 'Organizer' : 'Sponsor'}</span>
    </div>
    <nav aria-label="Workspace navigation" className="workspace-nav">
      {links.map(item => <Link key={item.section} href={item.href}
        aria-current={active === item.section ? 'page' : undefined}>{item.label}</Link>)}
    </nav>
    <div className="workspace-controls">
      {demoMode && <form action={demoSignIn}>
        <input type="hidden" name="role" value={profile.role === 'organizer' ? 'sponsor' : 'organizer'} />
        {dealId && <input type="hidden" name="dealId" value={dealId} />}
        <button className="button small secondary">Switch to {profile.role === 'organizer' ? 'sponsor' : 'organizer'}</button>
      </form>}
      <form action={signOut}><button className="button small logout">Log out</button></form>
    </div>
  </aside>;
}

export function Frame({ children, profile, active, dealId, simple }: {
  children: ReactNode; profile?: Profile | null; active?: WorkspaceSection;
  dealId?: string; simple?: boolean;
}) {
  const workspaceProfile = !simple && active ? profile : undefined;
  return <>
    <header className="topbar">
      <div className="container nav">
        <Link className="brand" href={workspaceProfile ? '/workspace' : '/'}><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>Sponsor Ledger</Link>
        {workspaceProfile && demoMode && <span className="demo-bar">Demo workspace</span>}
        {!simple && !profile && <Link className="button small secondary" href="/sign-in">Sign in</Link>}
      </div>
    </header>
    {workspaceProfile ? <div className="container workspace-shell">
      <WorkspaceNav profile={workspaceProfile} active={active} dealId={dealId} />
      <main className="workspace-content">{children}</main>
    </div> : <main className="container content">{children}</main>}
    <footer className="container footer"><span>Sponsor Ledger</span></footer>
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
