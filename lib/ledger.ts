import 'server-only';
import { query, transaction, type Query } from './db';
import { splitMilestones } from './milestones';
import type { Activity, Campaign, Deal, Milestone, PaymentMilestone, Profile } from './models';

export class LedgerError extends Error {}

const campaignFields = `c.*, coalesce(o.organization_name, o.name) as organizer`;
const campaignsFrom = `from sponsor_ledger.campaigns c join sponsor_ledger.profiles o on o.id = c.organizer_id`;
const dealSelect = `select d.*, c.title, c.organizer_id, coalesce(s.organization_name, s.name) as sponsor,
  coalesce(o.organization_name, o.name) as organizer,
  (select coalesce(sum(amount_paise), 0)::integer from sponsor_ledger.milestones
    where deal_id = d.id and status = 'paid') as paid_paise
  from sponsor_ledger.deals d
  join sponsor_ledger.campaigns c on c.id = d.campaign_id
  join sponsor_ledger.profiles s on s.id = d.sponsor_id
  join sponsor_ledger.profiles o on o.id = c.organizer_id`;

export function marketplace(profile: Profile, term: string, campaignId: string | null = null) {
  return query<Campaign>(`select ${campaignFields} ${campaignsFrom}
    where o.demo_scope is not distinct from $1::uuid
      and ($2 = '' or position(lower($2) in lower(c.title || ' ' || c.category || ' ' || c.location || ' ' || c.description)) > 0)
      and ($3::uuid is null or c.id = $3)
    order by c.created_at desc, c.title limit 60`, [profile.demo_scope, term, campaignId]);
}

export function workspaceDeals(profile: Profile) {
  return query<Deal>(`${dealSelect} where d.sponsor_id = $1 or c.organizer_id = $1
    order by d.created_at desc, d.id`, [profile.id]);
}

export function paymentMilestones(profile: Profile, paidOnly = false) {
  return query<PaymentMilestone>(`select m.id, m.deal_id, m.title, m.amount_paise, m.status,
      m.paid_at, m.checkout_session is not null as stripe_checkout, c.title as campaign,
      case when d.sponsor_id = $1 then coalesce(o.organization_name, o.name)
        else coalesce(s.organization_name, s.name) end as counterparty
    from sponsor_ledger.milestones m
    join sponsor_ledger.deals d on d.id = m.deal_id
    join sponsor_ledger.campaigns c on c.id = d.campaign_id
    join sponsor_ledger.profiles o on o.id = c.organizer_id
    join sponsor_ledger.profiles s on s.id = d.sponsor_id
    where (d.sponsor_id = $1 or c.organizer_id = $1)
      and d.status in ('active', 'complete')
      and (${paidOnly ? "m.status = 'paid'" : 'true'})
    order by m.paid_at desc nulls first, d.created_at desc, d.id, m.position`, [profile.id]);
}

export function organizerCampaigns(profile: Profile) {
  return query<Campaign>(`select ${campaignFields} ${campaignsFrom} where c.organizer_id = $1
    order by c.created_at desc, c.title`, [profile.id]);
}

async function getDeal(run: Query, id: string, profile: Profile, lock = false) {
  const [deal] = await run<Deal>(`${dealSelect}
    where d.id = $1 and (d.sponsor_id = $2 or c.organizer_id = $2)${lock ? ' for update of d' : ''}`, [id, profile.id]);
  return deal;
}

export async function dealDetails(id: string, profile: Profile) {
  const deal = await getDeal(query, id, profile);
  if (!deal) return null;
  const [milestones, activity] = await Promise.all([
    query<Milestone>('select * from sponsor_ledger.milestones where deal_id = $1 order by position', [id]),
    query<Activity>(`select id, label, created_at,
      case when label = 'Deal completed' and actor = 'Sponsor Ledger' then 'The Event Folks' else actor end as actor
      from sponsor_ledger.activity where deal_id = $1 order by id desc`, [id]),
  ]);
  return { deal, milestones, activity };
}

export async function logActivity(run: Query, dealId: string, label: string, actor: string) {
  await run('insert into sponsor_ledger.activity (deal_id, label, actor) values ($1, $2, $3)', [dealId, label, actor]);
}

export async function createCampaign(
  profile: Profile, campaignId: string, title: string, category: string, location: string, description: string, target: number,
) {
  if (profile.role !== 'organizer') throw new LedgerError('Only organizers can publish campaigns.');
  const [inserted] = await query<{ id: string }>(`insert into sponsor_ledger.campaigns
    (id, organizer_id, title, category, location, description, target_paise)
    values ($1, $2, $3, $4, $5, $6, $7) on conflict (id) do nothing returning id`,
    [campaignId, profile.id, title, category, location, description, target]);
  if (inserted) return;
  const [owned] = await query<{ id: string }>('select id from sponsor_ledger.campaigns where id = $1 and organizer_id = $2',
    [campaignId, profile.id]);
  if (!owned) throw new LedgerError('This campaign could not be published. Open a new form and try again.');
}

export async function proposeDeal(profile: Profile, campaignId: string, amount: number, titles: string[]) {
  if (profile.role !== 'sponsor') throw new LedgerError('Only sponsors can propose deals.');
  return transaction(async run => {
    const [campaign] = await run<Campaign>(`select ${campaignFields} ${campaignsFrom}
      where c.id = $1 and o.demo_scope is not distinct from $2::uuid`, [campaignId, profile.demo_scope]);
    if (!campaign) throw new LedgerError('Campaign unavailable.');
    const [created] = await run<{ id: string }>(`insert into sponsor_ledger.deals (campaign_id, sponsor_id, amount_paise)
      values ($1, $2, $3) on conflict (campaign_id, sponsor_id) where status in ('proposed','active')
      do nothing returning id`, [campaignId, profile.id, amount]);
    if (!created) throw new LedgerError('You already have an open deal for this campaign.');
    const amounts = splitMilestones(amount);
    for (const [index, title] of titles.entries()) {
      await run(`insert into sponsor_ledger.milestones (deal_id, position, title, amount_paise)
        values ($1, $2, $3, $4)`, [created.id, index + 1, title, amounts[index]]);
    }
    await logActivity(run, created.id, 'Sponsorship proposed', profile.name);
    return created.id;
  });
}

export async function decideDeal(profile: Profile, id: string, accept: boolean) {
  await transaction(async run => {
    const deal = await getDeal(run, id, profile, true);
    if (deal?.organizer_id !== profile.id || deal.status !== 'proposed') throw new LedgerError('This proposal cannot be updated.');
    await run('update sponsor_ledger.deals set status = $2 where id = $1', [id, accept ? 'active' : 'declined']);
    await logActivity(run, id, accept ? 'Proposal accepted' : 'Proposal declined', profile.name);
  });
}

type Transition =
  | { type: 'submit'; url: string; note: string }
  | { type: 'approve' }
  | { type: 'requestChanges'; note: string };

export async function withMilestone<T>(
  profile: Profile, dealId: string, milestoneId: string, work: (run: Query, deal: Deal, milestone: Milestone) => Promise<T>,
) {
  return transaction(async run => {
    const deal = await getDeal(run, dealId, profile, true);
    if (deal?.status !== 'active') throw new LedgerError('This deal is unavailable or no longer active.');
    const [milestone] = await run<Milestone>('select * from sponsor_ledger.milestones where id = $1 and deal_id = $2',
      [milestoneId, dealId]);
    if (!milestone) throw new LedgerError('Milestone unavailable.');
    return work(run, deal, milestone);
  });
}

export function updateMilestone(profile: Profile, dealId: string, milestoneId: string, change: Transition) {
  return withMilestone(profile, dealId, milestoneId, async (run, deal, milestone) => {
    let label: string;
    if (change.type === 'submit') {
      if (deal.organizer_id !== profile.id || !['pending', 'changes'].includes(milestone.status))
        throw new LedgerError('Evidence cannot be submitted for this milestone.');
      await run(`update sponsor_ledger.milestones set status = 'submitted', evidence_url = $2,
        evidence_note = $3, review_note = null where id = $1`, [milestone.id, change.url, change.note]);
      label = 'Evidence submitted';
    } else {
      if (deal.sponsor_id !== profile.id || milestone.status !== 'submitted')
        throw new LedgerError('This milestone is not ready for review.');
      const approved = change.type === 'approve';
      await run('update sponsor_ledger.milestones set status = $2, review_note = $3 where id = $1',
        [milestone.id, approved ? 'approved' : 'changes', change.type === 'requestChanges' ? change.note : null]);
      label = approved ? 'Evidence approved' : 'Changes requested';
    }
    await logActivity(run, deal.id, `${label} · ${milestone.title}`, profile.name);
  });
}

export async function recordPayment(run: Query, milestone: Milestone, actor: string) {
  await run("update sponsor_ledger.milestones set status = 'paid', paid_at = now() where id = $1", [milestone.id]);
  await logActivity(run, milestone.deal_id, `Payment confirmed · ${milestone.title}`, actor);
  const [closed] = await run<{ id: string }>(`update sponsor_ledger.deals set status = 'complete'
    where id = $1 and not exists (select 1 from sponsor_ledger.milestones where deal_id = $1 and status <> 'paid')
    returning id`, [milestone.deal_id]);
  if (closed) await logActivity(run, milestone.deal_id, 'Deal completed', 'The Event Folks');
}
