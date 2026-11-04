-- Staging-first privacy guard: blocked collectors cannot bypass the Inbox UI
-- by inserting collector_messages directly through the authenticated API.
create or replace function private.reject_blocked_collector_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
 if exists (
  select 1
  from public.user_blocks b
  where (b.blocker_id=new.sender_id and b.blocked_id=new.recipient_id)
     or (b.blocker_id=new.recipient_id and b.blocked_id=new.sender_id)
 ) then
  raise exception 'Messaging unavailable between these collectors'
   using errcode='42501';
 end if;
 return new;
end;
$$;

revoke all on function private.reject_blocked_collector_message()
 from public,anon,authenticated;

drop trigger if exists reject_blocked_collector_message on public.collector_messages;
create trigger reject_blocked_collector_message
before insert on public.collector_messages
for each row execute function private.reject_blocked_collector_message();
