import { splitMilestones } from '../../lib/milestones';
import type { DealStatus, MilestoneStatus } from '../../lib/models';

export type DemoCampaign = {
  id: string;
  title: string;
  category: string;
  location: string;
  description: string;
  organizer: string;
  targetPaise: number;
};

export type DemoMilestone = {
  id: string;
  title: string;
  amountPaise: number;
  status: MilestoneStatus;
  evidence?: { link: string; note: string };
  feedback?: string;
};

export type DemoDeal = {
  id: string;
  campaignId: string;
  amountPaise: number;
  status: DealStatus;
  milestones: DemoMilestone[];
};

export type DemoWorkspace = { campaigns: DemoCampaign[]; deals: DemoDeal[] };

export const guestStorageKey = 'the-event-folks-guest-v1';
export const demoMilestoneTitles = ['Event promotion', 'Sponsor visibility', 'Impact report'];

export function createMilestones(dealId: string, amountPaise: number, titles: string[]): DemoMilestone[] {
  return splitMilestones(amountPaise).map((amount, index) => ({
    id: `${dealId}-${index + 1}`, title: titles[index], amountPaise: amount, status: 'pending',
  }));
}

export function sampleWorkspace(): DemoWorkspace {
  const milestones = createMilestones('sample-deal', 2_000_000, demoMilestoneTitles);
  milestones[0] = { ...milestones[0], status: 'paid', evidence: { link: 'https://example.com/', note: 'Sample campaign announcement.' } };
  milestones[1] = { ...milestones[1], status: 'approved', evidence: { link: 'https://example.com/', note: 'Sample event coverage and sponsor visibility.' } };
  return {
    campaigns: [
      {
        id: 'campus-build-weekend', title: 'Campus Build Weekend', category: 'Technology', location: 'Chennai',
        description: 'A 24-hour hackathon for 200 student builders, with hands-on workshops and a final showcase.',
        organizer: 'Campus Builders Collective', targetPaise: 15_000_000,
      },
      {
        id: 'the-green-pitch', title: 'The Green Pitch', category: 'Sustainability', location: 'Bengaluru',
        description: 'An inter-college pitch event for founders working on climate and the circular economy.',
        organizer: 'Campus Builders Collective', targetPaise: 8_000_000,
      },
      {
        id: 'indie-creators-meetup', title: 'Indie Creators Meetup', category: 'Arts & Media', location: 'Mumbai',
        description: 'A gathering for independent creatives with portfolio reviews, practical workshops, and a peer showcase.',
        organizer: 'Campus Builders Collective', targetPaise: 12_000_000,
      },
    ],
    deals: [{ id: 'sample-deal', campaignId: 'campus-build-weekend', amountPaise: 2_000_000, status: 'active', milestones }],
  };
}
