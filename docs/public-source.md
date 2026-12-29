# Public source and private operations

This repository is a source distribution. Treat every commit, PR description, issue, CI log, build attachment and release asset as permanently public.

| Public after review                                                                              | Private operational systems only                                                                                                    |
| ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Application code, schema, migrations, access policies, environment templates and synthetic tests | Environment values, operator accounts, tokens, signing material, SMTP and database credentials                                      |
| Architecture, setup, accessibility, API and contributor documentation                            | Unpublished security findings, incident reports, internal staff notes and confidential sponsor information                          |
| Licensed artwork, synthetic examples and public deployment templates                             | Member records, avatars, resumes, locations, applications, messages, reports, screenshots, moderation evidence, exports and backups |

Use a separate, access-controlled secret manager, private storage and incident tracker. Keep production datasets, database snapshots and uploads out of development machines, forks and CI. Restrict the local stack to a trusted machine. Local development keys are shared defaults. Never use them for a hosted project. Do not attach raw CLI output, HAR files, OTP mail, browser traces, signed URLs or server builds to an issue. Use generated data and reserved example email domains. Remove personal metadata and confirm redistribution rights before adding media.

## Configuration

The app reads its Supabase configuration on the server. Do not introduce client-prefixed aliases for privileged variables. The publishable key has a different role from the secret key. The secret key is only for the server's private media adapter. The Turnstile site key may be sent to the browser. The verification secret belongs in the Auth provider. Local and browser-test configurations disable Google. Hosted builds check provider availability unless explicitly disabled.

| Reference only       | How to supply working values                                                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.env.example`       | Supply the deployment origin and project-specific settings through the hosting platform's secure configuration.                                                                                   |
| `.env.local.example` | Use `npm run env:local` with a local Supabase stack to create a private `.env.local`. The helper refuses to overwrite an existing file.                                                           |
| `.env.test.example`  | Documents the test server contract. Playwright obtains local keys from the CLI in memory, sets its own loopback origin and disables external sign-in and CAPTCHA. No test secrets file is needed. |

Templates contain inert examples only. Do not edit them to configure a running service. Next.js treats environment files differently in test and production mode. The browser suite uses a production-mode build, a separate local web server on port 3100 and the same **disposable local Supabase stack** as development. Never run it against valuable data.

## Before sharing changes

1. Inspect file names with `git status --short --ignored` and `git diff --cached --name-status`. Review the staged content privately. Never force-add operational files. Confirm the Git author and committer identity is approved for publication.
2. Run `npm run check:public`. It rejects tracked paths covered by the root ignore rules and checks working and staged templates against the public examples. Ignore rules are a safety net. They do not retroactively protect tracked files or detect all sensitive content.
3. Run a local secret scanner before pushing. For Gitleaks 8.30.0 use `gitleaks git --staged --redact=100 --ignore-gitleaks-allow` and review results privately. Do not upload findings. Manually review images, documents, examples, schema changes and generated files for personal information.
4. CI checks reachable Git history with a checksum-pinned scanner, hides its output, and uses only disposable local services. Do not expose production bindings to pull requests. Require checks and enable host-side secret scanning and push protection where supported. CI runs after upload, so it cannot prevent the initial disclosure.

## Before changing repository visibility

- Review all branches, tags, commit messages, author and committer addresses, notes, old PRs, discussions, issues, wikis, release assets, Git LFS objects, Actions logs and artifacts, deployment logs and forks. Local history checks cannot assess all hosted material. Keep incident details private.
- If history contains attribution or content without permission, keep the original private. Prepare an approved source snapshot in a separate clean project, preserve necessary copyright and license notices, and use approved authorship. A source-only archive can be prepared with `git archive --format=tar HEAD` after reviewing the exact commit. Inspect its contents independently. Never upload the working directory, hidden files from a machine backup, dependencies or compiled server output.
- Removing a file in a later commit, adding it to ignore rules or using a mailmap leaves previous objects intact. Coordinate any history rewrite separately with maintainers and affected contributors.
- If exposure is suspected, pause publication, notify the security contact privately, revoke and rotate credentials first, invalidate affected links and sessions, investigate access and follow the incident response and notification process. Recheck every distribution channel before proceeding.
