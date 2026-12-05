export const demoMode = process.env.SPONSOR_LEDGER_DEMO === 'true' ||
  (!process.env.DATABASE_URL && process.env.NODE_ENV === 'development' &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL && !process.env.STRIPE_SECRET_KEY);

export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
