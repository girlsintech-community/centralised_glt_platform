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
 profiles ||--o{ profile_skills : plans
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
```

User devices, data requests, relationship restrictions, notifications and reports reference account UUIDs. Feature flags are off. Activity events have unique source keys for replay safety. Ledger entries separate impact from contribution. No score writes are exposed. Audit logs deliberately preserve actor and target identifiers independently of account lifetime. Provider auth.audit_log_entries and Auth logs cover sign-in, recovery, session and MFA events. Retain and monitor both trails. Admin action reasons and attribution belong in restricted systems. Request IDs aid correlation and are not trusted identities.

Anonymous read is limited to view_profile. Current active members can select only their own profile, preferences and checklist. All exposed tables deny ordinary direct mutation. All other reads and writes use checked RPCs. Circle and event permissions require an exact resource match. Verified audience membership is distinct from confirmed email. Preview never elevates a viewer on someone else's page. Public fields remain visible to signed-out visitors even if a specific account is blocked. Keep profiles private to avoid public disclosure.

## Admin provisioning

Use a trusted SQL operator under change control with separate approval. Verify the intended account UUID and identity out of band. Have the member enroll and verify an authenticator on Account first. Bind the UUID as a query parameter and check exactly one row inserted. The audit trigger records database-side changes. Retain the operator identity and reason in the change record for SQL work where auth.uid() is null.

```sql
insert into public.member_roles(user_id,role_id)
select a.id,r.id from public.account_statuses a cross join public.roles r
where a.id=$1 and r.name='Super Admin' and a.status='active'
and exists(select 1 from auth.mfa_factors f where f.user_id=a.id and f.status='verified');
```

Use the same controlled path for Admin and for revoking staff roles. Staff must complete an AAL2 challenge on Account before using Admin. Admin can look up exact handles, change member status and verify membership. Super Admin additionally assigns non-staff roles. Neither can change themselves or staff in the UI. Scope creation is operator-only until resource modules exist.

## Recovery

Before migration, capture an encrypted backup of application and identity data, record the migration version and back up Storage objects separately. Use managed PITR where available. Test restore into an isolated project, disable outbound mail, verify Auth integration, object references, role counts, grants, RLS tests and a login before switching traffic. Revoke old sessions after recovery. Prefer forward corrective migrations. On corruption freeze writes and restore the pre-migration snapshot and matching objects before switching back. Avoid destructive down scripts.

Deletion requests restrict access immediately. Operators must verify requests, revoke provider sessions, delete Storage objects, remove or anonymize personal data with an approved retention policy, and record completion. Immutable consent and activity references intentionally prevent blind cascading hard deletes. A controlled retention process is needed before operating at scale.
