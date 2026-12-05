import type { OrganizationType, RegistrationMethod } from './registration';

export type Role = 'organizer' | 'sponsor';
export type Profile = {
  id: string; name: string; email: string; role: Role; demo_scope: string | null;
  organization_type: OrganizationType | null; organization_name: string | null;
  registration_method: RegistrationMethod; stripe_account_id: string | null; demo_stripe_connected: boolean;
};
export type Campaign = {
  id: string; title: string; category: string; location: string; description: string;
  target_paise: number; organizer_id: string; organizer: string;
};
export type DealStatus = 'proposed' | 'active' | 'declined' | 'complete';
export type MilestoneStatus = 'pending' | 'submitted' | 'changes' | 'approved' | 'paid';
export type Deal = {
  id: string; campaign_id: string; sponsor_id: string; organizer_id: string;
  title: string; sponsor: string; organizer: string; amount_paise: number;
  status: DealStatus; paid_paise: number;
};
export type Milestone = {
  id: string; deal_id: string; position: number; title: string; amount_paise: number;
  status: MilestoneStatus; evidence_url: string | null; evidence_note: string | null;
  review_note: string | null; checkout_session: string | null; checkout_attempt: number;
};
export type PaymentMilestone = Pick<Milestone, 'id' | 'deal_id' | 'title' | 'amount_paise' | 'status'> & {
  campaign: string;
  counterparty: string;
  paid_at: string | Date | null;
  stripe_checkout: boolean;
};
export type Activity = { id: string; label: string; actor: string; created_at: string | Date };
