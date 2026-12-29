# Release security checklist

Report vulnerabilities privately to project maintainers. Do not include real member information or credentials in issues, recordings or logs.

## Source publication

Follow the [publication checklist](docs/public-source.md) before sharing source or changing visibility. In particular, review historical attribution, binary assets, CI artifacts and hosted collaboration history. Keep audit reports in private systems.

## Required before public traffic

- [ ] Use separate local, staging and production projects. Review migrations, RLS tests, API schema grants and bucket policies. Expose only public RPCs, never glt or auth. Never use a service key for user queries. Rotate leaked keys, invalidate sessions and review access logs.
- [ ] Enable confirmation, secure password changes, leaked-password checks, short token lifetime, refresh rotation, SMTP domain authentication, TOTP and an approved staff recovery process. Test recovery and Google redirects on staging. Keep MFA factors under independent staff identity review.
- [ ] At Cloudflare use proxied DNS, strict origin TLS, authenticated origin access, managed WAF and bot rules. Forward the canonical Host, strip untrusted forwarding headers and deny mismatched Origins. No wildcard credentialed CORS. Enforce Supabase Auth limits and Turnstile at the provider as well as edge limits. Direct provider endpoints do not traverse the Next proxy. Apply API gateway restrictions or a database pre-request quota to bound direct username, profile, storage and admin traffic. Test abuse controls and monitor false positives.
- [ ] Rate limit by route, client and verified account where possible. Start conservatively, measure legitimate bursts and tune. Monitor 401/403/429s, login anomalies, account changes, admin reads and repeated username probes. Protect the email budget when many requests originate at one server IP.
- [ ] Cache only versioned public assets at the edge. Bypass HTML, RSC, cookies, Set-Cookie, Auth, API and Storage responses. Verify CSP nonces, HSTS, frame denial, Referrer-Policy, cookie flags, origin checks, redirects, logout everywhere and offline behavior on real devices. Do not enable Cloudflare script rewriting.
- [ ] Run dependency scans, keyboard and screen-reader checks, a penetration test, a load test and an isolated restore drill. Review backup coverage and document RTO, RPO and incident contacts. For multiple Next replicas share a deployment-specific server action encryption key through secret management.
- [ ] Forward sanitized application errors, provider Auth events and database audit records to access-controlled monitoring with retention and integrity protection. Do not log request bodies, credentials, OTPs, signed URLs or private fields. A DB owner can alter local logs. Record denied attempts at the gateway, since rejected transactions roll back database triggers.
- [ ] Review eligibility, safeguarding for minors, community rules, moderation escalation, accessibility, regional privacy law, consent versioning, retention periods and deletion/export procedures with responsible staff. Publish contact and appeal channels and a reviewed privacy notice before inviting real members. Screen name rules need ongoing multilingual review.
- [ ] Validate private image decoding and signed expiry. Configure storage limits and reconcile orphaned uploads after interrupted requests. Signed URLs are bearer links valid until expiry. No other file types are supported.

## Community checks

- [ ] Test ordinary, blocked, muted, suspended and scoped staff sessions directly against the RPCs. Exercise concurrent registrations, join requests, report decisions and team acceptances. Verify expired Circles, withdrawn companion discovery and disabled notifications with synthetic accounts.
- [ ] Test operator MFA, exact scope assignment, moderator conflicts, emergency role revocation and safety escalation. Review signed media access during investigations. Protect report reasons, review logs, application notes and activity references with restricted access and approved retention.
- [ ] Strip query strings from logs and analytics. Queries can include filters, handles, IDs and OAuth codes. Redact profile paths and object identifiers. Never collect private form contents or third-party session recordings.
- [ ] Configure edge and provider limits alongside database command limits. Review the daily upload budget, deletion of abandoned or soft-deleted objects and abuse of failed requests. Use isolated disposable local data for browser tests. Prevent seed execution and test signup automation on hosted projects.
