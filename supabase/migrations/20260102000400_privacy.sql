-- Withdrawing companion discovery is durable. Restoring a general preference
-- must never silently opt a person back into individual events.
create function glt.withdraw_discovery() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not new.searchable or not new.companions or new.profile<'members' or new.connections<'members' then
  update public.event_members set intent=null where user_id=new.id and intent in ('companion','open');
  delete from public.connections where event_id is not null and new.id in (sender,recipient);
 end if;
 if not new.searchable or new.profile='private' or new.connections='private' then
  delete from public.connections where recipient=new.id and status='pending';
 end if;
 return new;
end $$;
create trigger withdraw_discovery after update of searchable,companions,profile,connections on public.privacy_settings
 for each row execute function glt.withdraw_discovery();

-- Only read-only approved group descriptions can be viewed anonymously.
create function public.group_catalog(start_at integer default 0) returns setof jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('name',s.name,'category',s.category,'description',s.description,'cover',s.cover,'slug',s.slug)
 from public.spaces s where kind='group' and status='active' and visibility='public'
 and (s.creator is null or glt.is_member(s.creator)) order by s.name,s.id limit 11 offset least(greatest(start_at,0),10000)
$$;
revoke all on function public.group_catalog(integer) from public;
grant execute on function public.group_catalog(integer) to anon,authenticated;

-- Entry point reserved for trusted importers of evidence-backed milestones.
-- No public schema RPC, score input, member grant or automatic award.
create function glt.recognize(member_id uuid, milestone text, source_id uuid, evidence text)
returns void language plpgsql set search_path='' as $$
begin
 perform glt.ensure(glt.is_member(member_id) and source_id is not null and length(trim(evidence)) between 5 and 300
  and milestone in ('Published a project','Volunteered','Earned a badge','Received recognition','Successful referral'));
 perform glt.activity(member_id,milestone,source_id,
  case when milestone in ('Published a project','Volunteered') then 'contribution'
  when milestone='Successful referral' then 'impact' end);
 perform glt.audit('activity.verified',milestone,source_id,evidence);
end $$;
revoke all on function glt.recognize(uuid,text,uuid,text) from public,anon,authenticated;
create unique index one_active_circle_name on public.spaces(lower(trim(name)))
 where kind='circle' and status in ('approved','active','paused');
create index user_contributions on public.contribution_ledger(beneficiary,metric);
create index event_registrations on public.event_members(event_id) where registered;
