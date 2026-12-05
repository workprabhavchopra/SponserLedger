import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/auth';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token_hash');
  const client = await supabase();
  if (client && token) {
    const { error } = await client.auth.verifyOtp({ token_hash: token, type: 'email' });
    if (!error) return NextResponse.redirect(new URL('/workspace', request.url));
  }
  return NextResponse.redirect(new URL('/sign-in?error=Confirmation+expired.+Please+try+again.', request.url));
}
