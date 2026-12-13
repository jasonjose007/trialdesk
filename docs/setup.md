# TrialDesk setup and deployment

Next.js App Router, TypeScript, Supabase Postgres and email/password Auth. The two fictional gyms are [Forge Athletics](http://127.0.0.1:3000/forge) and [Peak Fitness](http://127.0.0.1:3000/peak). The home page opens Forge. [Staff portal](http://127.0.0.1:3000/staff).

## Quick local demo

Use Node 24 and npm. From this directory run

```sh
npm ci
npm run demo
```

Open http://127.0.0.1:3000. Keep the terminal private. It prints two random staff passwords for forge@example.test and peak@example.test. Use Ctrl+C to stop. Each launch creates fresh disposable Postgres data. Ports 3000 and 55436 must be free. Allow the embedded-postgres platform package install scripts.

This loopback-only mode uses real Postgres, the migration, grants and RLS. It supplies auth.uid() from a transaction-local claim and uses signed one-hour local cookies in place of Supabase Auth. The launcher holds a database owner connection and sets the appropriate role for each request. Never expose this launcher or its environment publicly. Vercel disables this adapter.

## Docker with Supabase Auth and Postgres

Open Docker Desktop in Linux container mode and use a fresh terminal with Node 24. From the project directory run

```sh
npm ci
npm run local:setup
npm run build
npm run test:supabase
npm run dev
```

The project CLI starts Postgres, Auth, PostgREST and the API gateway, applies migrations and seeds on first start, then prepares .env.local and .env.staff for this machine. Open http://localhost:3000. Read .env.staff privately. TRIAL_PASS_0 belongs to forge@example.test and TRIAL_PASS_1 belongs to peak@example.test. Keep both files private. The setup refuses to overwrite different .env.local contents. Use npx supabase stop to stop the local stack. Re-run npm run local:setup to start it again. The test uses real local services, consumes demo slots and adds fictional bookings. Use an isolated demo database. To test the embedded alternative separately run npm test.

## Hosted Supabase

Use a dedicated demo project. Run npx supabase login and npx supabase projects list to identify the existing TrialDesk project. Link with npx supabase link --project-ref YOUR_REFERENCE. Review npx supabase db push --remote --dry-run and check for pre-existing tables before applying anything. On an empty project run npx supabase db push --remote --include-seed. Disable public signup in Auth settings. Keep the public schema available to the Data API.
1. In a separate checkout for hosted testing, copy .env.example to .env.local. Set SUPABASE_URL to the project API URL, SUPABASE_ANON_KEY to the anon key and SUPABASE_SERVICE_ROLE_KEY to the service_role key. Use the hosted dashboard for hosted keys. All three are server variables. Never add NEXT_PUBLIC_ prefixes.
2. Run `npm run seed` once to create two confirmed Auth accounts and map their IDs to gyms. Store the printed passwords privately. Existing accounts are never reassigned. If mapping fails after account creation, use the SQL Editor to insert that user's UUID and gym slug into public.staff after verifying ownership.
3. Run `npm run dev` and open http://localhost:3000. For a production preview run `npm run build` then `npm start`. Sessions expire after at most one hour. Sign in again to resume.
4. Repeat seed.sql periodically to extend the next 21 calendar days. It leaves existing availability untouched. Demo visitors use made-up names only. The form rejects digits and email addresses but cannot detect whether a name is real.

## Switch between local and hosted

Use npm run start:hosted after building to serve on http://127.0.0.1:3001 using .env.hosted with the three variables in .env.example. Docker is optional in this mode. Keep .env.local for Docker. Hosted staff use forge@example.test and peak@example.test with separate private passwords in .env.hosted-staff (TRIAL_PASS_0 and TRIAL_PASS_1 respectively). Local credentials and hosted credentials differ. All private files are excluded from the source archive.

For an isolated hosted demo only, run `node --env-file=.env.hosted --env-file=.env.hosted-staff tests/supabase.mjs PROJECT_REF` after building. This writes fictional bookings and attendance to the named project.

## Deploy on Vercel

Use hosted Supabase from the previous section. Push the project directory as the repo root, excluding .env.local, node_modules and .next. Import into Vercel with the Next.js preset, Node 24 and the package build script. Set the same three variables for production and deploy. Use a separate test database for previews or keep previews private. Never set TRIAL_DB or TRIAL_PASS_* there. No paid add-ons are required for a personal demo on free tiers.

Share only /forge and /peak with visitors. Staff credentials stay with the operator. Use a disposable project. Public submissions can consume all slots. Add abuse controls before broader use. No email, phone, payment or messaging integration.

## How access works

The server uses the anon RPC for future availability and the service role solely for the validated reserve RPC during runtime. The conditional UPDATE locks the matching slot and rechecks remaining capacity after contention. The insert is in the same transaction, so failure rolls back the decrement. The displayed reference is the first 12 characters of the UUID. Updates use the complete UUID. Staff requests use the staff access token in an HttpOnly cookie and RLS restricts both reads and status changes through visible slots. All times use Asia/Kolkata. Availability refreshes every 30 seconds and booking rechecks time and capacity.

## Verification

```sh
npm run lint
npm run check
npm run build
npm test
```

Tests require a production build, Google Chrome, and free ports 3137 and 55437. For another browser channel set BROWSER_CHANNEL, e.g. msedge. Expected permission-denied database logs are negative tests. The suite starts isolated local Postgres and checks anonymous grants, validation, a concurrent one-seat race, gym isolation, mobile booking, desktop reference lookup and attendance persistence. It does not exercise hosted Auth or PostgREST. Repeat the walkthrough against Supabase to verify those connections.

## 60-second walkthrough

- **0–15s** Open /forge on a phone. Pick today's next available time in IST, or tomorrow if today is over.
- **15–25s** Continue, enter Sunny Fox, confirm and save the reference.
- **25–40s** Open /staff on desktop. Sign in privately as Forge staff. Match the date and reference, then change Booked to Attended.
- **40–50s** Refresh to show the saved status. Sign out.
- **50–60s** Sign in as Peak staff. Check the same date to show that Forge's visitor is absent.

Gym photography from Unsplash [Forge](https://images.unsplash.com/photo-1534438327276-14e5300c3a48) and [Peak](https://images.unsplash.com/photo-1571902943202-507ec2618e8f).



