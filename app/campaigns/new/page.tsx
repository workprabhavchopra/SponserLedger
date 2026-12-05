import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireProfile } from '../../../lib/auth';
import { Frame } from '../../ui';
import { CampaignForm } from './campaign-form';

export default async function PublishCampaign() {
  const profile = await requireProfile();
  if (profile.role !== 'organizer') redirect('/workspace');
  return <Frame profile={profile} active="campaigns">
    <Link className="back-link" href="/campaigns">Back to my campaigns</Link>
    <section className="page-heading">
      <div><h1>Publish a campaign</h1>
        <p className="intro">Introduce your campaign and set a funding target. Sponsors can find your listing after you publish.</p></div>
    </section>
    <CampaignForm organizer={profile.organization_name || profile.name} campaignId={randomUUID()} />
  </Frame>;
}
