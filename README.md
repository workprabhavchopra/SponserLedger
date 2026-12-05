# The Event Folks

A milestone-based sponsorship marketplace for event organizers and sponsors. Organizers publish campaigns. Sponsors propose an INR budget and three deliverables at a 30/50/20 split. Organizers accept the deal and submit HTTPS evidence links. Sponsors can request changes, approve evidence, and pay approved milestones. Both sides can follow confirmed payments and deal activity.

## Run the local demo

Use Node.js 22 or newer.

```bash
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) and select **Create an account**. Use a sample name and email, select an organization type, and choose **Sponsor** to propose a deal from a sample campaign. Use the role switch inside the deal to accept it as Organizer, then submit evidence, review it as Sponsor, and open **Review test payment** to confirm or cancel a simulated payment. Repeat for all three milestones to complete the deal. To try campaign publishing, begin as Organizer and open **My campaigns → Publish a campaign**. The form previews the marketplace listing as you type. Open the account menu in the header to switch demo roles, edit account settings, or log out. Use **Milestones**, **Transactions**, and **Stripe** in the sidebar to review payment progress and sandbox setup.

Demo payments are simulated. Each browser receives an isolated demo workspace. The embedded database persists between restarts in `.sponsor-ledger-demo/` by default. Set `SPONSOR_LEDGER_DEMO=true` for a production-build demo, and use a single Node.js process with a persistent writable directory. Use a sandbox with Supabase for a hosted multi-user setup.

## Configure a hosted sandbox

1. Create a Supabase project and apply both migrations from [supabase/migrations](supabase/migrations) in filename order in the SQL Editor. If the schema already exists, apply only the onboarding migration. Set `DATABASE_URL` to a server-only PostgreSQL URL with read/write access to the `sponsor_ledger` schema and its tables and sequences. A newly migrated project can use the connection shown under **Connect**. Use a pooler URL when required by the host.
2. Copy [.env.example](.env.example) to `.env.local` for local integration testing or set the values in your host's environment settings. Set the Supabase URL and public publishable or anon key, the app's canonical URL, and the Stripe sandbox secret. Leave demo mode unset for hosted sandbox accounts. Keep the database URL and the Stripe secrets on the server.
3. In Supabase Auth, set the **Site URL** to the app URL and enable email confirmations. Use the following confirmation URL in the signup email template.

   ```text
   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}
   ```

4. In Stripe test mode, register `/api/stripe/webhook` on the app URL for `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Set `STRIPE_WEBHOOK_SECRET` to the signing secret for that endpoint. For local integration testing, use `stripe listen --events checkout.session.completed,checkout.session.async_payment_succeeded --forward-to localhost:3000/api/stripe/webhook` and use the signing secret printed by the CLI.
5. To enable **Continue with Stripe**, use the Stripe sandbox's [Connect OAuth settings](https://docs.stripe.com/connect/oauth-standard-accounts). Enable OAuth for Standard accounts, set `STRIPE_CONNECT_CLIENT_ID` to the sandbox client ID, and register the app's exact `/account/stripe/callback` URL. The signup flow confirms the user's platform email first, then connects the Stripe account. The app stores only the connected account ID.
6. Deploy with `npm run build` and `npm start` on a Node.js host. Create separate organizer and sponsor accounts and choose an organization type for each. To verify account linking, start one registration with **Continue with Stripe** and complete the sandbox authorization. Run a full deal and use Stripe's [sandbox test card](https://docs.stripe.com/testing) to confirm the payment appears in both workspaces.

The payment implementation records INR test charges in the platform's Stripe sandbox. Organizer payouts, escrow, refunds, and live payment processing are outside this MVP. The dashboard reports confirmed test charges. Linking a Stripe account does not change where test checkout charges are recorded.

```bash
npm run typecheck
npm run build
```
