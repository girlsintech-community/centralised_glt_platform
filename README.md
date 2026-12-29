# Girls Leading Tech

A women-focused community platform. Milestone one covers identity, onboarding, profiles, privacy and limited administration. See the [architecture decision](docs/architecture.md), [database guide](docs/database.md), [release checklist](SECURITY.md) and [roadmap](docs/roadmap.md).

## Local development

Use Node.js 24, npm, Docker with Linux containers, and free ports 3000 and 54321–54324. Run in the repository root. The CLI is pinned by package-lock.json. The first start pulls several large images. Use Docker with overlay storage where possible.

```sh
npm ci
npm run db:start
npm run env:local
npm run dev
```

Visit http://localhost:3000 (use localhost so the origin matches). Local verification and recovery codes arrive at http://127.0.0.1:54324. The env helper only creates a missing .env.local from the local CLI. Keep it private. For an existing project use .env.example as a reference and configure the variables outside version control. Restart Next after changes. Never put a secret key in a NEXT_PUBLIC variable. Without a provider only the public shell is usable.

Use `npx supabase migration up --local` after pulling new migrations. Run `npx supabase stop` when finished. On a **disposable** local DB only, `npx supabase db reset --local` recreates data from scratch. Never point tests at production.

## Checks

Stop any dev server before building. Playwright starts the production server on port 3000 and uses local Mailpit, real Supabase Auth, Storage and database policies. Tests create disposable accounts and send local email. Unit tests and lint need no secrets.

```sh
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

Deploy a Node server with `npm run build` then `npm start` behind a trusted reverse proxy. Set APP_URL to the exact HTTPS origin without a trailing slash. Configure SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and server-only SUPABASE_SECRET_KEY (used solely for private avatar operations). Use a dedicated clean Supabase PostgreSQL 17 project. Review migrations, link the project via the Supabase CLI and review `npx supabase db push --dry-run` before applying through a controlled release. Do not share the public schema with an existing app.

Enable email confirmation, password minimum 12, six-digit codes with ten-minute expiry, TOTP enrollment and verification. Install supabase/templates/code.html as both confirmation and recovery email templates, configure transactional SMTP, restrict redirects and verify delivery. Optional Google login uses PKCE. Configure the provider in Supabase, allow exactly APP_URL/auth/callback and set GOOGLE_AUTH_ENABLED=true. Optional Turnstile requires TURNSTILE_SITE_KEY and the corresponding secret **in Supabase Auth settings**. Test both success and rejected challenges before launch. Do not enable a site key alone. Complete SECURITY.md before opening registration.

Start with no admins. Bootstrap per docs/database.md. No jobs, payments, matching or feed run in this release.
