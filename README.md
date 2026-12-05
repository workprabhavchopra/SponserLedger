# The Event Folks

A milestone-based sponsorship marketplace for event organizers and sponsors. Organizers publish campaigns. Sponsors propose an INR budget and three deliverables at a 30/50/20 split. Organizers accept the deal and submit HTTPS evidence links. Sponsors can request changes, approve evidence, and pay approved milestones. Both sides can follow confirmed payments and deal activity.

## Run the local demo

Use Node.js 22 or newer.

```bash
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) and select **Open judge demo**. The same public path is available at `/demo` on a hosted build. It needs no account, environment variables, or external services.

In the judge demo, you can browse campaigns, publish a sample event as Organizer, propose a deal as Sponsor, and switch roles to review evidence and simulate payments. The sample sponsorship already has a milestone ready for simulated checkout. Changes stay in the browser. Organizer and sponsor views in the judge demo share that browser’s sample data.

The authenticated workspace is separate. With Supabase configured, users can manually sign in with email and password using **Sign in**. Stripe account linking is available under **Payments → Stripe**. Local development can still use an embedded database for the original account-based development demo.

## Configure a hosted sandbox

1. Create a Supabase project and apply both migrations from [supabase/migrations](supabase/migrations) in filename order in the SQL Editor. If the schema already exists, apply only the onboarding migration. Set `DATABASE_URL` to a server-only PostgreSQL URL with read/write access to the `sponsor_ledger` schema and its tables and sequences. For Netlify, use the **Transaction pooler** connection string from **Connect** in the Supabase dashboard. The application disables prepared statements for pooler compatibility.
2. Copy [.env.example](.env.example) to `.env.local` for local integration testing or set the values in your host's environment settings. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` using the project URL and publishable key from Supabase. Existing deployments can continue using `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Set `NEXT_PUBLIC_APP_URL` to the app's canonical URL and configure `STRIPE_SECRET_KEY` for sandbox payments. Leave demo mode unset for hosted sandbox accounts. Keep the database URL and the Stripe secrets on the server.
3. In Supabase Auth, set the **Site URL** to the app URL and enable email confirmations. Use the following confirmation URL in the signup email template.

   ```text
   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}
   ```

4. In Stripe test mode, register `/api/stripe/webhook` on the app URL for `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Set `STRIPE_WEBHOOK_SECRET` to the signing secret for that endpoint. For local integration testing, use `stripe listen --events checkout.session.completed,checkout.session.async_payment_succeeded --forward-to localhost:3000/api/stripe/webhook` and use the signing secret printed by the CLI.
5. To enable **Stripe account linking**, use the Stripe sandbox's [Connect OAuth settings](https://docs.stripe.com/connect/oauth-standard-accounts). Enable OAuth for Standard accounts, set `STRIPE_CONNECT_CLIENT_ID` to the sandbox client ID, and register the app's exact `/account/stripe/callback` URL. Users sign in with email and can then connect their Stripe account from the workspace. The app stores only the connected account ID.
6. Deploy with `npm run build` and `npm start` on a Node.js host. Create separate organizer and sponsor accounts and choose an organization type for each. To verify account linking, open **Payments → Stripe** from a signed-in workspace and complete the sandbox authorization. Run a full deal and use Stripe's [sandbox test card](https://docs.stripe.com/testing) to confirm the payment appears in both workspaces.

The payment implementation records INR test charges in the platform's Stripe sandbox. Organizer payouts, escrow, refunds, and live payment processing are outside this MVP. The dashboard reports confirmed test charges. Linking a Stripe account does not change where test checkout charges are recorded.

```bash
npm run typecheck
npm run build
```
