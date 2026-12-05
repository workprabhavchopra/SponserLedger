'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { MAX_PAISE, MIN_PAISE, formatInr, parseInrToPaise } from '../../lib/milestones';
import type { Role } from '../../lib/models';
import { CampaignListing } from '../campaign-listing';
import { AmountInput, Badge, Feedback } from '../ui';
import { createMilestones, demoMilestoneTitles, guestStorageKey, sampleWorkspace,
  type DemoDeal, type DemoMilestone, type DemoWorkspace } from './demo-data';

type View = 'marketplace' | 'campaigns' | 'deals' | 'payments';

function formText(form: FormData, name: string) {
  return String(form.get(name) ?? '').trim();
}

function readAmount(form: FormData) {
  const paise = parseInrToPaise(formText(form, 'amount'));
  return paise !== null && paise >= MIN_PAISE && paise <= MAX_PAISE ? paise : null;
}

export function JudgeDemo() {
  const [workspace, setWorkspace] = useState(sampleWorkspace);
  const [loaded, setLoaded] = useState(false);
  const [role, setRole] = useState<Role>('sponsor');
  const [view, setView] = useState<View>('marketplace');
  const [dealId, setDealId] = useState<string>();
  const [checkoutId, setCheckoutId] = useState<string>();
  const [filter, setFilter] = useState('');
  const [message, setMessage] = useState<{ error?: string; notice?: string }>({});

  useEffect(() => {
    try {
      const saved = localStorage.getItem(guestStorageKey);
      if (saved) {
        const value = JSON.parse(saved) as DemoWorkspace;
        if (Array.isArray(value?.campaigns) && Array.isArray(value?.deals)) setWorkspace(value);
      }
    } catch {
      // An unavailable or unreadable browser store starts with fresh sample data.
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(guestStorageKey, JSON.stringify(workspace)); } catch { /* demo remains usable in memory */ }
  }, [workspace, loaded]);

  const tabs: { id: View; label: string }[] = [
    { id: 'marketplace', label: 'Marketplace' },
    ...(role === 'organizer' ? [{ id: 'campaigns' as const, label: 'My campaigns' }] : []),
    { id: 'deals', label: 'Sponsorships' },
    { id: 'payments', label: 'Transactions' },
  ];
  const openDeal = workspace.deals.find(deal => deal.id === dealId);
  const checkout = openDeal?.milestones.find(milestone => milestone.id === checkoutId);
  const viewCampaign = (id: string) => workspace.campaigns.find(campaign => campaign.id === id);
  const campaignTitle = (id: string) => viewCampaign(id)?.title ?? 'Sample campaign';
  const published = workspace.campaigns.filter(campaign => campaign.id.startsWith('guest-'));
  const paid = workspace.deals.flatMap(deal => deal.milestones
    .filter(milestone => milestone.status === 'paid').map(milestone => ({ deal, milestone })));

  function navigate(next: View) {
    setView(next);
    setDealId(undefined);
    setCheckoutId(undefined);
    setMessage({});
  }

  function showDeal(id: string) {
    navigate('deals');
    setDealId(id);
  }

  function switchRole() {
    setRole(role === 'sponsor' ? 'organizer' : 'sponsor');
    setCheckoutId(undefined);
    setMessage({});
    if (view === 'campaigns') navigate('marketplace');
  }

  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = formText(form, 'title');
    const category = formText(form, 'category');
    const location = formText(form, 'location');
    const description = formText(form, 'description');
    const targetPaise = readAmount(form);
    if (!title || !category || !location || !description || targetPaise === null) {
      setMessage({ error: 'Complete the campaign details and enter a funding target from ₹1,000 to ₹9,99,999.' });
      return;
    }
    const campaign = { id: 'guest-' + crypto.randomUUID(), title, category, location, description,
      organizer: 'Demo organizer', targetPaise };
    setWorkspace(current => ({ ...current, campaigns: [campaign, ...current.campaigns] }));
    event.currentTarget.reset();
    setMessage({ notice: 'Campaign published to this demo marketplace.' });
  }

  function propose(event: FormEvent<HTMLFormElement>, campaignId: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amountPaise = readAmount(form);
    const titles = demoMilestoneTitles.map((_, index) => formText(form, 'milestone' + index));
    if (amountPaise === null || titles.some(title => !title)) {
      setMessage({ error: 'Enter a valid budget and a name for each milestone.' });
      return;
    }
    if (workspace.deals.some(deal => deal.campaignId === campaignId && ['active', 'proposed'].includes(deal.status))) {
      setMessage({ error: 'There is already an open sponsorship for this campaign.' });
      return;
    }
    const id = crypto.randomUUID();
    const deal: DemoDeal = { id, campaignId, amountPaise, status: 'proposed', milestones: createMilestones(id, amountPaise, titles) };
    setWorkspace(current => ({ ...current, deals: [deal, ...current.deals] }));
    showDeal(id);
    setMessage({ notice: 'Proposal sent. Switch to organizer to review it.' });
  }

  function changeDeal(transform: (deal: DemoDeal) => DemoDeal) {
    setWorkspace(current => ({ ...current, deals: current.deals.map(deal => deal.id === dealId ? transform(deal) : deal) }));
  }

  function changeMilestone(id: string, transform: (milestone: DemoMilestone) => DemoMilestone) {
    changeDeal(deal => {
      const milestones = deal.milestones.map(milestone => milestone.id === id ? transform(milestone) : milestone);
      return { ...deal, milestones, status: milestones.every(milestone => milestone.status === 'paid') ? 'complete' : deal.status };
    });
  }

  function submitEvidence(event: FormEvent<HTMLFormElement>, milestone: DemoMilestone) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const link = formText(form, 'link');
    const note = formText(form, 'note');
    let safe = false;
    try { const url = new URL(link); safe = url.protocol === 'https:' && !url.username && !url.password; } catch { /* invalid URL */ }
    if (!safe || !note) {
      setMessage({ error: 'Provide a valid HTTPS evidence link and a short note.' });
      return;
    }
    changeMilestone(milestone.id, current => ({ ...current, status: 'submitted', evidence: { link, note }, feedback: undefined }));
    setMessage({ notice: 'Evidence sent for review.' });
  }

  function requestChanges(event: FormEvent<HTMLFormElement>, milestone: DemoMilestone) {
    event.preventDefault();
    const feedback = formText(new FormData(event.currentTarget), 'feedback');
    if (!feedback) { setMessage({ error: 'Describe what needs to change.' }); return; }
    changeMilestone(milestone.id, current => ({ ...current, status: 'changes', feedback }));
    setMessage({ notice: 'Revision requested.' });
  }

  return <div className="judge-demo">
    <section className="market-intro judge-intro">
      <div><span className="eyebrow">Judge demo</span><h1>Explore The Event Folks</h1>
        <p className="intro">Start with sample campaigns or try a sponsorship. Changes stay in this browser and payments are simulated.</p></div>
      <button type="button" className="button secondary" onClick={switchRole}>Switch to {role === 'sponsor' ? 'organizer' : 'sponsor'}</button>
    </section>
    <div className="workspace-shell judge-shell">
      <aside className="workspace-sidebar">
        <div className="workspace-identity"><strong>Guest workspace</strong><span>{role === 'sponsor' ? 'Sponsor' : 'Organizer'}</span></div>
        <nav className="workspace-nav" aria-label="Demo workspace">
          {tabs.map(tab => <button type="button" key={tab.id} aria-current={view === tab.id ? 'page' : undefined}
            onClick={() => navigate(tab.id)}>{tab.label}</button>)}
        </nav>
      </aside>
      <section className="workspace-content" aria-label="Demo content">
        <Feedback error={message.error} notice={message.notice} />
        {view === 'marketplace' && <>
          <div className="page-heading"><div><h2>Discover campaigns</h2><p className="intro">Browse sample events or open an existing sponsorship.</p></div>
            <button className="button secondary" onClick={() => showDeal('sample-deal')}>Open sample sponsorship</button></div>
          <label>Search campaigns<input type="search" value={filter} onChange={event => setFilter(event.target.value)} placeholder="Try Chennai or technology" /></label>
          <div className="campaign-grid judge-grid">
            {workspace.campaigns.filter(item => `${item.title} ${item.category} ${item.location}`.toLowerCase().includes(filter.trim().toLowerCase())).map(item =>
              <article className="card campaign" key={item.id}>
                <CampaignListing title={item.title} category={item.category} location={item.location}
                  organizer={item.organizer} description={item.description} targetPaise={item.targetPaise} />
                {role === 'sponsor' && <details className="proposal"><summary className="button secondary">Propose sponsorship</summary>
                  <form className="stack" onSubmit={event => propose(event, item.id)}>
                    <AmountInput label="Total sponsorship (₹)" />
                    {demoMilestoneTitles.map((title, index) => <label key={title}>Milestone {index + 1} · {[30, 50, 20][index]}%
                      <input name={`milestone${index}`} defaultValue={title} maxLength={100} required /></label>)}
                    <button className="button">Send proposal</button>
                  </form></details>}
              </article>)}
          </div>
          {filter && !workspace.campaigns.some(item => `${item.title} ${item.category} ${item.location}`.toLowerCase().includes(filter.trim().toLowerCase())) &&
            <p className="card empty">No matching campaigns.</p>}
        </>}
        {view === 'campaigns' && <div className="stack">
          <div className="page-heading"><div><h2>My campaigns</h2><p className="intro">Publish a listing to your demo marketplace.</p></div></div>
          <form className="card publish-form" onSubmit={publish}>
            <label>Campaign name<input name="title" required maxLength={100} /></label>
            <div className="field-pair"><label>Category<input name="category" required maxLength={50} /></label>
              <label>City or region<input name="location" required maxLength={70} /></label></div>
            <label>Campaign description<textarea name="description" required maxLength={1500} rows={4} /></label>
            <AmountInput label="Funding target (₹)" />
            <button className="button">Publish campaign</button>
          </form>
          {published.length > 0 && <ul className="card stack">{published.map(campaign => <li key={campaign.id}>{campaign.title} · {formatInr(campaign.targetPaise)}</li>)}</ul>}
        </div>}
        {view === 'deals' && !openDeal && <div className="stack">
          <div className="page-heading"><div><h2>Sponsorships</h2><p className="intro">Review proposals and track your milestones.</p></div></div>
          <div className="card deal-list">{workspace.deals.map(deal =>
            <button className="deal-row judge-deal-row" key={deal.id} onClick={() => showDeal(deal.id)}>
              <strong>{campaignTitle(deal.campaignId)}</strong><Badge status={deal.status} /><strong>{formatInr(deal.amountPaise)}</strong>
            </button>)}</div>
        </div>}
        {view === 'deals' && openDeal && <>
          <button className="text-link" onClick={() => navigate('deals')}>Back to sponsorships</button>
          <div className="page-heading judge-deal-heading"><div><h2>{campaignTitle(openDeal.campaignId)}</h2>
            <p className="intro">{formatInr(openDeal.amountPaise)} sponsorship</p></div><Badge status={openDeal.status} /></div>
          {openDeal.status === 'proposed' && role === 'organizer' && <div className="actions judge-decision">
            <button className="button" onClick={() => changeDeal(deal => ({ ...deal, status: 'active' }))}>Accept proposal</button>
            <button className="button secondary" onClick={() => changeDeal(deal => ({ ...deal, status: 'declined' }))}>Decline proposal</button>
          </div>}
          {checkout ? <div className="card stack">
            <h3>Review test payment</h3><p>{checkout.title} · <strong>{formatInr(checkout.amountPaise)}</strong></p>
            <p>This is a simulated payment.</p>
            <div className="actions">
              <button className="button" onClick={() => {
                changeMilestone(checkout.id, current => ({ ...current, status: 'paid' }));
                setCheckoutId(undefined);
                setMessage({ notice: 'Simulated payment recorded.' });
              }}>Confirm test payment</button>
              <button className="button secondary" onClick={() => setCheckoutId(undefined)}>Cancel</button>
            </div>
          </div> : openDeal.milestones.map(milestone => <article className="card milestone" key={milestone.id}>
            <div className="milestone-head"><div className="milestone-name"><h3>{milestone.title}</h3></div>
              <Badge status={milestone.status} /><strong>{formatInr(milestone.amountPaise)}</strong></div>
            {milestone.evidence && <p className="evidence"><a href={milestone.evidence.link} target="_blank" rel="noopener noreferrer">View evidence ↗</a> · {milestone.evidence.note}</p>}
            {milestone.feedback && <p className="feedback revision">{milestone.feedback}</p>}
            {openDeal.status === 'active' && role === 'organizer' && ['pending', 'changes'].includes(milestone.status) &&
              <details className="inner-details"><summary>Submit evidence</summary>
                <form className="stack" onSubmit={event => submitEvidence(event, milestone)}>
                  <label>Evidence link<input name="link" type="url" maxLength={2048} required /></label>
                  <label>Evidence notes<textarea name="note" maxLength={1000} required /></label>
                  <button className="button">Send for review</button>
                </form></details>}
            {openDeal.status === 'active' && role === 'sponsor' && milestone.status === 'submitted' &&
              <div className="review-actions">
                <button className="button" onClick={() => changeMilestone(milestone.id, current => ({ ...current, status: 'approved' }))}>Approve evidence</button>
                <details className="inner-details"><summary>Request changes</summary>
                  <form className="stack" onSubmit={event => requestChanges(event, milestone)}>
                    <label>What needs to change?<textarea name="feedback" maxLength={1000} required /></label>
                    <button className="button secondary">Send revision request</button>
                  </form></details>
              </div>}
            {openDeal.status === 'active' && role === 'sponsor' && milestone.status === 'approved' &&
              <div className="payment-action"><button className="button" onClick={() => { setMessage({}); setCheckoutId(milestone.id); }}>Review test payment</button></div>}
          </article>)}
        </>}
        {view === 'payments' && <>
          <div className="page-heading"><div><h2>Transactions</h2><p className="intro">Confirmed simulated payments in this browser.</p></div></div>
          <div className="metrics payment-metrics transaction-metrics">
            <div className="card"><span>Confirmed payments</span><strong>{formatInr(paid.reduce((sum, row) => sum + row.milestone.amountPaise, 0))}</strong></div>
            <div className="card"><span>Transactions</span><strong>{paid.length}</strong></div>
          </div>
          <div className="card deal-list workspace-section">{paid.map(({ deal, milestone }) =>
            <button className="deal-row judge-deal-row" key={milestone.id} onClick={() => showDeal(deal.id)}>
              <div><strong>{milestone.title}</strong><span className="muted">{campaignTitle(deal.campaignId)}</span></div>
              <Badge status="paid" /><strong>{formatInr(milestone.amountPaise)}</strong>
            </button>)}</div>
        </>}
      </section>
    </div>
  </div>;
}
