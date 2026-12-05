'use client';

import Link from 'next/link';
import { useActionState, useState, type ChangeEvent } from 'react';
import { MAX_PAISE, MIN_PAISE, parseInrToPaise } from '../../../lib/milestones';
import { publishCampaign } from '../../actions';
import { CampaignListing } from '../../campaign-listing';

export function CampaignForm({ organizer, campaignId }: { organizer: string; campaignId: string }) {
  const [result, publish, pending] = useActionState(publishCampaign, { error: '' });
  const [draft, setDraft] = useState({ title: '', category: '', location: '', description: '', amount: '' });

  function update(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const { name, value } = event.target;
    setDraft(current => ({ ...current, [name]: value }));
  }

  const paise = parseInrToPaise(draft.amount);
  const targetPaise = paise !== null && paise >= MIN_PAISE && paise <= MAX_PAISE ? paise : null;

  return <div className="publish-layout">
    <form className="card publish-form" action={publish}>
      <input type="hidden" name="campaignId" value={campaignId} />
      <fieldset>
        <legend>Campaign details</legend>
        <label>Campaign name<input name="title" value={draft.title} onChange={update} required maxLength={100} placeholder="Campus Build Weekend" /></label>
        <div className="field-pair">
          <label>Category<input name="category" value={draft.category} onChange={update} required maxLength={50} placeholder="Technology" /></label>
          <label>City or region<input name="location" value={draft.location} onChange={update} required maxLength={70} placeholder="Chennai" /></label>
        </div>
        <label>Campaign description
          <textarea name="description" value={draft.description} onChange={update} required maxLength={1500}
            rows={5} aria-describedby="description-help" />
        </label>
        <p className="field-hint" id="description-help">Describe the event, who will attend, and what sponsors can support. <span>{draft.description.length}/1500</span></p>
      </fieldset>
      <fieldset>
        <legend>Funding target</legend>
        <label>Amount in rupees (₹)
          <input type="number" name="amount" value={draft.amount} onChange={update} min={MIN_PAISE / 100} max={MAX_PAISE / 100}
            step="0.01" required placeholder="50000" aria-describedby="funding-help" />
        </label>
        <p className="field-hint" id="funding-help">Set a target between ₹1,000 and ₹9,99,999. Sponsors can propose their own budget.</p>
      </fieldset>
      {result.error && <p className="feedback error" role="alert">{result.error}</p>}
      <div className="publish-actions">
        <button className="button" disabled={pending}>{pending ? 'Publishing…' : 'Publish campaign'}</button>
        <Link className="button secondary" href="/campaigns">Cancel</Link>
      </div>
    </form>
    <aside className="listing-preview" aria-labelledby="preview-title">
      <h2 id="preview-title">Marketplace preview</h2>
      <p className="muted">This updates as you fill out the listing.</p>
      <article className="card campaign">
        <CampaignListing title={draft.title.trim() || 'Campaign name'} category={draft.category.trim() || 'Category'}
          location={draft.location.trim() || 'City or region'} organizer={organizer}
          description={draft.description.trim() || 'Your campaign description will appear here.'} targetPaise={targetPaise} />
      </article>
    </aside>
  </div>;
}
