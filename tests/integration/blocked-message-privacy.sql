-- Isolated staging only; authenticated message inserts and test users roll back.
begin;
do $fixtures$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); d uuid:=gen_random_uuid();
begin
 insert into auth.users(id,email,raw_user_meta_data) values
  (a,'blocked-message-rollback-'||a||'@deckplay.test','{}'),
  (b,'blocked-message-rollback-'||b||'@deckplay.test','{}'),
  (c,'blocked-message-rollback-'||c||'@deckplay.test','{}'),
  (d,'blocked-message-rollback-'||d||'@deckplay.test','{}');
 insert into public.user_blocks(blocker_id,blocked_id) values(a,b);
 perform set_config('deckplay.blocked_message.fixture',jsonb_build_object('a',a,'b',b,'c',c,'d',d)::text,true);
end
$fixtures$;

set local role authenticated;
do $verify$
declare f jsonb:=current_setting('deckplay.blocked_message.fixture')::jsonb;
 a uuid:=(f->>'a')::uuid; b uuid:=(f->>'b')::uuid;
 c uuid:=(f->>'c')::uuid; d uuid:=(f->>'d')::uuid;
 rejection text;
begin
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 begin
  insert into public.collector_messages(sender_id,recipient_id,body)
  values(a,b,'TEST ONLY blocked message from blocker');
 exception when others then get stacked diagnostics rejection=message_text;
 end;
 if rejection is distinct from 'Messaging unavailable between these collectors' then
  raise exception 'Blocker to blocked-user INSERT was not rejected by the message guard: %',coalesce(rejection,'no error');
 end if;
 if exists(select 1 from public.collector_messages where sender_id=a and recipient_id=b and body='TEST ONLY blocked message from blocker') then
  raise exception 'Blocked message row was inserted';
 end if;

 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated')::text,true);
 rejection:=null;
 begin
  insert into public.collector_messages(sender_id,recipient_id,body)
  values(b,a,'TEST ONLY blocked message from blocked user');
 exception when others then get stacked diagnostics rejection=message_text;
 end;
 if rejection is distinct from 'Messaging unavailable between these collectors' then
  raise exception 'Blocked-user to blocker INSERT was not rejected: %',coalesce(rejection,'no error');
 end if;
 if exists(select 1 from public.collector_messages where sender_id=b and recipient_id=a and body='TEST ONLY blocked message from blocked user') then
  raise exception 'Reverse blocked message row was inserted';
 end if;

 perform set_config('request.jwt.claims',jsonb_build_object('sub',c,'role','authenticated')::text,true);
 insert into public.collector_messages(sender_id,recipient_id,body)
 values(c,d,'TEST ONLY unblocked direct message');
 if not exists(select 1 from public.collector_messages where sender_id=c and recipient_id=d and body='TEST ONLY unblocked direct message') then
  raise exception 'Unblocked participants could not send a message';
 end if;
end
$verify$;
reset role;
rollback;
select 'PASS: both directions of a block reject direct message inserts; unblocked messaging remains available; fixtures rolled back' as result;
