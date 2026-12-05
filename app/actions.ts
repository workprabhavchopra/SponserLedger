'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { demoCookie, requireProfile, supabase, useDemoRole, uuidPattern } from '../lib/auth';
import { demoMode } from '../lib/config';
import { createCampaign, decideDeal, LedgerError, proposeDeal, updateMilestone } from '../lib/ledger';
import { MAX_PAISE, MIN_PAISE } from '../lib/milestones';
import { startCheckout } from '../lib/payments';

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
  const value = field(form, 'amount');
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(value)) throw new LedgerError('Enter an INR amount with up to two decimal places.');
  const [rupees, fraction = ''] = value.split('.');
  const paise = Number(rupees) * 100 + Number(fraction.padEnd(2, '0'));
  if (paise < MIN_PAISE || paise > MAX_PAISE) throw new LedgerError('Enter an amount from ₹1,000 to ₹9,99,999.');
  return paise;
}

function withMessage(path: string, key: 'error' | 'notice', message: string): never {
  redirect(`${path}?${key}=${encodeURIComponent(message)}`);
}

function fail(path: string, error: unknown): never {
  if (error instanceof LedgerError) withMessage(path, 'error', error.message);
  console.error('Sponsor Ledger operation failed', error instanceof Error ? error.name : 'Unknown error');
  withMessage(path, 'error', 'Something went wrong. Please try again.');
}

export async function demoSignIn(form: FormData) {
  const role = field(form, 'role');
  if (!demoMode || (role !== 'organizer' && role !== 'sponsor')) redirect('/sign-in');
  await useDemoRole(role);
  const dealId = field(form, 'dealId');
  redirect(uuidPattern.test(dealId) ? '/deals/' + dealId : '/workspace');
}

export async function authenticate(form: FormData) {
  const signup = field(form, 'intent') === 'signup';
  const path = signup ? '/sign-in?mode=signup' : '/sign-in';
  const errorRedirect = (message: string): never =>
    redirect(`${path}${signup ? '&' : '?'}error=${encodeURIComponent(message)}`);
  const client = demoMode ? null : await supabase();
  if (!client) return errorRedirect('Account sign-in is unavailable.');
  const email = field(form, 'email').toLowerCase();
  const password = form.get('password');
  if (!email || email.length > 254 || typeof password !== 'string' || password.length < 8 || password.length > 128)
    return errorRedirect('Enter an email address and a password of 8 to 128 characters.');
  if (signup) {
    const name = field(form, 'name');
    const role = field(form, 'role');
    if (!name || name.length > 80 || (role !== 'sponsor' && role !== 'organizer'))
      return errorRedirect('Enter your name and select an account type.');
    const { data, error } = await client.auth.signUp({ email, password, options: { data: { name, role } } });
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
    (await cookies()).delete(demoCookie);
  } else {
    const client = await supabase();
    if (client) await client.auth.signOut({ scope: 'local' });
  }
  redirect('/');
}

export async function publishCampaign(form: FormData) {
  const profile = await requireProfile();
  try {
    await createCampaign(profile, required(form, 'title', 'Title', 100),
      required(form, 'category', 'Category', 50), required(form, 'location', 'Location', 70),
      required(form, 'description', 'Description', 1500), amount(form));
  } catch (error) { fail('/workspace', error); }
  withMessage('/workspace', 'notice', 'Campaign published to the marketplace.');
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
