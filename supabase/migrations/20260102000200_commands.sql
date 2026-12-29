create function glt.ensure(ok boolean) returns void language plpgsql set search_path='' as $$
begin if ok is not true then raise insufficient_privilege; end if; end $$;
create function glt.person(handle text) returns uuid language sql stable set search_path='' as $$
 select user_id from public.usernames where name=lower(trim(handle)) and glt.peer(user_id,false)
$$;
create function glt.companions(e uuid,u uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from public.events ev join public.event_members m on m.event_id=ev.id
 join public.privacy_settings p on p.id=m.user_id where ev.id=e and ev.status='published' and ev.starts>now() and m.user_id=u
 and p.companions and p.searchable and p.connections>='members' and p.profile>='members' and m.intent in ('companion','open') and glt.visible(u))
$$;
create function glt.social(op text,d jsonb,item uuid) returns uuid language plpgsql set search_path='' as $$
declare me uuid=auth.uid(); other uuid=glt.person(d->>'handle'); e uuid=nullif(d->>'event','')::uuid; rel public.connections; field text;
begin
 if op='match' then
  perform glt.ensure(length(d::text)<2000);
  update public.profiles set career_stage=left(d->>'stage',80),languages=string_to_array(lower(d->>'languages'),','),event_preferences=string_to_array(lower(d->>'events'),','),
   match_details=(d->>'details')::boolean where id=me;
  delete from public.profile_skills where user_id=me;
  for field in select distinct trim(k) from unnest(string_to_array(lower(d->>'skills'),',')) k where length(trim(k)) between 1 and 50 limit 15 loop
   insert into public.skills(name) values(field) on conflict do nothing;
   insert into public.profile_skills(user_id,skill_id) select me,id from public.skills where name=field;
  end loop;
 elsif op='restrict' then
  perform glt.ensure(other<>me and d->>'kind' in ('block','mute'));
  insert into public.relationship_restrictions(user_id,target_id,kind) values(me,other,d->>'kind') on conflict do nothing;
  if d->>'kind'='block' then
   delete from public.connections where (sender=me and recipient=other) or (sender=other and recipient=me);
  end if;
 elsif op='unrestrict' then
  delete from public.relationship_restrictions where id=item and user_id=me; perform glt.ensure(found);
 elsif op='connect' then
  perform glt.ensure(other<>me and glt.visible(other) and exists(select from public.privacy_settings p where p.id=other and p.searchable and p.connections>=glt.audience()));
  if e is not null then perform glt.ensure(glt.companions(e,other) and glt.companions(e,me)); end if;
  insert into public.connections(sender,recipient,event_id) values(me,other,e) returning id into item;
  perform glt.notify(other,'Connection requested',item,me);
 else
  select * into rel from public.connections where id=item and me in (sender,recipient) for update;
  perform glt.ensure(found);
  if op='accept_connection' then
   perform glt.ensure(rel.recipient=me and rel.status='pending' and glt.peer(rel.sender) and
    (rel.event_id is null or (glt.companions(rel.event_id,me) and glt.companions(rel.event_id,rel.sender))));
   update public.connections set status='accepted' where id=item;
   perform glt.notify(rel.sender,'Connection accepted',item,me);
  elsif op='disconnect' then delete from public.connections where id=item;
  else raise insufficient_privilege; end if;
 end if;
 return coalesce(item,other,me);
end $$;

create function glt.space_command(op text,d jsonb,item uuid) returns uuid language plpgsql set search_path='' as $$
declare me uuid=auth.uid(); g public.spaces; c public.circle_proposals; m public.space_members;
 sc uuid; leader uuid; co uuid; prog uuid=nullif(d->>'program','')::uuid;
begin
 if op in ('group','circle') then
  if op='group' then perform glt.staff('group.manage'); end if;
  insert into public.spaces(kind,slug,name,description,category,rules,creator,cover,visibility,status)
  values(op,lower(d->>'slug'),d->>'name',d->>'description',d->>'category',d->>'rules',me,d->>'cover',
   case when op='circle' then 'private' else d->>'visibility' end,case when op='group' then 'active' else 'requested' end)
  returning id into item;
  if op='circle' then
   leader=glt.person(d->>'lead'); co=glt.person(d->>'deputy');
   perform glt.ensure(leader=me or glt.visible(leader));
   perform glt.ensure(coalesce(d->>'deputy','')='' or glt.visible(co));
   if prog is not null then perform glt.ensure(exists(select from public.role_scopes where resource_id=prog and kind='program')); end if;
   insert into public.circle_proposals(id,purpose,audience,reason,expected_members,days,lead,deputy,program)
   values(item,d->>'purpose',d->>'audience',d->>'reason',(d->>'size')::int,nullif(d->>'days','')::int,leader,co,prog);
   perform glt.notify(leader,'Circle lead invitation',item,me);
  else
   insert into public.space_members(space_id,user_id,status,moderator) values(item,me,'joined',true);
   perform glt.activity(me,'Group created',item);
  end if;
  return item;
 end if;
 if op in ('admit','remove_member','decline_member','group_mod') then
  select * into m from public.space_members where id=item for update;
  perform glt.ensure(glt.mod_space(m.space_id) and m.user_id<>me);
  if op='admit' then
   perform glt.ensure(m.status='pending' and glt.peer(m.user_id));
   perform 1 from public.spaces where id=m.space_id for update;
   perform glt.ensure(not exists(select from public.circle_proposals c1 where c1.id=m.space_id and c1.deputy is null
    and (select count(*) from public.space_members where space_id=m.space_id and status='joined')>=24));
   update public.space_members set status='joined' where id=item;
   perform glt.notify(m.user_id,'Membership approved',m.space_id,me);
   perform glt.activity(m.user_id,case when exists(select from public.circle_proposals where id=m.space_id) then 'Joined a Circle' else 'Joined a group' end,m.space_id,'contribution');
  elsif op='group_mod' then
   perform glt.ensure(glt.operator('group.manage') and m.status='joined' and exists(select from public.spaces where id=m.space_id and kind='group'));
   update public.space_members set moderator=not moderator where id=item;
  elsif op='decline_member' then
   delete from public.space_members where id=item and status='pending';perform glt.ensure(found);
  else
   perform glt.ensure(m.status='joined' and not m.moderator and length(trim(d->>'reason')) between 5 and 300);
   update public.space_members set status='removed' where id=item;
   perform glt.audit('member.removed','space_members',item,d->>'reason');
   perform glt.notify(m.user_id,'Membership removed',m.space_id);
  end if;
  return item;
 end if;
 select * into g from public.spaces where id=item for update;
 perform glt.ensure(found);
 select * into c from public.circle_proposals where id=item;
 if op='join' then
  perform glt.ensure(g.status='active' and (c.expires_at is null or c.expires_at>now()) and (g.creator is null or glt.peer(g.creator,false)));
  insert into public.space_members(space_id,user_id,status) values(item,me,case when g.visibility='private' then 'pending' else 'joined' end);
  if g.visibility<>'private' then perform glt.activity(me,'Joined a group',item,'contribution'); end if;
 elsif op='leave' then
  perform glt.ensure(not (g.kind='circle' and g.status in ('active','paused') and (me=c.lead or me is not distinct from c.deputy)));
  delete from public.space_members where user_id=me and space_id=item and status<>'removed';perform glt.ensure(found);
 elsif op='accept_lead' then
  perform glt.ensure(c.lead=me and g.status in ('requested','review') and d->>'accept'='true' and exists(select from public.user_consents where user_id=me and kind='guidelines' and accepted));
  update public.circle_proposals set accepted_at=now() where id=item;
 elsif op='archive_circle' then
  perform glt.ensure(g.kind='circle' and g.status in ('active','paused') and (glt.allowed('circle.manage',item) or glt.operator('circle.approve') or glt.operator('circle.approve',c.program)));
  update public.spaces set status='archived' where id=item;
  delete from public.role_scopes where resource_id=item and kind='circle';
 else
  perform glt.ensure(g.kind='circle' and (glt.operator('circle.approve') or glt.operator('circle.approve',c.program)));
  if op='review_circle' and g.status='requested' then update public.spaces set status='review' where id=item;
  elsif op='reject_circle' and g.status in ('requested','review') then update public.spaces set status='rejected' where id=item;
  elsif op='approve_circle' and g.status='review' then
   perform glt.ensure(c.accepted_at is not null and glt.is_member(c.lead) and (c.expected_members<25 or c.deputy is not null)
    and (c.deputy is null or glt.is_member(c.deputy)) and d->>'checked'='true' and not exists(
    select from public.spaces where id<>item and lower(trim(name))=lower(trim(g.name)) and status in ('approved','active','paused')));
   update public.circle_proposals set reviewed_by=me,checked_at=now() where id=item;
   update public.spaces set status='approved' where id=item;
  elsif op='activate_circle' and g.status='approved' then
   perform glt.ensure(glt.is_member(c.lead) and (c.deputy is null or glt.is_member(c.deputy)));
   insert into public.role_scopes(kind,resource_id) values('circle',item) returning id into sc;
   insert into public.member_roles(user_id,role_id,scope_id) select case name when 'Circle Lead' then c.lead else c.deputy end,id,sc
    from public.roles where name='Circle Lead' or (name='Circle Co-Moderator' and c.deputy is not null);
   insert into public.space_members(space_id,user_id,status,moderator) select item,u,'joined',true from unnest(array[c.lead,c.deputy]) u where u is not null;
   update public.circle_proposals set expires_at=now()+c.days*interval '1 day' where id=item;
   update public.spaces set status='active' where id=item;
   perform glt.activity(c.lead,'Joined a Circle',item,'contribution');
   if c.deputy is not null then perform glt.activity(c.deputy,'Joined a Circle',item,'contribution'); end if;
   perform glt.activity(g.creator,'Circle created',item);
  elsif op='pause_circle' and g.status='active' then update public.spaces set status='paused' where id=item;
  elsif op='resume_circle' and g.status='paused' then update public.spaces set status='active' where id=item;
  else raise insufficient_privilege;end if;
  perform glt.notify(g.creator,'Circle decision',item);
 end if;
 return item;
end $$;

create function glt.discussion(op text,d jsonb,item uuid) returns uuid language plpgsql set search_path='' as $$
declare me uuid=auth.uid(); space uuid=nullif(d->>'space','')::uuid; pic text=nullif(d->>'photo',''); p public.posts; c public.post_comments;
begin
 if op='post' then
  perform glt.ensure(space is null or glt.joined(space));
  perform glt.ensure(pic is null or (split_part(pic,'/',1)=me::text and exists(select from storage.objects where name=pic and bucket_id='discussion-images')));
  insert into public.posts(author,body,photo,space_id,category) values(me,d->>'body',pic,space,d->>'category') returning id into item;
  perform glt.activity(me,'Post created',item,'contribution');
  if d->>'category'='Resource' then perform glt.activity(me,'Resource shared',item,'contribution');end if;
  return item;
 end if;
 if op in ('edit_comment','delete_comment','helpful') then
  select * into c from public.post_comments where id=item and deleted_at is null for update;
  perform glt.ensure(glt.can_post_read(c.post_id));
  if op='helpful' then
   perform glt.ensure(c.author<>me and glt.peer(c.author) and exists(select from public.posts where id=c.post_id and author=me));
   update public.post_comments set helpful=true where id=item;
   perform glt.activity(c.author,'Helpful comment',item,'impact');
  else
   perform glt.ensure(c.author=me);
   if op='edit_comment' then update public.post_comments set body=d->>'body',helpful=false where id=item;
   else update public.post_comments set deleted_at=now() where id=item;end if;
  end if;
  return item;
 end if;
 select * into p from public.posts where id=item for update;
 perform glt.ensure(glt.can_post_read(item));
 if op='comment' then
  insert into public.post_comments(post_id,author,body) values(item,me,d->>'body') returning id into item;
  perform glt.notify(p.author,'New comment',p.id,me);
 elsif op='react' then
  delete from public.reactions where post_id=item and user_id=me;
  if not found then
   insert into public.reactions(post_id,user_id) values(item,me);
   perform glt.notify(p.author,'New reaction',item,me);
  end if;
 elsif op='edit_post' and p.author=me then update public.posts set body=d->>'body' where id=item;
 elsif op='delete_post' and p.author=me then update public.posts set deleted_at=now() where id=item;
 else raise insufficient_privilege; end if;
 return item;
end $$;

create function glt.event_command(op text,d jsonb,item uuid) returns uuid language plpgsql set search_path='' as $$
declare me uuid=auth.uid(); ev public.events; person uuid; newstate text=d->>'status'; choice text=d->>'intent';
begin
 if op='event' then
  perform glt.ensure(newstate in ('draft','submitted') and exists(select from pg_catalog.pg_timezone_names where name=d->>'zone'));
  insert into public.events(owner_id,title,description,organizer,category,event_type,starts,zone,deadline,mode,venue,external_url,city,state,cover,capacity,status,safety)
  values(me,d->>'title',d->>'description',d->>'organizer',d->>'category',d->>'type',(d->>'starts')::timestamp at time zone (d->>'zone'),
   d->>'zone',(d->>'deadline')::timestamp at time zone (d->>'zone'),d->>'mode',d->>'venue',nullif(d->>'external',''),
   d->>'city',d->>'state',d->>'cover',(d->>'size')::int,newstate,d->>'safety') returning id into item;
  return item;
 end if;
 if op='attendance' then
  select e.* into ev from public.events e join public.event_members m on m.event_id=e.id where m.id=item and m.registered and e.starts<=now() and e.status in ('published','completed') for update;
  perform glt.ensure(found and (glt.operator('event.publish') or glt.operator('event.manage',ev.id)));
  update public.event_members set attended=true where id=item returning user_id into person;
  perform glt.activity(person,'Attended an event',ev.id,'contribution');
  return item;
 end if;
 select * into ev from public.events where id=item for update;
 perform glt.ensure(found);
 if op='event_status' then
  if ev.status='draft' and newstate='submitted' and me=ev.owner_id then null;
  else
   perform glt.staff('event.publish');
   perform glt.ensure((ev.status,newstate) in (('submitted','review'),('review','approved'),('approved','published'),('completed','archived'),('cancelled','archived'))
    or (newstate='cancelled' and ev.status in ('submitted','review','approved','published')) or (ev.status='published' and newstate='completed' and ev.starts<=now()));
   if newstate='published' then perform glt.ensure(ev.starts>now());end if;
  end if;
  update public.events set status=newstate,verified=case when newstate='approved' then coalesce(d->>'verified'='true',false) else verified end where id=item;
  perform glt.notify(ev.owner_id,'Event decision',item);
  return item;
 end if;
 perform glt.ensure(ev.status='published' and (ev.owner_id is null or glt.peer(ev.owner_id,false)));
 insert into public.event_members(event_id,user_id) values(item,me) on conflict do nothing;
 if op='save_event' then update public.event_members set saved=not saved where event_id=item and user_id=me;
 elsif op='register' then
  perform glt.ensure(ev.deadline>now() and (select count(*) from public.event_members where event_id=item and registered)<ev.capacity);
  update public.event_members set registered=true where event_id=item and user_id=me and not registered;
  perform glt.ensure(found);
  perform glt.activity(me,'Registered for an event',item,'contribution');
  perform glt.notify(me,'Event registration',item);
 elsif op='cancel_registration' and ev.starts>now() then
  update public.event_members set registered=false,intent=null where event_id=item and user_id=me;
  delete from public.connections where event_id=item and me in (sender,recipient);
 elsif op='intent' and ev.starts>now() then
  if choice in ('companion','open') then
   perform glt.ensure(exists(select from public.privacy_settings where id=me and companions and searchable and profile>='members' and connections>='members'));
  else delete from public.connections where event_id=item and me in (sender,recipient); end if;
  update public.event_members set intent=nullif(choice,'none') where event_id=item and user_id=me;
 else raise insufficient_privilege; end if;
 return item;
end $$;

create function glt.team_command(op text,d jsonb,item uuid) returns uuid language plpgsql set search_path='' as $$
declare me uuid=auth.uid(); t public.teams; app public.team_applications; original uuid=item; filled int;
begin
 if op='team' then
  perform glt.ensure((d->>'deadline')::date>=current_date);
  insert into public.teams(owner_id,title,description,project,skills,size,existing,mode,location,deadline,experience,contact)
  values(me,d->>'title',d->>'description',d->>'project',d->>'skills',(d->>'size')::int,(d->>'existing')::int,
   d->>'mode',d->>'location',(d->>'deadline')::date,d->>'experience',d->>'contact') returning id into item;
  perform glt.activity(me,'Team request created',item,'contribution');
  return item;
 end if;
 if op in ('accept_applicant','reject_applicant') then
  select * into app from public.team_applications where id=item for update;
  perform glt.ensure(app.status='pending' and glt.peer(app.user_id));
  item=app.team_id;
 end if;
 select * into t from public.teams where id=item for update;
 perform glt.ensure(found);
 select count(*)+t.existing into filled from public.team_applications where team_id=item and status='accepted';
 if op='withdraw' then
  delete from public.team_applications where team_id=item and user_id=me and status='pending'; perform glt.ensure(found);
 elsif op='apply' then
  perform glt.ensure(glt.peer(t.owner_id) and t.owner_id<>me and t.deadline>=current_date and t.status='open' and filled<t.size);
  insert into public.team_applications(team_id,user_id,note) values(item,me,d->>'note');
  perform glt.notify(t.owner_id,'Team application',item,me);
 else
  perform glt.ensure(me=t.owner_id and t.status<>'archived');
  if op='team_status' then
   perform glt.ensure(d->>'status'<>'open' or filled<t.size);
   update public.teams set status=d->>'status' where id=item;
   if d->>'status'='formed' then perform glt.activity(me,'Team formed',item,'contribution');end if;
  elsif op in ('accept_applicant','reject_applicant') then
   if op='accept_applicant' then
    perform glt.ensure(filled<t.size and t.status in ('open','reviewing'));
    perform glt.activity(app.user_id,'Joined a team',item);
    if filled+1=t.size then
     update public.teams set status='formed' where id=item;
     perform glt.activity(me,'Team formed',item,'contribution');
    end if;
   end if;
   update public.team_applications set status=case when op='accept_applicant' then 'accepted' else 'rejected' end where id=original;
   perform glt.notify(app.user_id,'Team decision',item,me);
  else raise insufficient_privilege; end if;
 end if;
 return original;
end $$;

create function glt.safety(op text,d jsonb,item uuid) returns uuid language plpgsql set search_path='' as $$
declare me uuid=auth.uid(); subject_id uuid; k text=d->>'kind'; report public.reports;
begin
 if op='resolve' then
  perform glt.staff('safety.review');
  select * into report from public.reports where id=item and status='open' for update;
  perform glt.ensure(found and report.subject is distinct from me and report.reporter<>me);
  if d->>'decision'='remove' and report.object_kind in ('post','comment') then
   if report.object_kind='post' then update public.posts set deleted_at=now() where id=report.object_id;
   else update public.post_comments set deleted_at=now() where id=report.object_id;end if;
   perform glt.notify(report.subject,'Content removed',item);
   perform glt.activity(report.reporter,'Responsible report',item,'contribution');
  else perform glt.ensure(d->>'decision'='close');end if;
  update public.reports set status='resolved' where id=item;
  perform glt.notify(report.reporter,'Report reviewed',item);
  return item;
 end if;
 perform glt.ensure(length(trim(d->>'reason')) between 5 and 700);
 if k='member' then
  subject_id=glt.person(d->>'handle'); item=subject_id;
 elsif k='post' and glt.can_post_read(item) then select author into subject_id from public.posts where id=item;
 elsif k='comment' then select author into subject_id from public.post_comments where id=item and deleted_at is null and glt.can_post_read(post_id);
 elsif k='event' then select owner_id into subject_id from public.events where id=item and status='published';
 elsif k='team' then select owner_id into subject_id from public.teams where id=item and status<>'archived';
 elsif k='space' then select creator into subject_id from public.spaces where id=item and status='active';
 end if;
 perform glt.ensure((subject_id<>me and glt.peer(subject_id,false))
   or (k='event' and exists(select from public.events where id=item and status='published' and owner_id is null))
   or (k='space' and exists(select from public.spaces where id=item and status='active' and creator is null)));
 insert into public.reports(reporter,subject,object_kind,object_id,reason) values(me,subject_id,k,item,d->>'reason') returning id into item;
 return item;
end $$;

create function public.community_write(op text,d jsonb default '{}') returns uuid language plpgsql security definer set search_path='' as $$
declare me uuid=glt.require_member(); item uuid=nullif(d->>'id','')::uuid; result uuid;
begin
 perform glt.ensure(glt.is_member(me) and length(d::text)<=10000 and jsonb_typeof(d)='object');
 perform glt.limit_action('community',70);
 perform glt.limit_action(op,case op when 'post' then 5 when 'comment' then 15 when 'react' then 30 when 'upload' then 5 when 'report' then 5 else 12 end);
 case
 when op in ('match','restrict','unrestrict','connect','accept_connection','disconnect') then result=glt.social(op,d,item);
 when op in ('group','circle','join','leave','admit','decline_member','remove_member','group_mod','accept_lead','review_circle','reject_circle','approve_circle','activate_circle','archive_circle','pause_circle','resume_circle') then result=glt.space_command(op,d,item);
 when op in ('post','comment','react','edit_post','edit_comment','delete_post','delete_comment','helpful') then result=glt.discussion(op,d,item);
 when op in ('event','event_status','attendance','save_event','register','cancel_registration','intent') then result=glt.event_command(op,d,item);
 when op in ('team','apply','withdraw','accept_applicant','reject_applicant','team_status') then result=glt.team_command(op,d,item);
 when op in ('report','resolve') then result=glt.safety(op,d,item);
 when op='share' then
  perform glt.ensure(exists(select from public.activity_events where actor=me and id=item and kind in ('Joined Girls Leading Tech','Completed onboarding','Published a project','Volunteered','Earned a badge','Received recognition','Successful referral','Joined a team','Team request created','Attended an event','Resource shared','Team formed','Joined a group','Joined a Circle','Registered for an event')));
  delete from public.journey_shares where id=item;
  if not found then insert into public.journey_shares(id) values(item);end if;
 when op='preferences' then
  insert into public.notification_preferences(id,enabled,discussions,reminders) values(me,(d->>'enabled')::boolean,(d->>'discussions')::boolean,(d->>'reminders')::boolean)
  on conflict(id) do update set enabled=excluded.enabled,discussions=excluded.discussions,reminders=excluded.reminders;
 when op='read' then update public.notifications set read_at=now() where user_id=me and read_at is null;
 when op='upload' then result=me;
 else raise insufficient_privilege;
 end case;
 perform glt.audit('community.'||op,'community',coalesce(result,item,me));
 return coalesce(result,item,me);
end $$;
revoke all on function public.community_write(text,jsonb) from public,anon;
grant execute on function public.community_write(text,jsonb) to authenticated;
