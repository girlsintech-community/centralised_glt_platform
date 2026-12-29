-- Disposable local fixtures only. No real people, keys, or hosted links.
insert into public.spaces(kind,slug,name,description,category,rules,cover,visibility,status) values
('group','web-lab','Web Lab','Explore accessible interfaces, share your latest build and ask for feedback.','Web development','Ask before sharing work. Give constructive feedback.','violet','public','active'),
('group','design-studio','Design Studio','Practice product design and trade ideas with fellow makers.','Design','Credit the original creator and respect privacy.','rose','members','active'),
('group','open-source-club','Open Source Club','Pair on a first contribution or learn how to review a change.','Open source','Respect the code of conduct and never share private code.','blue','public','active')
on conflict (slug) do nothing;
insert into public.events(id,title,description,organizer,event_type,category,starts,zone,deadline,mode,venue,cover,capacity,status,safety)
values('50000000-0000-4000-8000-000000000001','Accessible web workshop','Practice screen-reader testing on a sample app. Local demonstration only.','Sample hosts','Workshop','Web development',now()+interval '10 days','UTC',now()+interval '9 days','online','Local demonstration room','blue',30,'published','Use the in-app reporting tools for any safety concerns.')
on conflict(id) do nothing;
