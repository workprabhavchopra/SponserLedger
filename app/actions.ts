'use server';

import { redirect } from 'next/navigation';
import { beginDemoSignup, clearDemoSession, completeRegistration, currentProfile, requireAccount, requireProfile,
  supabase, useDemoRole, uuidPattern } from '../lib/auth';
import { demoMode } from '../lib/config';
import { query } from '../lib/db';
import { createCampaign, decideDeal, LedgerError, proposeDeal, updateMilestone } from '../lib/ledger';
import { MAX_PAISE, MIN_PAISE, parseInrToPaise } from '../lib/milestones';
import { startCheckout } from '../lib/payments';
import { organizationTypes } from '../lib/registration';
import { beginStripeConnection } from '../lib/stripe-connect';

function field(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

function required(form: FormData, key: string, label: string, max: number) {
  const value = field(form, key);
  if (!value || value.length > max) throw new LedgerError(`${label} must be between 1 and ${max} characters.`);
  return value;
}

function id(form: FormData, key: string) {
  const value = field(form, key);
  if (!uuidPattern.test(value)) throw new LedgerError('This record is unavailable.');
  return value;
}

function amount(form: FormData) {
  const paise = parseInrToPaise(field(form, 'amount'));
  if (paise === null) throw new LedgerError('Enter an INR amount with up to two decimal places.');
  if (paise < MIN_PAISE || paise > MAX_PAISE) throw new LedgerError('Enter an amount from ₹1,000 to ₹9,99,999.');
  return paise;
}

function withMessage(path: string, key: 'error' | 'notice', message: string): never {
  redirect(`${path}?${key}=${encodeURIComponent(message)}`);
}

function fail(path: string, error: unknown): never {
  if (error instanceof LedgerError) withMessage(path, 'error', error.message);
  console.error('The Event Folks operation failed', error instanceof Error ? error.name : 'Unknown error');
  withMessage(path, 'error', 'Something went wrong. Please try again.');
}

export async function demoSignIn(form: FormData) {
  const role = field(form, 'role');
  if (!demoMode || (role !== 'organizer' && role !== 'sponsor')) redirect('/sign-in');
  await useDemoRole(await requireProfile(), role);
  const dealId = field(form, 'dealId');
  redirect(uuidPattern.test(dealId) ? '/deals/' + dealId : '/workspace');
}

export async function authenticate(form: FormData) {
  const signup = field(form, 'intent') === 'signup';
  const method = field(form, 'method') === 'stripe' ? 'stripe' : 'email';
  const path = signup ? `/sign-in?mode=signup&method=${method}` : '/sign-in';
  const errorRedirect = (message: string): never =>
    redirect(`${path}${signup ? '&' : '?'}error=${encodeURIComponent(message)}`);
  const email = field(form, 'email').toLowerCase();
  const password = form.get('password');
  const name = field(form, 'name');
  if (demoMode) {
    if (!signup) {
      const existing = await currentProfile();
      if (existing) redirect(existing.organization_type ? '/workspace' : '/onboarding');
      return errorRedirect('Start a demo account to explore this preview.');
    }
    if (!name || name.length > 80 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return errorRedirect('Enter your name and a valid email address.');
    const profile = await beginDemoSignup(name, email, method);
    redirect(profile.organization_type ? '/workspace' : '/onboarding');
  }

  const client = await supabase();
  if (!client) return errorRedirect('Account sign-in is unavailable.');
  if (!email || email.length > 254 || typeof password !== 'string' || password.length < 8 || password.length > 128)
    return errorRedirect('Enter an email address and a password of 8 to 128 characters.');
  if (signup) {
    if (!name || name.length > 80) return errorRedirect('Enter a name between 1 and 80 characters.');
    const { data, error } = await client.auth.signUp({
      email, password, options: { data: { name, registration_method: method } },
    });
    if (error) return errorRedirect('Account creation failed. Check the details and try again.');
    if (!data.session) withMessage('/sign-in', 'notice', 'Check your email to confirm your account.');
  } else {
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) return errorRedirect('Sign-in failed. Check your credentials and confirm your email.');
  }
  redirect('/workspace');
}

export async function signOut() {
  if (demoMode) {
    await clearDemoSession();
  } else {
    const client = await supabase();
    if (client) {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) withMessage('/account', 'error', 'Could not log out. Please try again.');
    }
  }
  redirect(demoMode ? '/sign-in?mode=signup&notice=You+logged+out.' : '/sign-in?notice=You+logged+out.');
}

export async function submitOnboarding(form: FormData) {
  const profile = await requireAccount();
  let destination = '/workspace';
  try {
    const name = required(form, 'organizationName', 'Organization name', 100);
    const type = organizationTypes.find(item => item.value === field(form, 'organizationType'))?.value;
    const role = field(form, 'role');
    if (!type || (role !== 'organizer' && role !== 'sponsor'))
      throw new LedgerError('Choose an organization type and a platform role.');
    const result = await completeRegistration(profile, name, type, role);
    if (result.registration_method === 'stripe' && !result.stripe_account_id && !result.demo_stripe_connected)
      destination = '/payments/stripe?setup=1';
  } catch (error) { fail('/onboarding', error); }
  redirect(destination);
}

export async function linkStripe() {
  const profile = await requireProfile();
  let destination: string | null;
  try {
    destination = await beginStripeConnection(profile);
  } catch (error) { fail('/payments/stripe', error); }
  if (destination) redirect(destination);
  withMessage('/payments/stripe', 'notice', 'Sample Stripe account connected.');
}

export async function saveAccountSettings(form: FormData) {
  const profile = await requireProfile();
  try {
    const name = required(form, 'name', 'Full name', 80);
    const organizationName = required(form, 'organizationName', 'Organization name', 100);
    const type = organizationTypes.find(item => item.value === field(form, 'organizationType'))?.value;
    if (!type) throw new LedgerError('Choose an organization type.');
    await query(`update sponsor_ledger.profiles set name = $2, organization_name = $3, organization_type = $4
      where id = $1`, [profile.id, name, organizationName, type]);
  } catch (error) { fail('/account', error); }
  withMessage('/account', 'notice', 'Account settings saved.');
}

export async function publishCampaign(_: { error: string }, form: FormData): Promise<{ error: string }> {
  const profile = await requireProfile();
  let campaignId: string;
  try {
    campaignId = id(form, 'campaignId');
    await createCampaign(profile, campaignId, required(form, 'title', 'Campaign name', 100),
      required(form, 'category', 'Category', 50), required(form, 'location', 'City or region', 70),
      required(form, 'description', 'Campaign description', 1500), amount(form));
  } catch (error) {
    if (error instanceof LedgerError) return { error: error.message };
    console.error('Campaign publish failed', error instanceof Error ? error.name : 'Unknown error');
    return { error: 'Your campaign could not be published. Check your details and try again.' };
  }
  redirect('/campaigns?published=' + campaignId);
}

export async function sendProposal(form: FormData) {
  const profile = await requireProfile();
  let dealId: string;
  try {
    dealId = await proposeDeal(profile, id(form, 'campaignId'), amount(form), [
      required(form, 'milestone1', 'First milestone', 100),
      required(form, 'milestone2', 'Second milestone', 100),
      required(form, 'milestone3', 'Third milestone', 100),
    ]);
  } catch (error) { fail('/marketplace', error); }
  redirect('/deals/' + dealId);
}

export async function actOnDeal(form: FormData) {
  const profile = await requireProfile();
  const raw = field(form, 'dealId');
  const path = uuidPattern.test(raw) ? '/deals/' + raw : '/workspace';
  let checkoutUrl: string | null = null;
  try {
    const dealId = id(form, 'dealId');
    const action = field(form, 'action');
    switch (action) {
      case 'accept':
      case 'decline':
        await decideDeal(profile, dealId, action === 'accept');
        break;
      case 'submit': {
        const evidence = required(form, 'url', 'Evidence link', 2048);
        let url: URL;
        try { url = new URL(evidence); }
        catch { throw new LedgerError('Enter a valid HTTPS evidence link.'); }
        if (url.protocol !== 'https:' || url.username || url.password)
          throw new LedgerError('Enter a valid HTTPS evidence link.');
        await updateMilestone(profile, dealId, id(form, 'milestoneId'), {
          type: 'submit', url: url.href, note: required(form, 'note', 'Evidence notes', 1000),
        });
        break;
      }
      case 'approve':
        await updateMilestone(profile, dealId, id(form, 'milestoneId'), { type: 'approve' });
        break;
      case 'requestChanges':
        await updateMilestone(profile, dealId, id(form, 'milestoneId'), {
          type: 'requestChanges', note: required(form, 'note', 'Revision notes', 1000),
        });
        break;
      case 'pay':
        checkoutUrl = await startCheckout(profile, dealId, id(form, 'milestoneId'));
        break;
      default:
        throw new LedgerError('Action unavailable.');
    }
  } catch (error) { fail(path, error); }
  redirect(checkoutUrl ?? path);
}
