-- Community records are private by default. All mutation and projection uses
-- narrow RPC entry points. No direct grants to change membership or ownership.
insert into public.permissions(name) values ('circle.approve'),('event.publish'),('group.manage'),('safety.review');
insert into public.role_permissions(role_id,permission_id)
select r.id,p.id from public.roles r cross join public.permissions p where
(r.name in ('Admin','Super Admin') and p.name in ('circle.approve','event.publish','group.manage','safety.review'))
or (r.name='Program Manager' and p.name='circle.approve')
or (r.name='Community Moderator' and p.name='safety.review');

create table public.spaces(
 id uuid primary key default gen_random_uuid(), kind text not null check(kind in ('group','circle')),
 slug text unique not null check(slug ~ '^[a-z0-9-]{3,80}$'),
 name varchar(90) not null check(length(trim(name))>=3),
 description varchar(1400) not null check(length(trim(description))>=5),
 category varchar(60) not null check(trim(category)<>''),
 rules varchar(1200) not null check(length(trim(rules))>=5),
 cover text not null default 'violet' check(cover in ('violet','rose','blue')),
 visibility text not null check(visibility in ('public','members','private')),
 creator uuid references public.profiles,
 status text not null check(status in ('requested','review','approved','active','paused','archived','rejected')),
 check(kind='group' or visibility='private')
);
create table public.circle_proposals(
 id uuid primary key references public.spaces, purpose varchar(300) not null, audience varchar(140) not null,
 reason varchar(400) not null, expected_members int not null check(expected_members between 2 and 5000),
 days int check(days between 1 and 730), expires_at timestamptz,
 lead uuid not null references public.profiles, deputy uuid references public.profiles, program uuid,
 accepted_at timestamptz, reviewed_by uuid references public.profiles, checked_at timestamptz,
 check(lead<>deputy),check(trim(purpose)<>'' and trim(reason)<>'' and trim(audience)<>'')
);
create table public.space_members(
 id uuid primary key default gen_random_uuid(), space_id uuid not null references public.spaces,
 user_id uuid not null references public.profiles, status text not null check(status in ('pending','joined','removed')),
 moderator boolean not null default false, unique(space_id,user_id)
);
create index on public.space_members(user_id,status);
create table public.posts(
 id uuid primary key default gen_random_uuid(), author uuid not null references public.profiles,
 space_id uuid references public.spaces, body varchar(3000) not null check(trim(body)<>''),
 category text not null check(category in ('General','Question','Resource','Opportunity','Project','Event','Help Needed','Team Formation')),
 photo text unique,deleted_at timestamptz
);
create table public.post_comments(
 id uuid primary key default gen_random_uuid(), post_id uuid not null references public.posts,
 author uuid not null references public.profiles, body varchar(1000) not null check(trim(body)<>''),
 helpful boolean not null default false,deleted_at timestamptz
);
create table public.reactions(
 id uuid primary key default gen_random_uuid(),post_id uuid not null references public.posts,
 user_id uuid not null references public.profiles,unique(post_id,user_id)
);
create table public.events(
 id uuid primary key default gen_random_uuid(),owner_id uuid references public.profiles,
 title varchar(120) not null,description varchar(1800) not null,organizer varchar(100) not null,
 event_type varchar(60) not null,category varchar(60) not null,starts timestamptz not null,zone varchar(80) not null,
 mode text not null check(mode in ('online','offline','hybrid')),venue varchar(500) not null,
 city varchar(80),state varchar(80), external_url varchar(500) check(external_url ~ '^https://[^[:space:]]+$'),
 cover text not null check(cover in ('violet','rose','blue')),capacity int not null check(capacity between 1 and 100000),
 deadline timestamptz not null check(deadline<=starts),verified boolean not null default false,
 status text not null check(status in ('draft','submitted','review','approved','published','cancelled','completed','archived')),
 safety varchar(400) not null,
 check(length(trim(title))>=3 and length(trim(description))>=5 and trim(organizer)<>'' and trim(event_type)<>'' and trim(category)<>'' and trim(venue)<>'' and trim(safety)<>''),
 check(mode='online' or (coalesce(trim(city),'')<>'' and coalesce(trim(state),'')<>''))
);
create table public.event_members(
 id uuid primary key default gen_random_uuid(),event_id uuid not null references public.events,
 user_id uuid not null references public.profiles, saved boolean not null default false,registered boolean not null default false,
 attended boolean not null default false, intent text check(intent in ('interested','attending','companion','open')),
 unique(event_id,user_id)
);
create index on public.event_members(user_id,registered);
create table public.connections(
 id uuid primary key default gen_random_uuid(),sender uuid not null references public.profiles,
 recipient uuid not null references public.profiles, event_id uuid references public.events,
 status text not null default 'pending' check(status in ('pending','accepted')),check(sender<>recipient)
);
create unique index one_connection on public.connections(least(sender,recipient),greatest(sender,recipient),event_id) nulls not distinct;
create index on public.connections(recipient,status);
create index on public.connections(sender);
create table public.teams(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles,
 title varchar(120) not null,description varchar(1400) not null,project varchar(120) not null,
 skills varchar(300) not null, size int not null check(size between 2 and 100), existing int not null check(existing between 1 and size-1),
 mode text not null check(mode in ('online','offline','hybrid')),location varchar(120),deadline date not null,
 experience varchar(90) not null,contact text not null check(contact in ('Team request','In-app connection')),
 status text not null default 'open' check(status in ('open','reviewing','formed','paused','closed','archived')),
 check(length(trim(title))>=3 and length(trim(description))>=5 and trim(project)<>'' and trim(skills)<>'' and trim(experience)<>'')
);
create table public.team_applications(
 id uuid primary key default gen_random_uuid(),team_id uuid not null references public.teams,
 user_id uuid not null references public.profiles, note varchar(700) not null check(trim(note)<>''),
 status text not null default 'pending' check(status in ('pending','accepted','rejected')), unique(team_id,user_id)
);
create index on public.team_applications(user_id);
create table public.journey_shares(
 id uuid primary key references public.activity_events
);
create table public.notification_preferences(
 id uuid primary key references public.profiles,enabled boolean not null default true,reminders boolean not null default true,
 discussions boolean not null default true
);
alter table public.notifications add target uuid, add sender uuid references public.account_statuses, add dedup text unique;
alter table public.reports add object_kind text,add object_id uuid;
create index on public.reports(object_kind,object_id,status);
alter table public.contribution_ledger add verification text not null default 'pending' check(verification in ('pending','verified','reversed')),
 add reversal_of uuid references public.contribution_ledger, add reason varchar(300);
alter table public.profiles add match_details boolean not null default false;
create table public.community_limits(
 id uuid primary key default gen_random_uuid(),actor uuid not null references public.account_statuses,
 bucket text not null,period timestamptz not null,used int not null,unique(actor,bucket)
);
do $$
declare t text;
begin
 foreach t in array array['spaces','circle_proposals','space_members','posts','post_comments','reactions','events','event_members','connections','teams','team_applications','journey_shares','notification_preferences','community_limits'] loop
 execute format('alter table public.%I add created_at timestamptz not null default now(), add updated_at timestamptz not null default now(), enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('create policy rpc_only on public.%I for all to anon,authenticated using(false) with check(false)',t);
 execute format('create trigger touched before update on public.%I for each row execute function glt.touch()',t);
 end loop;
end $$;
create index on public.posts(space_id,created_at desc) where deleted_at is null;
create index on public.post_comments(post_id,created_at desc);
create index on public.events(status,starts);
create index on public.teams(status,deadline);
create index on public.spaces(kind,status,category);
create index on public.activity_events(created_at desc,kind);
create index on public.privacy_settings(profile) where searchable;
create index on public.relationship_restrictions(target_id,user_id);
create index on public.notifications(user_id,kind,target,created_at desc);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('discussion-images','discussion-images',false,1048576,array['image/webp']);

create function glt.is_member(u uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from public.account_statuses a join public.onboarding_progress o on o.id=a.id
 join public.profiles p on p.id=a.id where a.id=u and a.status='active' and p.deleted_at is null)
$$;
create function glt.peer(u uuid, hide_muted boolean default true) returns boolean language sql stable set search_path='' as $$
 select glt.is_member(u) and not exists(select from public.relationship_restrictions r
 where (r.user_id=auth.uid() and r.target_id=u and (hide_muted or r.kind<>'mute')) or
 (r.target_id=auth.uid() and r.user_id=u and r.kind in ('block','hide')))
$$;
create function glt.audience() returns public.audience language sql stable set search_path='' as $$
 select case when glt.allowed('verified.read') then 'verified'::public.audience else 'members'::public.audience end
$$;
create function glt.visible(u uuid) returns boolean language sql stable set search_path='' as $$
 select glt.peer(u) and exists(select from public.privacy_settings where id=u and profile>=glt.audience())
$$;
create function glt.handle(u uuid) returns text language sql stable set search_path='' as $$
 select name from public.usernames where user_id=u
$$;
create function glt.operator(cap text,resource uuid default null) returns boolean language sql stable set search_path='' as $$
 select coalesce(auth.jwt()->>'aal'='aal2' and glt.allowed(cap,resource),false)
$$;
create function glt.joined(s uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from public.space_members m join public.spaces g on g.id=m.space_id left join public.circle_proposals c on c.id=s
 where m.user_id=auth.uid() and m.space_id=s and m.status='joined' and g.status='active' and (c.expires_at is null or c.expires_at>now()))
$$;
create function glt.mod_space(s uuid) returns boolean language sql stable set search_path='' as $$
 select glt.joined(s) and (glt.allowed('circle.moderate',s) or exists(
 select from public.space_members m join public.spaces g on g.id=m.space_id
 where m.user_id=auth.uid() and m.space_id=s and g.kind='group' and m.moderator))
$$;
create function glt.can_post_read(pid uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from public.posts p where p.id=pid and p.deleted_at is null and glt.peer(p.author)
 and (p.space_id is null or glt.joined(p.space_id)))
$$;
create function glt.limit_action(category text,maximum int) returns void language plpgsql set search_path='' as $$
declare total int;
begin
 insert into public.community_limits as l(actor,bucket,period,used) values(auth.uid(),category,date_trunc('minute',now()),1)
 on conflict(actor,bucket) do update set used=case when l.period=excluded.period then l.used+1 else 1 end,period=excluded.period returning used into total;
 if total>maximum then raise exception 'slow_down'; end if;
end $$;

create function glt.notify(u uuid,msg text,obj uuid,sender_id uuid default null) returns void language plpgsql set search_path='' as $$
begin
 if sender_id=u or not glt.is_member(u) or exists(select from public.notification_preferences n where n.id=u and
 (not n.enabled or (msg in ('New comment','New reaction') and not n.discussions) or (msg='Event tomorrow' and not n.reminders))) or
 exists(select from public.relationship_restrictions where user_id=u and target_id=sender_id) then return; end if;
 insert into public.notifications(user_id,kind,target,sender,dedup)
 values(u,msg,obj,sender_id,concat_ws('/',u,msg,obj,case when msg='Event tomorrow' then 'once' else date_trunc('hour',now())::text end))
 on conflict(dedup) do nothing;
end $$;
create function glt.activity(u uuid,label text,obj uuid,metric text default null) returns void language plpgsql set search_path='' as $$
declare event uuid;
begin
 insert into public.activity_events(actor,kind,target_id,source_key) values(u,label,obj,concat_ws('/',u,label,obj))
 on conflict(source_key) do nothing returning id into event;
 if metric is not null and event is not null then
 insert into public.contribution_ledger(event_id,beneficiary,metric,delta,reason) values(event,u,metric,0,'Awaiting scoring policy review');
 end if;
end $$;
create function glt.join_activity() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform glt.activity(new.id,'Joined Girls Leading Tech',new.id);
 perform glt.activity(new.id,'Completed onboarding',new.id);
 return new;
end $$;
create trigger joined_activity after insert on public.onboarding_progress for each row execute function glt.join_activity();
insert into public.activity_events(actor,kind,target_id,source_key,created_at)
select o.id,k,o.id,concat_ws('/',o.id,k,o.id),case when k='Completed onboarding' then o.completed_at else a.created_at end
from public.onboarding_progress o join public.account_statuses a on a.id=o.id
cross join unnest(array['Joined Girls Leading Tech','Completed onboarding']) k on conflict(source_key) do nothing;
