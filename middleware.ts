import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { demoMode, supabaseKey, supabaseUrl } from './lib/config';

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (demoMode || !supabaseUrl || !supabaseKey) return response;
  const client = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (items: { name: string; value: string; options: CookieOptions }[]) => {
        items.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        response.headers.set('Cache-Control', 'private, no-store');
      },
    },
  });
  await client.auth.getUser();
  return response;
}

export const config = { matcher: ['/workspace/:path*', '/payments/:path*', '/campaigns/:path*', '/sponsorships/:path*', '/marketplace/:path*', '/deals/:path*', '/sign-in', '/onboarding', '/account/:path*'] };
