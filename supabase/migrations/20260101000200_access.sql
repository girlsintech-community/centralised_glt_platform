create function glt.active() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.account_statuses a
 join auth.users u on u.id=a.id join auth.sessions s on s.user_id=u.id
 where a.id=auth.uid() and a.status='active' and u.email_confirmed_at is not null
 and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
 and s.id=(auth.jwt()->>'session_id')::uuid and (s.not_after is null or s.not_after>now()))
$$;
create function glt.require_member() returns uuid language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.account_statuses where id=auth.uid() for update;
 if not glt.active() then raise insufficient_privilege; end if;
 return auth.uid();
end $$;
create function glt.allowed(cap text,resource uuid default null) returns boolean language sql stable security definer set search_path='' as $$
 select glt.active() and exists(
 select 1 from public.member_roles mr join public.roles r on mr.role_id=r.id
 join public.role_permissions rp on rp.role_id=r.id join public.permissions p on p.id=rp.permission_id
 left join public.role_scopes s on mr.scope_id=s.id
 where mr.user_id=auth.uid() and p.name=cap and
 ((r.scope_kind='global' and mr.scope_id is null and resource is null)
 or (r.scope_kind=s.kind and s.resource_id=resource)))
$$;
create function glt.audit(op text,entity text,target uuid,reason text default null) returns void language sql security definer set search_path='' as $$
 insert into public.audit_logs(actor,action,target_type,target_id,reason,request_id)
 values(auth.uid(),op,entity,target,reason,left(nullif(current_setting('request.headers',true),'')::jsonb->>'x-request-id',128))
$$;
create function glt.record() returns trigger language plpgsql security definer set search_path='' as $$
declare row_data jsonb=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
 perform glt.audit(tg_table_name||'.'||lower(tg_op),tg_table_name,coalesce(row_data->>'user_id',row_data->>'id')::uuid,
 case when tg_table_name in ('member_roles','role_permissions') then concat_ws(' ',row_data->>'role_id',row_data->>'permission_id',row_data->>'scope_id')
 else coalesce(row_data->>'status',row_data->>'kind',row_data->>'name') end);
 return null;
end $$;
do $$
declare t text;
begin
 foreach t in array array['usernames','privacy_settings','location_privacy_settings','account_statuses','member_roles','roles','role_permissions','permissions','role_scopes','reports','data_requests','profiles','feature_flags','user_consents'] loop
 execute format('create trigger log_change after insert or update or delete on public.%I for each row execute function glt.record()',t);
 end loop;
 foreach t in array array['profiles','privacy_settings','location_privacy_settings','onboarding_progress'] loop
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy own_active on public.%I for select to authenticated using(id=(select auth.uid()) and (select glt.active()))',t);
 end loop;
end $$;

create function public.my_access() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('active',glt.active(),'complete',glt.active() and exists(select 1 from public.onboarding_progress where id=auth.uid()),
 'mfa',coalesce(auth.jwt()->>'aal'='aal2',false),
 'capabilities',array(select distinct p.name from public.permissions p where glt.allowed(p.name)))
$$;

create function glt.valid_name(handle text) returns boolean language sql immutable set search_path='' as $$
 select handle ~ '^[a-z0-9_.]{3,30}$' and
 translate(regexp_replace(handle,'[._]','','g'),'013457','oieast') !~ '(admin|support|security|help|girlsleadingtech|system|moderator|official|superuser|root|staff|glt|fuck|shit|bitch|nigg|slut|cunt|whore|nazi|rape)'
$$;
create function public.available(handle text) returns boolean language sql stable security definer set search_path='' as $$
 select glt.active() and glt.valid_name(lower(handle)) and not exists(select 1 from public.username_history where name=lower(handle))
$$;
create function public.save_profile(d jsonb) returns void language plpgsql security definer set search_path='' as $$
declare
 me uuid=glt.require_member();
 handle text=lower(d->>'username');
 prev public.usernames;
 loc uuid;
 pic text=d->>'photo';
begin
 if not glt.allowed('profile.edit') then raise insufficient_privilege; end if;
 select * into prev from public.usernames where user_id=me;
 if not found then
  if not d @> '{"guidelines":true,"privacy":true,"eligibility":true}' then raise exception 'consent required'; end if;
  insert into public.user_consents(user_id,kind,version,accepted) select me,k,1,true from unnest(array['guidelines','privacy','eligibility']) k;
  insert into public.privacy_settings(id) values(me);
  insert into public.location_privacy_settings(id) values(me);
  insert into public.onboarding_progress(id,checklist) values(me,array[0,1]);
 end if;
 if handle is distinct from prev.name or prev.id is null then
  if not public.available(handle) then raise exception 'unavailable'; end if;
  if prev.id is not null and (d->>'confirm' is distinct from prev.name or prev.updated_at>now()-interval '30 days') then raise exception 'change restricted'; end if;
  insert into public.username_history(user_id,name) values(me,handle);
  insert into public.usernames(user_id,name) values(me,handle) on conflict(user_id) do update set name=excluded.name;
 end if;
 if pic is not null and (split_part(pic,'/',1)<>me::text or not exists(select 1 from storage.objects where bucket_id='avatars' and name=pic)) then raise insufficient_privilege; end if;
 insert into public.locations(country,state,city) values(d->>'country',d->>'state',d->>'city')
 on conflict(country,state,city) do nothing returning id into loc;
 if loc is null then select id into loc from public.locations where country=d->>'country' and state=d->>'state' and city=d->>'city'; end if;
 insert into public.profiles(id,location_id,full_name,display_name,avatar,photo,organization,education,course,member_type,bio,goals,collaboration,mentorship)
 values(me,loc,d->>'full_name',d->>'display_name',d->>'avatar',pic,d->>'organization',d->>'education',d->>'course',d->>'member_type',d->>'bio',array(select jsonb_array_elements_text(d->'goals')),coalesce(d->>'collaboration','Undecided'),coalesce(d->>'mentorship','Undecided'))
 on conflict(id) do update set location_id=excluded.location_id,full_name=excluded.full_name,display_name=excluded.display_name,avatar=excluded.avatar,photo=excluded.photo,organization=excluded.organization,education=excluded.education,course=excluded.course,member_type=excluded.member_type,bio=excluded.bio,goals=excluded.goals,collaboration=excluded.collaboration,mentorship=excluded.mentorship;
 delete from public.profile_interests where user_id=me;
 insert into public.profile_interests(user_id,interest_id) select me,id from public.interests where name in(select jsonb_array_elements_text(d->'interests'));
 if not found then raise exception 'interest required'; end if;
end $$;

create function public.my_profile() returns jsonb language sql stable security definer set search_path='' as $$
 select to_jsonb(p) || jsonb_build_object('username',n.name,'country',l.country,'city',l.city,'state',l.state,
 'interests',array(select i.name from public.profile_interests pi join public.interests i on i.id=pi.interest_id where pi.user_id=p.id))
 from public.profiles p join public.locations l on p.location_id=l.id join public.usernames n on n.user_id=p.id where p.id=auth.uid() and glt.active()
$$;
create function public.save_privacy(d jsonb) returns void language plpgsql security definer set search_path='' as $$
declare me uuid=glt.require_member();
begin
 update public.privacy_settings set profile=(d->>'profile')::public.audience,college=(d->>'college')::public.audience,email=(d->>'email')::public.audience,phone=(d->>'phone')::public.audience,
 messages=(d->>'messages')::public.audience,connections=(d->>'connections')::public.audience,searchable=(d->>'searchable')::boolean,companions=(d->>'companions')::boolean,recruiters=(d->>'recruiters')::boolean,portfolio=(d->>'portfolio')::boolean where id=me;
 update public.location_privacy_settings set detail=d->>'detail',visibility=(d->>'visibility')::public.audience,community_map=(d->>'community_map')::boolean,recommendations=(d->>'recommendations')::boolean where id=me;
 if not found then raise insufficient_privilege; end if;
end $$;

-- Audience order is restrictive to permissive. Only an owner can simulate an audience.
create function public.view_profile(handle text,preview public.audience default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare target uuid; viewer public.audience='public'; result jsonb;
begin
 select user_id into target from public.usernames where name=lower(handle);
 if target is null then return null; end if;
 if auth.uid() is not null then
  if not glt.active() then return null; end if;
  viewer=case when glt.allowed('verified.read') then 'verified'::public.audience else 'members'::public.audience end;
  if exists(select 1 from public.relationship_restrictions where kind in ('block','hide') and ((user_id=auth.uid() and target_id=target) or (user_id=target and target_id=auth.uid()))) then return null; end if;
 end if;
 if preview is not null then
  if auth.uid() is distinct from target or preview='private' then raise insufficient_privilege; end if;
  viewer=preview;
 end if;
 select jsonb_strip_nulls(jsonb_build_object('display_name',p.display_name,'username',n.name,'bio',p.bio,'avatar',p.avatar,'photo',p.photo,
 'organization',case when pr.college>=viewer then p.organization end,
 'location',case when lp.visibility>=viewer then case lp.detail when 'city_state' then l.city||', '||l.state when 'city' then l.city when 'state' then l.state when 'country' then l.country end end,
 'interests',array(select i.name from public.profile_interests pi join public.interests i on i.id=pi.interest_id where pi.user_id=target)))
 into result from public.profiles p join public.usernames n on n.user_id=p.id join public.privacy_settings pr on pr.id=p.id join public.location_privacy_settings lp on lp.id=p.id join public.locations l on l.id=p.location_id join public.account_statuses a on a.id=p.id
 where p.id=target and p.deleted_at is null and a.status='active' and pr.profile>=viewer;
 if result ? 'photo' then perform glt.audit('avatar.access','profiles',target); end if;
 return result;
end $$;
create function public.save_checklist(items integer[]) returns void language plpgsql security definer set search_path='' as $$
declare me uuid=glt.require_member();
begin update public.onboarding_progress set checklist=items where id=me; end $$;
create function public.request_deletion() returns void language plpgsql security definer set search_path='' as $$
declare me uuid=glt.require_member();
begin
 insert into public.data_requests(user_id,kind) values(me,'delete');
 update public.account_statuses set status='deletion_requested' where id=me;
end $$;
create function glt.staff(cap text) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.jwt()->>'aal' is distinct from 'aal2' or not glt.allowed(cap) then raise insufficient_privilege; end if;
end $$;

create function public.admin_lookup(handle text) returns jsonb language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
 perform glt.staff('member.lookup');
 select user_id into target from public.usernames where name=lower(handle);
 perform glt.audit('admin.lookup','account',target);
 return (select jsonb_build_object('username',n.name,'status',a.status,'roles',array(select r.name from public.roles r join public.member_roles mr on mr.role_id=r.id where mr.user_id=a.id and mr.scope_id is null))
 from public.account_statuses a join public.usernames n on n.user_id=a.id where a.id=target);
end $$;
create function public.admin_change(handle text,op text,val text,why text,scope uuid default null) returns void language plpgsql security definer set search_path='' as $$
declare target uuid; chosen public.roles;
begin
 perform glt.staff('member.lookup');
 select user_id into target from public.usernames where name=lower(handle);
 if target is null or target=auth.uid() or why is null or length(trim(why)) not between 5 and 300 then raise insufficient_privilege; end if;
 perform 1 from public.account_statuses where id=target and status<>'deletion_requested' for update;
 if not found or exists(select 1 from public.member_roles m join public.roles r on r.id=m.role_id where m.user_id=target and r.name in ('Admin','Super Admin')) then raise insufficient_privilege; end if;
 if op='status' and val in ('active','suspended','banned') then
  perform glt.staff('status.change');
  update public.account_statuses set status=val::public.account_state where id=target;
 elsif op in ('grant','revoke') then
  perform glt.staff(case when val='Verified Member' then 'verification.change' else 'role.assign' end);
  select * into chosen from public.roles where name=val and name not in ('Member','Admin','Super Admin');
  if not found or (chosen.scope_kind='global' and scope is not null) or
   (chosen.scope_kind<>'global' and not exists(select 1 from public.role_scopes where id=scope and kind=chosen.scope_kind)) then raise insufficient_privilege; end if;
  if op='grant' then
   insert into public.member_roles(user_id,role_id,scope_id) values(target,chosen.id,scope);
  else
   delete from public.member_roles where user_id=target and role_id=chosen.id and scope_id is not distinct from scope;
   if not found then raise exception 'missing role'; end if;
  end if;
 else raise insufficient_privilege; end if;
 perform glt.audit('admin.'||op||'.'||val,'account',target,why);
end $$;
create function public.admin_open() returns void language plpgsql security definer set search_path='' as $$
begin
 perform glt.staff('member.lookup');
 perform glt.audit('admin.open','account',auth.uid());
end $$;
-- Explicit grants even on projects with legacy default privileges.
do $$
declare fn regprocedure;
begin
 for fn in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname in ('my_access','my_profile','save_profile','save_privacy','view_profile','request_deletion','save_checklist','available','admin_lookup','admin_open','admin_change') loop
  execute format('revoke all on function %s from public,anon,authenticated',fn);
  execute format('grant execute on function %s to authenticated',fn);
 end loop;
end $$;
grant execute on function public.view_profile(text,public.audience) to anon;
