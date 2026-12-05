export const organizationTypes = [
  { value: 'community', label: 'Community', description: 'Student clubs, collectives, and independent communities' },
  { value: 'startup', label: 'Startup', description: 'Early-stage teams and growing businesses' },
  { value: 'company', label: 'Company', description: 'Established brands, agencies, and organizations' },
] as const;

export const workspaceRoles = [
  { value: 'organizer', label: 'Organizer', description: 'Publish campaigns, receive offers, and submit proof of delivery.' },
  { value: 'sponsor', label: 'Sponsor', description: 'Discover campaigns, propose budgets, and review deliverables.' },
] as const;

export type OrganizationType = typeof organizationTypes[number]['value'];
export type RegistrationMethod = 'email' | 'stripe';
