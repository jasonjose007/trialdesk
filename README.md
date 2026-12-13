# TrialDesk

A mobile-first trial booking app for independent gyms. Visitors can reserve a free session in a few taps. Staff get a daily schedule where they can track attendance and follow up with visitors.

**[Try Forge Athletics](https://trialdesk-iota.vercel.app/forge)** · **[Try Peak Fitness](https://trialdesk-iota.vercel.app/peak)** · [Setup and deployment](docs/setup.md)

Both gyms are fictional. Use a made-up name in the live demo. No phone number, email or payment is required.

![Forge Athletics booking page with a date picker and available trial times](docs/booking.png)

## What happens when two people book the last spot?

The schedule can change between selecting a time and submitting the form. TrialDesk makes the final capacity decision inside PostgreSQL. The [reservation function](supabase/migrations/20261214000000_trialdesk.sql) starts with a conditional update.

```sql
update public.slots set remaining = remaining - 1
where gym = p_gym and id = p_slot
  and remaining > 0 and starts > clock_timestamp();
```

If two requests arrive together, PostgreSQL serializes their updates to that row. Once the first booking commits, the second update finds no remaining capacity. The visitor gets a chance to choose another time. The booking insert runs in the same transaction, so a failed insert releases the spot.

The [end-to-end test](tests/run.mjs) sends two requests concurrently and checks for exactly one success and one HTTP 409 response.

## One dashboard per gym

Staff sign in with Supabase Auth, select a date and mark each trial **Booked**, **Attended**, **No-show** or **Follow-up**. All times use Asia/Kolkata. The screenshot uses fictional records so you can explore the staff view without a shared login.

![Staff schedule showing daily totals, booking references and attendance controls](docs/schedule.png)

Both gyms share a database. A staff member’s authenticated user ID determines which gym they can access. PostgreSQL row-level security checks that relationship on reads and updates. Staff can update only the status column.

The public availability query returns slot IDs, start times and remaining capacity. Visitor names and booking references stay out of the public schedule.

## Explore the implementation

| Area | Code | Design choice |
| --- | --- | --- |
| Mobile interface | [React booking flow](app/book.tsx) | Group times by day and time of day, refresh availability and handle a lost slot |
| Server | [Next.js route handler](app/api/route.ts) | Validate input in TypeScript, keep keys server-side and store the staff token in an HttpOnly cookie |
| Data model | [SQL migration](supabase/migrations/20261214000000_trialdesk.sql) | Use separate permissions for public availability, reservations and staff access |
| Local development | [Supabase configuration](supabase/config.jsonc) · [setup script](scripts/local.mjs) | Run Postgres, Auth, PostgREST and the API gateway locally with Docker |
| Testing | [Playwright workflow](tests/run.mjs) · [Supabase checks](tests/supabase.mjs) | Follow a mobile booking into the desktop dashboard, reload to verify persistence and test access directly through PostgREST |

## Run locally

With Node.js 24 and Docker Desktop running, clone this repository and run the following commands from its root.

```sh
npm ci
npm run local:setup
npm run dev
```

Open [Forge Athletics](http://localhost:3000/forge) and book a session. In the [staff portal](http://localhost:3000/staff), sign in as `forge@example.test` using the generated `TRIAL_PASS_0` in `.env.staff`. Find the reference, change the status and refresh. Sign out and repeat with `peak@example.test` and `TRIAL_PASS_1` to check gym isolation.

For a quick demo without Docker, run `npm run demo` after installing dependencies. This mode uses disposable embedded PostgreSQL and local authentication. It prints temporary credentials in the terminal.

## Verify the app

With the local Supabase stack running and Chrome installed, stop the development server and run the checks below.

```sh
npm run lint
npm run check
npm run build
npm test
npm run test:supabase
```

The [setup guide](docs/setup.md) covers the test environments, hosted Supabase, Vercel deployment and a 60-second walkthrough. The live site is a demo with a finite schedule. Before using it for a real gym, add booking abuse controls and recurring slot management.
