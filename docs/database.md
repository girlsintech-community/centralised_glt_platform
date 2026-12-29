# Database guide

All app tables use UUID keys, timestamptz and RLS. Supabase stores instant timestamps in UTC. New tables must explicitly opt into exposure. Apply migrations in filename order to an empty project with Supabase Auth and Storage installed.

```mermaid
erDiagram
 auth_users ||--o{ auth_sessions : authenticates
 auth_users ||--|| account_statuses : provisions
 account_statuses ||--o| profiles : completes
 profiles }o--|| locations : shares
 profiles ||--o{ profile_interests : joins
 profile_interests }o--|| interests : selects
 profiles ||--o{ profile_skills : selects
 profile_skills }o--|| skills : selects
 account_statuses ||--o| usernames : claims
 account_statuses ||--o{ username_history : reserves
 account_statuses ||--o| onboarding_progress : tracks
 account_statuses ||--o| privacy_settings : controls
 account_statuses ||--o| location_privacy_settings : restricts
 account_statuses ||--o{ user_consents : accepts
 account_statuses ||--o{ member_roles : holds
 member_roles }o--|| roles : grants
 member_roles }o--o| role_scopes : limits
 roles ||--o{ role_permissions : allows
 role_permissions }o--|| permissions : names
 activity_events ||--o{ contribution_ledger : explains
 activity_events ||--o| journey_shares : publishes
 profiles ||--o{ space_members : joins
 spaces ||--o{ space_members : includes
 spaces ||--o| circle_proposals : governs
 spaces o|--o{ posts : limits
 profiles ||--o{ posts : writes
 posts ||--o{ post_comments : receives
 posts ||--o{ reactions : receives
 profiles ||--o{ connections : requests
 events o|--o{ connections : scopes
 events ||--o{ event_members : registers
 profiles ||--o{ event_members : attends
 teams ||--o{ team_applications : receives
 profiles ||--o{ team_applications : submits
 profiles ||--o| notification_preferences : configures
 account_statuses ||--o{ notifications : receives
 account_statuses ||--o{ reports : submits
 account_statuses ||--o{ community_limits : consumes
```

User devices, data requests, relationship restrictions, notifications and reports reference account UUIDs. Feed, Circles, matching and events are marked enabled. Jobs, recruitment and portfolio are disabled. These flags describe rollout state. Access checks remain independent of flags. Activity events have unique source keys for replay safety. Ledger entries separate impact from contribution. No score writes are exposed. Audit logs deliberately preserve actor and target identifiers independently of account lifetime. Provider auth.audit_log_entries and Auth logs cover sign-in, recovery, session and MFA events. Retain and monitor both trails. Admin action reasons and attribution belong in restricted systems. Request IDs aid correlation and are not trusted identities.

Anonymous reads are limited to the audience-filtered profile, explicitly shared Journey types and months on public profiles, and the public group catalog. Current active members can select only their own profile, preferences and checklist. All exposed tables deny ordinary direct mutation. All other reads and writes use checked RPCs. Circle and event permissions require an exact resource match. Verified audience membership is distinct from confirmed email. Preview never elevates a viewer on someone else's page. Public fields remain visible to signed-out visitors even if a specific account is blocked. Keep profiles private to avoid public disclosure.

## Admin provisioning

Use a trusted SQL operator under change control with separate approval. Verify the intended account UUID and identity out of band. Have the member enroll and verify an authenticator on Account first. Bind the UUID as a query parameter and check exactly one row inserted. The audit trigger records database-side changes. Retain the operator identity and reason in the change record for SQL work where auth.uid() is null.

```sql
insert into public.member_roles(user_id,role_id)
select a.id,r.id from public.account_statuses a cross join public.roles r
where a.id=$1 and r.name='Super Admin' and a.status='active'
and exists(select 1 from auth.mfa_factors f where f.user_id=a.id and f.status='verified');
```

Use the same controlled path for Admin and for revoking staff roles. Staff must complete an AAL2 challenge on Account before using Admin. Admin can look up exact handles, change member status and verify membership. Super Admin additionally assigns non-staff roles. Neither can change themselves or staff in the UI. Circle activation issues an exact scope and assigns the approved moderators. Archiving drops that scope and its grants. A trusted operator must provision program and event scopes against the actual resource UUID. Assign a scoped role with the resulting role_scopes.id. Scope identifiers are never general administrative permissions.

## Recovery

Before migration, capture an encrypted backup of application and identity data, record the migration version and back up Storage objects separately. Use managed PITR where available. Test restore into an isolated project, disable outbound mail, verify Auth integration, object references, role counts, grants, RLS tests and a login before switching traffic. Revoke old sessions after recovery. Prefer forward corrective migrations. On corruption freeze writes and restore the pre-migration snapshot and matching objects before switching back. Avoid destructive down scripts.

Deletion requests restrict access immediately. Operators must verify requests, revoke provider sessions, delete Storage objects, remove or anonymize personal data with an approved retention policy, and record completion. Immutable consent and activity references intentionally prevent blind cascading hard deletes. A controlled retention process is needed before operating at scale.

## Community security boundaries

The four additive migrations introduce tables, commands, read projections and follow-up privacy controls. Every new table denies direct anonymous and authenticated reads and writes. The public RPCs run with a pinned search path. Only trusted operators may change helper functions or grants. Never expose the private glt schema through the Data API.

- **Directory** returns eligible, searchable profile fields after checking the viewer's audience, restrictions, location granularity, college and optional matching consent. Filtering runs against these projections. Candidate IDs, private contact details, and unshared location fields are excluded. Each connection is unique for an unordered pair and optional event.
- **Spaces** use active, joined membership to read posts and comments. Only group moderators or matching Circle roles can manage members. Private spaces expose directory descriptions to members so they may request access. Circle proposals, reasons and review data have a narrower audience. A lead accepts guidelines before approval. At 25 members a co-moderator is required. Exact duplicate active Circle names are prevented by a unique index. Reviewers attest to checking broader overlap. A temporary Circle loses discussion access on expiry even before archival.
- **Staff** need a live AAL2 session for private review. Admins and Super Admins can manage groups, approve Circles, publish events and review reports. Program Managers approve only Circles in their assigned program. Event Managers confirm attendance only for assigned events. Community Moderators can review reported material. Neither the reporter nor the subject can resolve their own report.
- **Events** store UTC instants and the submitted time zone. Ordinary visitors to the member directory cannot see a venue until registered. External registration remains the organizer's responsibility. Companion discovery requires a searchable member-visible profile, connection requests, global companion consent and explicit event intent. Opting out clears discovery intent and event connections.
- **Teams** protect individual applications. Acceptance checks owner, status and capacity in the same transaction. Only the owner and accepted applicants see the roster. The application message is never part of the team listing.
- **Activity** uses an immutable source key per actor, activity and object. The internal glt.recognize function accepts a trusted record of a project publication, volunteering, badge, recognition or referral with a source UUID and evidence reference. No user RPC can invoke it. Ledger entries join to the source event and start at zero pending policy review. Reversals must be new compensating rows with a reversal reference. Activity sharing is separate, reversible and opt-in. Pulse uses a seven-day window and requires five distinct active contributors per displayed category. It omits private discussions, names and locations.
- **Notifications** deduplicate by recipient, type, target and hour. Opening Home or Notifications checks registered events due within 24 hours and writes at most one reminder per event. No background push or mail dispatch runs. Disabling notifications suppresses new entries.
- **Limits** count successful community commands per account per minute with an atomic upsert. Posts and uploads allow five each, comments fifteen, reactions thirty, reports five, other operations twelve each and all operations seventy combined. Rejected transactions roll back. Apply edge limits to failures, reads, direct provider requests and traffic across identities. The UI pages ten results at a time and database projections return at most 25.
