# Girls Leading Tech

A women-focused community platform. Milestone two adds a personalized home, privacy-aware Connect, discussion groups, temporary Circles, events and companions, Team Finder, My Journey, Community Pulse, notifications and a safety review queue. Identity, onboarding, privacy, role scopes and the original profile editor remain shared services. See the [architecture decision](docs/architecture.md), [database guide](docs/database.md), [release checklist](SECURITY.md) and [roadmap](docs/roadmap.md).

## Public source safety

Read [Public source and private operations](docs/public-source.md) before contributing or publishing. Keep real member data and operational credentials outside Git. The three root environment examples document deployment, local development and browser testing.

## Local development

Use Node.js 24, npm, Docker with Linux containers, and free ports 3000, 3100 and 54321–54324. Run in the repository root. The CLI is pinned by package-lock.json. The first start pulls several large images. Use Docker with overlay storage where possible.

```sh
npm ci
npm run db:start
npm run env:local
npm run dev
```

Visit http://localhost:3000 (use localhost so the origin matches). Local verification and recovery codes arrive at http://127.0.0.1:54324. The env helper only creates a missing .env.local from the local CLI. Keep it private. For an existing project use .env.example as a reference and configure the variables outside version control. Restart Next after changes. Never put a secret key in a NEXT_PUBLIC variable. Without a provider only the public shell is usable.

Use `npx supabase migration up --local` after pulling new migrations. Run `npx supabase stop` when finished. On a **disposable** local DB only, `npx supabase db reset --local` recreates data from scratch. Never point tests at production.

### Exploring the community locally

A fresh local stack loads `supabase/seed.sql` with three synthetic groups and an upcoming workshop. If you already have a disposable local stack, apply outstanding migrations and run the seed against that local database only. Never use the development seed on a hosted environment. Register a synthetic account, confirm the code in Mailpit and finish onboarding. Join Web Lab to try a members-only discussion. A second browser profile helps test requests, team applications and blocking. Enable profile visibility and search before expecting a member to appear in Connect. No administrator, applicant or real member accounts are seeded.

## Checks

Stop any dev server before building. Playwright starts a separate production-mode server on localhost port 3100 and uses local Mailpit, real Supabase Auth, Storage and database policies. Tests create disposable accounts and send local email. Unit tests and lint need no secrets.

```sh
npm run check:public
npm run lint
npx prettier --check .
npm run typecheck
npm test
npm run db:test
npm run build
npx playwright install --with-deps chromium
npm run e2e
npm audit --audit-level=high
```

Use CHROMIUM_PATH for a preinstalled Chromium. Run `npm run format` before submitting changes. The CI workflow uses a clean ephemeral stack.

## Deployment

Deploy a Node server with `npm run build` then `npm start` behind a trusted reverse proxy. Set APP_URL to the exact HTTPS origin without a trailing slash. Configure SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and server-only SUPABASE_SECRET_KEY (used solely for private media operations). Use a dedicated clean Supabase PostgreSQL 17 project. Review migrations, link the project via the Supabase CLI and review `npx supabase db push --dry-run` before applying through a controlled release. Do not share the public schema with an existing app.

Enable email confirmation, password minimum 12, six-digit codes with ten-minute expiry, TOTP enrollment and verification. Install supabase/templates/code.html as both confirmation and recovery email templates, configure transactional SMTP, restrict redirects and verify delivery. For Google registration and login, follow the [Auth setup and troubleshooting guide](docs/authentication.md). Enable the Google provider in Supabase and leave GOOGLE_AUTH_ENABLED=auto. The hosted Google callback and the application callback are different URLs. Optional Turnstile requires TURNSTILE_SITE_KEY and the corresponding secret **in Supabase Auth settings**. Test both success and rejected challenges before launch. Do not enable a site key alone. Complete SECURITY.md before opening registration.

Start with no admins. Bootstrap per docs/database.md. New projects use every migration. Existing milestone-one installations apply only the four 20260102 migrations in order. Keep public release, production migration and deployment approvals separate. Jobs, recruitment, payments, AI matching and direct messaging remain outside this milestone.
