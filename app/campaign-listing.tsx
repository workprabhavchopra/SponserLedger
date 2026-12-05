import { formatInr } from '../lib/milestones';

export function CampaignListing({ title, category, location, organizer, description, targetPaise }: {
  title: string; category: string; location: string; organizer: string; description: string;
  targetPaise: number | null;
}) {
  return <>
    <div className="campaign-heading"><span className="category">{category}</span><span className="muted">{location}</span></div>
    <h2>{title}</h2>
    <p className="muted">Organized by {organizer}</p>
    <p className="campaign-description">{description}</p>
    <div className="campaign-target"><span>Funding target</span><strong>{targetPaise === null ? 'Set an amount' : formatInr(targetPaise)}</strong></div>
  </>;
}
