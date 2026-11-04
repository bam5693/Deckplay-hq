const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const migration=fs.readFileSync('supabase/migrations/20261104070000_blocked_message_insert_guard.sql','utf8');
const scenario=fs.readFileSync('tests/integration/blocked-message-privacy.sql','utf8');

test('blocked-message migration is a server-side insert guard with no client execution grant',()=>{
 assert.match(migration,/function private\.reject_blocked_collector_message\(\)[\s\S]*?security definer[\s\S]*?set search_path\s*=\s*''/i);
 assert.match(migration,/b\.blocker_id\s*=\s*new\.sender_id[\s\S]*?b\.blocked_id\s*=\s*new\.recipient_id/i);
 assert.match(migration,/b\.blocker_id\s*=\s*new\.recipient_id[\s\S]*?b\.blocked_id\s*=\s*new\.sender_id/i);
 assert.match(migration,/raise exception 'Messaging unavailable between these collectors'[\s\S]*?using errcode\s*=\s*'42501'/i);
 assert.match(migration,/revoke all on function private\.reject_blocked_collector_message\(\)[\s\S]*?from public,anon,authenticated/i);
 assert.match(migration,/before insert on public\.collector_messages/i);
});

test('rollback-only integration scenario verifies both blocked directions and preserves unblocked sends',()=>{
 assert.match(scenario,/set local role authenticated/i);
 assert.equal((scenario.match(/Messaging unavailable between these collectors/g)||[]).length,2);
 assert.match(scenario,/values\(a,b,'TEST ONLY blocked message from blocker'\)/);
 assert.match(scenario,/values\(b,a,'TEST ONLY blocked message from blocked user'\)/);
 assert.match(scenario,/values\(c,d,'TEST ONLY unblocked direct message'\)/);
 assert.match(scenario,/rollback;/i);
});
