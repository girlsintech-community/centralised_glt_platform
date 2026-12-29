create function glt.matches(val text,term text) returns boolean language sql immutable set search_path='' as $$
 select coalesce(term,'')='' or strpos(lower(val),lower(term))>0
$$;
create function glt.skill_list(u uuid) returns text language sql stable set search_path='' as $$
 select string_agg(s.name,', ' order by s.name) from public.profile_skills m join public.skills s on s.id=m.skill_id where m.user_id=u
$$;

-- The directory filters only fields that are visible to the caller. A match
-- on a hidden value must never change results, order or explanations.
create function glt.people(f jsonb,n int,skip int) returns setof jsonb language sql stable set search_path='' as $$
 with mine as (select * from public.profiles where id=auth.uid()),
 visible as (
 select p.id,h.name handle,p.display_name,p.avatar,p.bio,
 case when priv.college>=glt.audience() then p.organization end college,
 case when lp.visibility>=glt.audience() and lp.detail in ('city','city_state') then l.city end city,
 case when lp.visibility>=glt.audience() and lp.detail in ('state','city_state') then l.state end state,
 case when p.match_details then p.education end education,case when p.match_details then p.career_stage end stage,
 case when p.match_details then glt.skill_list(p.id) end skills,
 case when p.match_details then array_to_string(p.languages,', ') end languages,
 case when p.match_details then array_to_string(p.event_preferences,', ') end events,
 case when p.match_details then p.collaboration end collaboration,case when p.match_details then p.mentorship end mentorship,
 priv.connections>=glt.audience() connectable,
 array(select i.name from public.interests i join public.profile_interests pi on pi.interest_id=i.id where pi.user_id=p.id) interests
 from public.privacy_settings priv join public.profiles p on p.id=priv.id join public.usernames h on h.user_id=p.id
 join public.location_privacy_settings lp on lp.id=p.id join public.locations l on l.id=p.location_id
 where priv.searchable and priv.profile>=glt.audience() and p.id<>auth.uid() and glt.peer(p.id)
 ), ranked as (
 select v.*,array_remove(array[
 case when exists(select from public.profile_interests pi join public.interests i on i.id=pi.interest_id where pi.user_id=auth.uid() and i.name=any(v.interests)) then 'Shared interests' end,
 case when v.city=ml.city and v.state=ml.state then 'Same city' end,
 case when exists(select from public.event_members ev where ev.user_id=auth.uid() and ev.intent in ('companion','open')
  and glt.companions(ev.event_id,auth.uid()) and glt.companions(ev.event_id,v.id)) then 'Same event' end,
 case when v.collaboration=m.collaboration and v.collaboration not in ('Undecided','Unavailable') then 'Similar collaboration goal' end],null) why
 from visible v cross join mine m join public.locations ml on ml.id=m.location_id
 where glt.matches(v.handle||' '||v.display_name,f->>'q') and glt.matches(array_to_string(v.interests,','),f->>'interests')
 and glt.matches(v.city,f->>'city') and glt.matches(v.state,f->>'state') and glt.matches(v.college,f->>'college')
 and glt.matches(v.skills,f->>'skills') and glt.matches(v.education,f->>'education') and glt.matches(v.stage,f->>'stage')
 and glt.matches(v.events,f->>'events') and glt.matches(v.languages,f->>'languages')
 and glt.matches(v.collaboration,f->>'collaboration') and glt.matches(v.mentorship,f->>'mentorship')
 )
 select (to_jsonb(r)-'id')||jsonb_build_object('connected',exists(select from public.connections where auth.uid() in (sender,recipient) and r.id in (sender,recipient) and event_id is null))
 from ranked r order by cardinality(why) desc,handle limit n offset skip
$$;

create function glt.space_list(f jsonb,n int,skip int) returns setof jsonb language sql stable set search_path='' as $$
 select to_jsonb(g)-'creator'||jsonb_build_object(
 'creator_name',glt.handle(g.creator),'mine',g.creator=auth.uid(),'count',(select count(*) from public.space_members where space_id=g.id and status='joined'),
 'membership',m.status,'moderator',glt.mod_space(g.id),'expires',c.expires_at,
 'lead',case when c.lead=auth.uid() or glt.joined(g.id) or g.creator=auth.uid() or access.review then glt.handle(c.lead) end,
 'deputy',case when glt.joined(g.id) or g.creator=auth.uid() or access.review then glt.handle(c.deputy) end,
 'proposal',case when c.lead=auth.uid() or g.creator=auth.uid() or access.review then to_jsonb(c)-array['lead','deputy','reviewed_by','program'] end,
 'leader',c.lead=auth.uid(),'review',access.review,'accepted',c.accepted_at is not null,
 'recommended',exists(select from public.profile_interests pi join public.interests i on pi.interest_id=i.id where pi.user_id=auth.uid() and lower(i.name)=lower(g.category)))
 from public.spaces g left join public.circle_proposals c on c.id=g.id
 left join public.space_members m on m.space_id=g.id and m.user_id=auth.uid()
 cross join lateral (select g.kind='circle' and (glt.operator('circle.approve') or glt.operator('circle.approve',c.program)) review) access
 where (g.status='active' and (c.expires_at is null or c.expires_at>now()) or g.creator=auth.uid() or c.lead=auth.uid() or access.review)
 and (g.creator is null or glt.peer(g.creator) or access.review)
 and (f->>'id' is null or g.id=(f->>'id')::uuid)
 and (coalesce(f->>'kind','')='' or g.kind=f->>'kind') and glt.matches(g.name||' '||g.description,f->>'q')
 and glt.matches(g.category,f->>'category') and glt.matches(g.visibility,f->>'visibility')
 and (coalesce(f->>'mine','')='' or m.status='joined')
 and (coalesce(f->>'discover','')='' or g.status='active' and m.id is null)
 order by exists(select from public.profile_interests pi join public.interests i on pi.interest_id=i.id where pi.user_id=auth.uid() and lower(i.name)=lower(g.category)) desc,g.created_at desc,g.id
 limit n offset skip
$$;

create function glt.feed(f jsonb,n int,skip int) returns setof jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',p.id,'handle',glt.handle(p.author),'mine',p.author=auth.uid(),'category',p.category,
 'body',p.body,'photo',p.photo,'created_at',p.created_at,
 'count',(select count(*) from public.reactions where post_id=p.id and glt.peer(user_id)),
 'reacted',exists(select from public.reactions where post_id=p.id and user_id=auth.uid()),
 'comments',(select count(*) from public.post_comments where post_id=p.id and deleted_at is null and glt.peer(author)))
 from public.posts p where p.space_id is not distinct from nullif(f->>'space','')::uuid and p.deleted_at is null
 and glt.peer(p.author) and (p.space_id is null or glt.joined(p.space_id))
 and (f->>'id' is null or p.id=(f->>'id')::uuid)
 and glt.matches(p.category,f->>'category') and glt.matches(p.body,f->>'q')
 order by p.created_at desc,p.id limit n offset skip
$$;
create function glt.event_list(f jsonb,n int,skip int) returns setof jsonb language sql stable set search_path='' as $$
 select to_jsonb(e)-array['owner_id','venue']||jsonb_build_object(
 'venue',case when m.registered or e.owner_id=auth.uid() or glt.operator('event.publish') then e.venue end,
 'mine',e.owner_id=auth.uid(),'registered',m.registered,'saved',m.saved,'intent',m.intent,
 'manage',glt.operator('event.publish') or glt.operator('event.manage',e.id),
 'count',(select count(*) from public.event_members em where event_id=e.id and registered))
 from public.events e left join public.event_members m on m.event_id=e.id and m.user_id=auth.uid()
 where (e.status='published' or e.owner_id=auth.uid() or glt.operator('event.publish') or glt.operator('event.manage',e.id)
 or (m.registered and e.status in ('cancelled','completed')))
 and (e.owner_id is null or glt.peer(e.owner_id) or glt.operator('event.publish'))
 and (f->>'id' is null or e.id=(f->>'id')::uuid)
 and glt.matches(e.title||' '||e.organizer||' '||e.event_type,f->>'q') and glt.matches(e.category,f->>'category')
 and glt.matches(e.city,f->>'city') and glt.matches(e.mode,f->>'mode')
 and case f->>'tab' when 'registered' then m.registered and e.starts>now() when 'saved' then m.saved when 'mine' then e.owner_id=auth.uid()
 when 'review' then glt.operator('event.publish') and e.status in ('review','approved','submitted')
 when 'assigned' then glt.operator('event.manage',e.id) when 'all' then true else (e.status='published' and e.starts>now()) or f->>'id' is not null end
 order by e.starts,e.id limit n offset skip
$$;
create function glt.team_list(f jsonb,n int,skip int) returns setof jsonb language sql stable set search_path='' as $$
 select to_jsonb(t)-'owner_id'||jsonb_build_object('handle',glt.handle(t.owner_id),'mine',me.owner,'application',a.status,
 'count',t.existing+(select count(*) from public.team_applications where team_id=t.id and status='accepted'),
 'roster',case when me.owner or a.status='accepted' then array(select glt.handle(user_id) from public.team_applications where team_id=t.id and status='accepted' and glt.peer(user_id)) end)
 from public.teams t left join public.team_applications a on a.team_id=t.id and a.user_id=auth.uid()
 cross join lateral (select t.owner_id=auth.uid() owner) me
 where glt.peer(t.owner_id) and (t.status='open' and t.deadline>=current_date or me.owner or a.id is not null)
 and (f->>'id' is null or t.id=(f->>'id')::uuid)
 and glt.matches(t.title||' '||t.project,f->>'q') and glt.matches(t.mode,f->>'mode') and glt.matches(t.skills,f->>'skills')
 and glt.matches(t.location,f->>'location') and glt.matches(t.experience,f->>'experience')
 and case f->>'tab' when 'mine' then me.owner when 'applied' then a.id is not null when 'open' then t.status='open' and t.deadline>=current_date else true end
 order by t.created_at desc,t.id limit n offset skip
$$;

create function public.community(section text,f jsonb default '{}') returns setof jsonb language plpgsql security definer set search_path='' as $$
declare me uuid=auth.uid(); item uuid=nullif(f->>'id','')::uuid; n int=least(25,greatest(1,coalesce((f->>'limit')::int,12)));
 skip int=least(10000,greatest(0,coalesce((f->>'offset')::int,0))); rec jsonb; reminder record;
begin
 perform glt.ensure(glt.active() and glt.is_member(me) and length(f::text)<2500);
 case section
 when 'people' then return query select * from glt.people(f,n,skip);
 when 'preferences' then return query
 select jsonb_build_object('skills',glt.skill_list(me),'stage',p.career_stage,'languages',array_to_string(p.languages,','),'events',array_to_string(p.event_preferences,','),'details',p.match_details,
 'enabled',coalesce(pref.enabled,true),'reminders',coalesce(pref.reminders,true),'discussions',coalesce(pref.discussions,true),'searchable',pr.searchable and pr.profile<>'private','companions',pr.companions)
 from public.profiles p join public.privacy_settings pr on pr.id=p.id left join public.notification_preferences pref on pref.id=p.id where p.id=me;
 when 'connections' then return query
 select jsonb_build_object('id',c.id,'handle',glt.handle(x.peer_id),'status',c.status,'incoming',c.recipient=me,'event',ev.title)
 from public.connections c cross join lateral (select case when c.sender=me then c.recipient else c.sender end peer_id) x
 left join public.events ev on ev.id=c.event_id where me in (c.sender,c.recipient) and glt.peer(x.peer_id,false)
 and (c.event_id is null or glt.companions(c.event_id,me) and glt.companions(c.event_id,x.peer_id))
 order by c.created_at desc,c.id limit n offset skip;
 when 'restrictions' then return query select jsonb_build_object('id',id,'kind',kind,'handle',glt.handle(target_id))
 from public.relationship_restrictions where user_id=me order by created_at desc,id limit n offset skip;
 when 'spaces' then
  for rec in select * from glt.space_list(f,n,skip) loop
   if rec->>'review'='true' then perform glt.audit('circle.review','circle',(rec->>'id')::uuid);end if;
   return next rec;
  end loop;
 when 'members' then
  perform glt.ensure(glt.joined(item));
  if glt.mod_space(item) then perform glt.audit('membership.review','space',item);end if;
  return query select jsonb_build_object('id',case when glt.mod_space(item) then m.id end,'status',m.status,'handle',glt.handle(m.user_id),'mine',m.user_id=me,'moderator',m.moderator)
  from public.space_members m where m.space_id=item and m.status<>'removed' and glt.peer(m.user_id)
  and (glt.mod_space(item) or (m.status='joined' and ((glt.visible(m.user_id) and exists(select from public.privacy_settings where id=m.user_id and searchable)) or m.user_id=me)))
  order by m.status desc,m.created_at,m.id limit n offset skip;
 when 'feed' then
  for rec in select * from glt.feed(f,n,skip) loop
   if rec->>'photo' is not null then perform glt.audit('discussion.image','post',(rec->>'id')::uuid);end if;
   return next rec;
  end loop;
 when 'comments' then
  perform glt.ensure(glt.can_post_read(item));
  return query select jsonb_build_object('id',c.id,'handle',glt.handle(c.author),'body',c.body,'mine',c.author=me,'helpful',c.helpful,'created_at',c.created_at)
  from public.post_comments c where c.post_id=item and c.deleted_at is null and glt.peer(c.author) order by c.created_at desc,c.id limit n offset skip;
 when 'events' then
  for rec in select * from glt.event_list(f,n,skip) loop
   if rec->>'manage'='true' then perform glt.audit('event.review','event',(rec->>'id')::uuid);end if;
   return next rec;
  end loop;
 when 'companions' then return query select jsonb_build_object('handle',glt.handle(m.user_id),'intent',m.intent,'connected',
  exists(select from public.connections where event_id=item and me in (sender,recipient) and m.user_id in (sender,recipient)))
  from public.event_members m where m.event_id=item and m.user_id<>me and glt.companions(item,me) and glt.companions(item,m.user_id)
  order by m.id limit n offset skip;
 when 'attendance' then
  perform glt.ensure(glt.operator('event.publish') or glt.operator('event.manage',item));
  perform glt.audit('attendance.review','event',item);
  return query select jsonb_build_object('id',id,'handle',glt.handle(user_id),'attended',attended) from public.event_members where event_id=item and registered order by id limit n offset skip;
 when 'teams' then return query select * from glt.team_list(f,n,skip);
 when 'applicants' then
  perform glt.ensure(exists(select from public.teams where id=item and owner_id=me));
  perform glt.audit('applications.review','team',item);
  return query select jsonb_build_object('id',a.id,'handle',glt.handle(a.user_id),'note',a.note,'status',a.status) from public.team_applications a
  where a.team_id=item and glt.peer(a.user_id) order by a.created_at desc,a.id limit n offset skip;
 when 'journey' then return query
  select jsonb_build_object('id',a.id,'kind',a.kind,'created_at',a.created_at,'shared',j.id is not null)
  from public.activity_events a left join public.journey_shares j on j.id=a.id where a.actor=me order by a.created_at desc,a.id limit n offset skip;
 when 'summary' then return query
  select jsonb_build_object('activities',(select count(*) from public.activity_events where actor=me),
   'contributions',count(*) filter(where metric='contribution'),'impact',count(*) filter(where metric='impact'))
  from public.contribution_ledger where beneficiary=me;
 when 'pulse' then return query
  with recent as (select actor,kind from public.activity_events a where a.created_at>now()-interval '7 days'
   and (kind not in ('Post created','Resource shared') or exists(select from public.posts where id=a.target_id and space_id is null and deleted_at is null))
   and (kind<>'Helpful comment' or exists(select from public.post_comments c join public.posts p on p.id=c.post_id where c.id=a.target_id and c.helpful and p.space_id is null and p.deleted_at is null and c.deleted_at is null))
   and kind in ('Registered for an event','Published a project','Team request created','Group created','Circle created','Resource shared','Post created','Helpful comment','Attended an event','Joined a team','Volunteered') and glt.is_member(a.actor))
  select jsonb_build_object('kind',coalesce(kind,'Active members'),'count',case when kind is null then count(distinct actor) else count(*) end)
  from recent group by grouping sets ((kind),()) having count(distinct actor)>=5 order by count(*) desc;
 when 'notifications' then
  for reminder in select e.id from public.event_members m join public.events e on e.id=m.event_id where m.user_id=me and m.registered
   and e.status='published' and e.starts between now() and now()+interval '24 hours' loop
   perform glt.notify(me,'Event tomorrow',reminder.id);
  end loop;
  return query select jsonb_build_object('kind',a.kind,'created_at',a.created_at,'read',a.read_at is not null,'target',a.target,'space',p.space_id)
   from public.notifications a left join public.posts p on a.kind in ('New comment','New reaction') and p.id=a.target
   where a.user_id=me and (a.sender is null or glt.peer(a.sender))
   and (a.kind not in ('New comment','New reaction') or glt.can_post_read(a.target))
   order by a.created_at desc,a.id limit n offset skip;
 when 'reports' then
  perform glt.staff('safety.review');
  perform glt.audit('reports.review','reports',me);
  for rec in select jsonb_build_object('id',r.id,'kind',r.object_kind,'reason',r.reason,'handle',glt.handle(r.subject),
   'body',case r.object_kind when 'post' then (select body from public.posts where id=r.object_id) when 'comment' then (select body from public.post_comments where id=r.object_id)
     when 'space' then (select name from public.spaces where id=r.object_id)
     when 'team' then (select title from public.teams where id=r.object_id)
     when 'event' then (select title from public.events where id=r.object_id) end,
    'photo',case when r.object_kind='post' then (select photo from public.posts where id=r.object_id) end)
   from public.reports r where r.status='open' and r.object_kind is not null and r.subject is distinct from me and r.reporter<>me order by r.created_at,r.id limit n offset skip loop
    perform glt.audit('report.review','report',(rec->>'id')::uuid);
    return next rec;
   end loop;
 else raise insufficient_privilege;
 end case;
end $$;
revoke all on function public.community(text,jsonb) from public,anon;
grant execute on function public.community(text,jsonb) to authenticated;

create function public.shared_journey(handle text) returns setof jsonb language plpgsql security definer set search_path='' as $$
begin
 if public.view_profile(handle) is null then return; end if;
 return query select jsonb_build_object('kind',e.kind,'month',to_char(e.created_at,'Mon YYYY'))
 from public.activity_events e join public.journey_shares j on j.id=e.id join public.usernames h on h.user_id=e.actor
 join public.privacy_settings p on p.id=e.actor where h.name=lower(handle) and p.profile='public' order by e.created_at desc limit 20;
end $$;
grant execute on function public.shared_journey(text) to anon,authenticated;
update public.feature_flags set enabled=true where name in ('feed','circles','events','matching');
