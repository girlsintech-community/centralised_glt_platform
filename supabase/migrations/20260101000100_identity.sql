create schema glt;
revoke all on schema glt from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon,authenticated;
alter default privileges in schema public revoke execute on functions from anon,authenticated,public;

create type public.audience as enum ('private','verified','members','public');
create type public.account_state as enum ('active','suspended','banned','deletion_requested');
create table public.account_statuses(
 id uuid primary key references auth.users(id) on delete cascade,
 status public.account_state not null default 'active'
);
create function glt.register() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.account_statuses(id) values(new.id);
 return new;
end $$;
create trigger glt_register after insert on auth.users for each row execute function glt.register();
insert into public.account_statuses(id) select id from auth.users;

create table public.roles(id uuid primary key default gen_random_uuid(),name text unique not null,scope_kind text not null default 'global' check(scope_kind in ('global','circle','event','program')));
insert into public.roles(name) values ('Member'),('Verified Member'),('Community Moderator'),('Volunteer Coordinator'),('Recruiter'),('Mentor'),('Speaker/Judge'),('Analyst'),('Support Staff'),('Admin'),('Super Admin');
insert into public.roles(name,scope_kind) values ('Circle Lead','circle'),('Circle Co-Moderator','circle'),('Event Manager','event'),('Program Manager','program');
create table public.permissions(id uuid primary key default gen_random_uuid(),name text unique not null);
create table public.role_permissions(id uuid primary key default gen_random_uuid(),role_id uuid not null references public.roles,permission_id uuid not null references public.permissions,unique(role_id,permission_id));
with mapping(role_name,capability) as (values
 ('Member','profile.edit'),('Verified Member','verified.read'),('Circle Lead','circle.manage'),('Circle Lead','circle.moderate'),('Circle Co-Moderator','circle.moderate'),('Community Moderator','report.review'),('Event Manager','event.manage'),('Program Manager','program.manage'),('Volunteer Coordinator','volunteer.manage'),('Recruiter','job.draft'),('Mentor','mentorship.offer'),('Speaker/Judge','expert.offer'),('Analyst','aggregate.read'),('Support Staff','ticket.review'),
 ('Admin','member.lookup'),('Admin','status.change'),('Admin','verification.change'),
 ('Super Admin','member.lookup'),('Super Admin','status.change'),('Super Admin','verification.change'),('Super Admin','role.assign'),('Super Admin','audit.read')
), caps as (insert into public.permissions(name) select distinct capability from mapping returning *)
insert into public.role_permissions(role_id,permission_id) select r.id,c.id from mapping m join public.roles r on r.name=m.role_name join caps c on c.name=m.capability;
create table public.role_scopes(id uuid primary key default gen_random_uuid(),kind text not null check(kind in ('circle','event','program')),resource_id uuid not null,unique(kind,resource_id));
create table public.member_roles(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.account_statuses on delete cascade,role_id uuid not null references public.roles,scope_id uuid references public.role_scopes on delete cascade,unique nulls not distinct(user_id,role_id,scope_id));
insert into public.member_roles(user_id,role_id) select a.id,r.id from public.account_statuses a,public.roles r where r.name='Member';
create function glt.base_role() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.member_roles(user_id,role_id) select new.id,id from public.roles where name='Member';
 return new;
end $$;
create trigger base_role after insert on public.account_statuses for each row execute function glt.base_role();

create table public.locations(
 id uuid primary key default gen_random_uuid(), country text not null check(length(trim(country)) between 1 and 80),
 state text not null check(length(trim(state)) between 1 and 80),city text not null check(length(trim(city)) between 1 and 80),
 unique(country,state,city)
);
create table public.profiles(
 id uuid primary key references public.account_statuses on delete cascade,
 full_name text not null check(length(trim(full_name)) between 1 and 100),
 display_name text not null check(length(trim(display_name)) between 1 and 64),
 avatar text not null check(avatar in ('heart','star','flower','planet')),
 photo text,location_id uuid not null references public.locations,
 organization text not null check(length(trim(organization)) between 1 and 120),
 education text not null check(length(trim(education)) between 1 and 80),course varchar(100),
 member_type text not null check(member_type in ('Student','Professional','Career changer','Founder','Other')),
 bio text not null check(length(trim(bio)) between 1 and 240),detailed_bio varchar(2500),
 goals text[] not null check(cardinality(goals) between 1 and 12 and goals <@ array['Find friends and community','Find hackathon teammates','Find project collaborators','Find event companions','Learn new skills','Find a mentor','Mentor others','Discover events','Showcase projects','Find opportunities','Volunteer','Speak, judge or appear on podcasts']),
 collaboration text not null default 'Undecided' check(collaboration in ('Undecided','Projects','Hackathons','Both','Unavailable')),
 mentorship text not null default 'Undecided' check(mentorship in ('Undecided','Seeking','Offering','Both','Unavailable')),
 languages text[] not null default '{}',availability text[],event_preferences text[],career_stage text,deleted_at timestamptz
);
create index on public.profiles(location_id);
create index on public.profiles using gin(goals);
create table public.interests(id uuid primary key default gen_random_uuid(),name text not null unique);
insert into public.interests(name) values('Web development'),('AI & ML'),('Design'),('Data science'),('Cybersecurity'),('Mobile'),('Open source'),('Cloud'),('Robotics'),('Product'),('Leadership'),('Entrepreneurship');
create table public.profile_interests(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles on delete cascade,interest_id uuid not null references public.interests,unique(user_id,interest_id));
create index on public.profile_interests(interest_id,user_id);

create table public.username_history(id uuid primary key default gen_random_uuid(),user_id uuid references public.account_statuses on delete set null,name text not null unique);
create table public.usernames(id uuid primary key default gen_random_uuid(),user_id uuid unique not null references public.account_statuses on delete cascade,name text unique not null check(name ~ '^[a-z0-9_.]{3,30}$'));
create table public.privacy_settings(
 id uuid primary key references public.account_statuses on delete cascade,
 profile public.audience not null default 'private',college public.audience not null default 'private',
 email public.audience not null default 'private' check(email <> 'public'),
 phone public.audience not null default 'private' check(phone <> 'public'),
 messages public.audience not null default 'private' check(messages <> 'public'),
 connections public.audience not null default 'private' check(connections <> 'public'),
 searchable boolean not null default false,companions boolean not null default false,
 recruiters boolean not null default false,portfolio boolean not null default false
);
create table public.location_privacy_settings(
 id uuid primary key references public.account_statuses on delete cascade,
 visibility public.audience not null default 'private',detail text not null default 'hidden' check(detail in ('hidden','city_state','city','state','country')),
 community_map boolean not null default false,recommendations boolean not null default false
);
create table public.user_consents(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.account_statuses on delete cascade,kind text not null check(kind in ('guidelines','privacy','eligibility')),version integer not null,accepted boolean not null);
create index on public.user_consents(user_id,kind,version);
create table public.onboarding_progress(id uuid primary key references public.account_statuses on delete cascade,completed_at timestamptz not null default now(),checklist integer[] not null default '{}' check(cardinality(checklist)<=6 and checklist <@ array[0,1,2,3,4,5]));
create table public.relationship_restrictions(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.account_statuses on delete cascade,target_id uuid not null references public.account_statuses on delete cascade,kind text not null check(kind in ('block','mute','hide')),check(user_id<>target_id),unique(user_id,target_id,kind));
create table public.data_requests(id uuid primary key default gen_random_uuid(),user_id uuid references public.account_statuses on delete set null,kind text not null check(kind in ('delete','export')),status text not null default 'pending' check(status in ('pending','completed','cancelled')));
create table public.user_devices(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.account_statuses on delete cascade,platform text not null,revoked_at timestamptz);
create index on public.user_devices(user_id);
-- Supabase auth.sessions owns session metadata.
create table public.audit_logs(id uuid primary key default gen_random_uuid(),actor uuid,action text not null,target_type text not null,target_id uuid,reason varchar(300),request_id varchar(128));
create index on public.audit_logs(target_id);
create table public.activity_events(id uuid primary key default gen_random_uuid(),actor uuid references public.account_statuses,kind text not null,target_id uuid,source_key text unique not null);
create table public.contribution_ledger(id uuid primary key default gen_random_uuid(),event_id uuid not null references public.activity_events,beneficiary uuid not null references public.account_statuses,metric text not null check(metric in ('impact','contribution')),delta integer not null,unique(event_id,beneficiary,metric));
create table public.notifications(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.account_statuses on delete cascade,kind text not null,read_at timestamptz);
create table public.reports(id uuid primary key default gen_random_uuid(),reporter uuid references public.account_statuses on delete set null,subject uuid references public.account_statuses on delete set null,reason varchar(1000) not null,status text not null default 'open' check(status in ('open','reviewing','resolved')));
create table public.feature_flags(id uuid primary key default gen_random_uuid(),name text unique not null,enabled boolean not null default false);
insert into public.feature_flags(name) values('jobs'),('recruitment'),('feed'),('events'),('circles'),('matching'),('portfolio');
create table public.skills(id uuid primary key default gen_random_uuid(),name text unique not null);
create table public.profile_skills(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles on delete cascade,skill_id uuid not null references public.skills,unique(user_id,skill_id));

create function glt.touch() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now(); return new; end $$;
create function glt.immutable() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'append only'; end $$;
do $$
declare t text;
begin
 for t in select tablename from pg_tables where schemaname='public' loop
  execute format('alter table public.%I add created_at timestamptz not null default now(), add updated_at timestamptz not null default now(), enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('create policy anonymous_denied on public.%I for all to anon using(false) with check(false)',t);
  execute format('create policy no_direct_mutation on public.%I for all to authenticated using(false) with check(false)',t);
  if t in ('audit_logs','activity_events','contribution_ledger','user_consents') then
   execute format('create trigger immutable before update or delete on public.%I for each row execute function glt.immutable()',t);
  else
   execute format('create trigger touched before update on public.%I for each row execute function glt.touch()',t);
  end if;
 end loop;
end $$;
create index on public.audit_logs(created_at desc);
create index on public.activity_events(actor,created_at desc);
create index on public.notifications(user_id,created_at desc);
create index on public.reports(status,created_at);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('avatars','avatars',false,524288,array['image/webp']);
