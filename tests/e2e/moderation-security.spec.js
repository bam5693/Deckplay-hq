const {test,expect}=require('@playwright/test');
async function moderator(page,level='aal2'){
 await page.route('**/vendor/supabase-2.118.0.js',r=>r.fulfill({contentType:'application/javascript',body:'window.supabase={createClient:()=>window.moderationFixture}'}));
 await page.route('https://cdn.jsdelivr.net/**',r=>r.fulfill({contentType:'application/javascript',body:'window.supabase={createClient:()=>window.moderationFixture}'}));
 await page.addInitScript(level=>{
  window.moderationCalls=[];window.moderationListeners=[];
  window.moderationFixture={auth:{
   getUser:async()=>({data:{user:{id:'fixture-moderator'}},error:null}),
   mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:level},error:null})},
   onAuthStateChange:callback=>{moderationListeners.push(callback);return {data:{subscription:{unsubscribe(){}}}}}
  },rpc:async (name,payload)=>{moderationCalls.push(name);if(payload)window.lastModerationPayload=payload;return {data:name==='is_deckplay_moderator'?true:name==='moderation_report_queue'?[{id:'synthetic-report',reason:'Counterfeit suspicion',details:'Private synthetic evidence',status:'open',listing_id:null}]:null,error:null}}};
  window.fireModerationAuth=(event,session)=>moderationListeners.forEach(callback=>callback(event,session));
 },level);
 await page.goto('/moderation.html');
}
test('moderator report data requires a verified MFA session',async({page})=>{
 await moderator(page,'aal1');
 await expect(page.locator('#state')).toContainText(/MFA|two.factor/i);
 await expect(page.locator('#reports')).toBeEmpty();
 expect(await page.evaluate(()=>moderationCalls)).not.toContain('moderation_report_queue');
});
test('sign-out immediately removes private moderation reports and action controls',async({page})=>{
 await moderator(page);await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await page.evaluate(()=>fireModerationAuth('SIGNED_OUT',null));
 await expect(page.locator('#reports')).toBeEmpty();
 await expect(page.locator('#state')).toContainText(/sign in/i);
});

test('a delayed moderation queue cannot restore reports after sign-out',async({page})=>{
 await moderator(page);await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await page.evaluate(()=>{
  moderationFixture.rpc=async name=>name==='moderation_report_queue'?await new Promise(done=>window.finishModeratorQueue=done):{data:true,error:null};
  fireModerationAuth('TOKEN_REFRESHED',{user:{id:'fixture-moderator'}});
 });
 await expect.poll(()=>page.evaluate(()=>typeof finishModeratorQueue)).toBe('function');
 await page.evaluate(()=>{fireModerationAuth('SIGNED_OUT',null);finishModeratorQueue({data:[{id:'late-report',details:'Former account evidence'}],error:null})});
 await expect(page.locator('#reports')).toBeEmpty();
 await expect(page.locator('#state')).toContainText(/sign in/i);
});

test('moderation actions recheck MFA before sending any write',async({page})=>{
 await moderator(page);await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await page.evaluate(()=>{moderationFixture.auth.mfa.getAuthenticatorAssuranceLevel=async()=>({data:{currentLevel:'aal1'},error:null})});
 await page.getByRole('textbox',{name:'Reason for review action (required)'}).fill('Synthetic evidence checked.');
 page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Resolve report',exact:true}).click();
 await expect(page.locator('#state')).toContainText('MFA required');
 await expect(page.locator('#reports')).toBeEmpty();
 expect(await page.evaluate(()=>moderationCalls)).not.toContain('review_deckplay_report');
 await expect(page.getByRole('button',{name:'Resolve report',exact:true})).toHaveCount(0);
});

test('report review requires a reason and sends the displayed status for concurrency protection',async({page})=>{
 await moderator(page);await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await page.getByRole('button',{name:'Resolve report',exact:true}).click();
 await expect(page.locator('#actionStatus')).toContainText('Enter a moderation reason');
 expect(await page.evaluate(()=>moderationCalls)).not.toContain('review_deckplay_report');
 await page.getByRole('textbox',{name:'Reason for review action (required)'}).fill('Reviewed synthetic counterfeit evidence.');
 page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Resolve report',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>lastModerationPayload)).toEqual({p_report_id:'synthetic-report',p_status:'resolved',p_reason:'Reviewed synthetic counterfeit evidence.',p_expected_status:'open'});
});


test('T8.2: staff can refresh capped private queue, recover from failure and scrub on tab hide',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await page.evaluate(()=>{
  moderationFixture.rpc=async name=>{
   moderationCalls.push(name);
   if(name==='is_deckplay_moderator')return {data:true,error:null};
   if(name==='moderation_report_queue')return {data:Array.from({length:100},(_,i)=>({id:'report-'+i,reason:'Synthetic review',details:'Fixture evidence '+i,status:'open'})),error:null};
   return {data:null,error:null};
  };
 });
 await page.locator('#refreshReports').click();
 await expect(page.locator('#state')).toContainText('100 reports returned');
 await expect(page.locator('#queueCoverage')).toContainText('More reports may exist');
 await expect(page.locator('#reports .card')).toHaveCount(100);
 await page.evaluate(()=>{
  moderationFixture.rpc=async name=>name==='is_deckplay_moderator'?{data:true,error:null}:{data:null,error:{message:'Synthetic network interruption'}};
 });
 await page.locator('#refreshReports').click();
 await expect(page.locator('#state')).toContainText('Private report queue unavailable. Refresh to retry.');
 await expect(page.locator('#state')).not.toContainText('Synthetic network interruption');
 await expect(page.locator('#reports')).toBeEmpty();
 await expect(page.locator('#queueCoverage')).toBeEmpty();
 await expect(page.locator('#refreshReports')).toBeEnabled();
 await page.evaluate(()=>{
  moderationFixture.rpc=async name=>name==='is_deckplay_moderator'?{data:true,error:null}:{data:[{id:'recovered',reason:'Recovered report',details:'Private recovered fixture',status:'open'}],error:null};
 });
 await page.locator('#refreshReports').click();
 await expect(page.locator('#state')).toContainText('1 report returned');
 await expect(page.locator('#reports')).toContainText('Private recovered fixture');
 await page.evaluate(()=>{
  Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});
  document.dispatchEvent(new Event('visibilitychange'));
 });
 await expect(page.locator('#reports')).toBeEmpty();
 await expect(page.locator('#state')).toContainText('Private reports hidden');
 await page.evaluate(()=>{
  Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});
  document.dispatchEvent(new Event('visibilitychange'));
 });
 await expect(page.locator('#reports')).toContainText('Private recovered fixture');
});

test('T8.2: status filter never treats the bounded report snapshot as the full queue',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await page.evaluate(()=>{
  moderationFixture.rpc=async name=>{
   moderationCalls.push(name);
   if(name==='is_deckplay_moderator')return {data:true,error:null};
   if(name==='moderation_report_queue')return {data:Array.from({length:100},(_,i)=>({id:'bounded-'+i,reason:'Synthetic report',details:'Private bounded detail '+i,status:'open'})),error:null};
   return {data:null,error:null};
  };
 });
 await page.locator('#refreshReports').click();
 await expect(page.locator('#reports .card')).toHaveCount(100);
 await page.locator('[data-report-filter="reviewing"]').click();
 await expect(page.locator('#state')).toContainText('Showing 0 reviewing in the returned snapshot');
 await expect(page.locator('#reports')).toContainText('Other reports may exist beyond the first 100');
 await expect(page.locator('#reports')).not.toContainText('Private bounded detail');
 await expect(page.locator('#queueCoverage')).toContainText('More reports may exist');
 await expect(page.locator('[data-report-filter="reviewing"]')).toHaveAttribute('aria-pressed','true');
 await page.evaluate(()=>{
  moderationFixture.rpc=async name=>{
   moderationCalls.push(name);
   if(name==='is_deckplay_moderator')return {data:true,error:null};
   if(name==='moderation_report_queue')return {data:[
    {id:'open',reason:'New report',details:'Open private detail',status:'open'},
    {id:'review',reason:'Under review',details:'Review private detail',status:'reviewing'},
    {id:'resolved',reason:'Closed report',details:'Resolved private detail',status:'resolved'}
   ],error:null};
   return {data:null,error:null};
  };
 });
 await page.locator('#refreshReports').click();
 await expect(page.locator('#reports')).toContainText('Review private detail');
 await expect(page.locator('#reports')).not.toContainText('Open private detail');
 await expect(page.locator('#reports')).not.toContainText('Resolved private detail');
 await expect(page.locator('#state')).toContainText('Showing 1 reviewing in the returned snapshot');
 await page.locator('[data-report-filter="resolved"]').click();
 await expect(page.locator('#reports')).toContainText('Resolved private detail');
 await expect(page.locator('#reports')).not.toContainText('Review private detail');
 await page.evaluate(()=>fireModerationAuth('SIGNED_OUT',null));
 await expect(page.locator('#reports')).toBeEmpty();
 await expect(page.locator('[data-report-filter="resolved"]')).toBeDisabled();
 await expect(page.locator('[data-report-filter="all"]')).toHaveAttribute('aria-pressed','true');
});

test('T8.5: verified operator can prepare a safe incident handoff when report queue fails',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await page.evaluate(()=>{
  moderationFixture.rpc=async name=>{
   moderationCalls.push(name);
   if(name==='is_deckplay_moderator')return {data:true,error:null};
   if(name==='moderation_report_queue')return {data:null,error:{message:'Private fixture details must never escape'}};
   throw Error('No write RPC should be called');
  };
 });
 await page.locator('#refreshReports').click();
 await expect(page.locator('#state')).toContainText('Private report queue unavailable');
 await expect(page.locator('#reports')).toBeEmpty();
 await expect(page.locator('#incidentPanel')).toBeVisible();
 await page.locator('#incidentKind').selectOption('Private moderation report queue');
 await page.locator('#incidentImpact').selectOption('Unavailable');
 await page.locator('#incidentPrepare').click();
 const draft=await page.locator('#incidentSummary').inputValue();
 expect(draft).toContain('OPERATOR INCIDENT HANDOFF (DRAFT; NOT SENT)');
 expect(draft).toContain('Moderation queue: Unavailable');
 expect(draft).toContain('LOCAL PREVIEW (synthetic)');
 expect(draft).toContain('No incident was filed');
 expect(draft).not.toContain('Private synthetic evidence');
 expect(draft).not.toContain('Private fixture details must never escape');
 expect(await page.evaluate(()=>moderationCalls)).not.toContain('review_deckplay_report');
 await expect(page.locator('#incidentCopy')).toBeEnabled();
 // Report health and appeal health are independent. No ticket body may enter a handoff.
 await page.evaluate(()=>{
  window.appealTestMode='ready';window.supportHealthMode='ready';
  moderationFixture.from=table=>{
   if(table!=='support_tickets')throw Error('Unexpected table');
   return {count:false,safety:false,
    select(columns,options){
     if(options?.head===true){if(columns!=='id'||options.count!=='exact')throw Error('Unsafe count query');this.count=true}
     return this;
    },
    eq(column,value){
     if(this.count){if(column!=='category'||value!=='safety')throw Error('Unsafe support filter');this.safety=true}
     return this;
    },
    neq(column,value){
     if(this.count){
      if(column!=='status'||value!=='resolved')throw Error('Unsafe support status');
      return Promise.resolve(supportHealthMode==='ready'
       ?{count:this.safety?2:5,error:null}
       :{count:null,error:{message:'PRIVATE SUPPORT DB ERROR'}});
     }
     return this;
    },
    order(){return this},
    limit(){return Promise.resolve(appealTestMode==='ready'
     ?{data:[{status:'waiting_on_staff',updated_at:'2026-11-01T18:30:00Z',body:'PRIVATE APPEAL BODY'}],error:null}
     :{data:null,error:{message:'PRIVATE APPEAL DATABASE ERROR'}})}};

  };
 });
 await page.locator('#appealsRefresh').click();
 await expect(page.locator('#appealsStatus')).toContainText('Showing 1 active moderation appeal');
 await page.locator('#incidentPrepare').click();
 const healthyAppealDraft=await page.locator('#incidentSummary').inputValue();
 expect(healthyAppealDraft).toContain('Moderation queue: Unavailable');
 expect(healthyAppealDraft).toContain('Moderation appeals: Loaded; bounded active-appeal snapshot');
 expect(healthyAppealDraft).toMatch(/Last successful appeal check \(UTC\): 20\d\d-/);
 expect(healthyAppealDraft).not.toContain('PRIVATE APPEAL BODY');
 await page.evaluate(()=>{appealTestMode='error'});
 await page.locator('#appealsRefresh').click();
 await expect(page.locator('#appealsStatus')).toContainText('unavailable. Refresh appeals to retry.');
 await expect(page.locator('#incidentSummary')).toHaveValue('');
 await expect(page.locator('#incidentCopy')).toBeDisabled();
 await expect(page.locator('#incidentStatus')).toContainText('Queue state changed');
 await page.locator('#incidentPrepare').click();
 const failedAppealDraft=await page.locator('#incidentSummary').inputValue();
 expect(failedAppealDraft).toContain('Moderation appeals: Unavailable (verified staff; appeal request failed)');
 expect(failedAppealDraft).toContain('Last successful appeal check (UTC): None this session');
 expect(failedAppealDraft).not.toContain('PRIVATE APPEAL DATABASE ERROR');
 // Support health is independently verified; transitions invalidate handoffs.
 await page.locator('#supportHealthRefresh').click();
 await expect(page.locator('#supportOpenCount')).toHaveText('5');
 await expect(page.locator('#supportSafetyCount')).toHaveText('2');
 await expect(page.locator('#incidentSummary')).toHaveValue('');
 await expect(page.locator('#incidentCopy')).toBeDisabled();
 await page.locator('#incidentPrepare').click();
 const healthySupportDraft=await page.locator('#incidentSummary').inputValue();
 expect(healthySupportDraft).toContain('Support queues: Loaded; RLS-scoped unresolved totals (snapshot only)');
 expect(healthySupportDraft).toMatch(/Last successful support check \(UTC\): 20\d\d-/);
 expect(healthySupportDraft).not.toContain('PRIVATE APPEAL BODY');
 await page.evaluate(()=>{supportHealthMode='error'});
 await page.locator('#supportHealthRefresh').click();
 await expect(page.locator('#supportHealthStatus')).toContainText('totals unavailable');
 await expect(page.locator('#incidentSummary')).toHaveValue('');
 await expect(page.locator('#incidentCopy')).toBeDisabled();
 await page.locator('#incidentPrepare').click();
 const failedSupportDraft=await page.locator('#incidentSummary').inputValue();
 expect(failedSupportDraft).toContain('Support queues: Unavailable (verified staff; support request failed)');
 expect(failedSupportDraft).toContain('Last successful support check (UTC): None this session');
 expect(failedSupportDraft).not.toContain('PRIVATE SUPPORT DB ERROR');
 await page.evaluate(()=>fireModerationAuth('SIGNED_OUT',null));
 await expect(page.locator('#incidentPanel')).toBeHidden();
 await expect(page.locator('#incidentSummary')).toHaveValue('');
 await expect(page.locator('#incidentCopy')).toBeDisabled();
});

test('T8.4: stale report decisions refresh without retrying and denied writes scrub evidence',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await page.evaluate(()=>{
  window.reviewWriteCount=0;
  moderationFixture.rpc=async(name,payload)=>{
   moderationCalls.push(name);
   if(name==='is_deckplay_moderator')return {data:true,error:null};
   if(name==='moderation_report_queue')return {data:[{id:'synthetic-report',reason:'Counterfeit suspicion',details:'Fresh private evidence',status:'reviewing'}],error:null};
   if(name==='review_deckplay_report'){
    reviewWriteCount++;
    return {data:null,error:{code:'40001',message:'Sensitive SQL detail must not display'}};
   }
   throw Error('Unexpected RPC');
  };
 });
 await page.getByRole('textbox',{name:'Reason for review action (required)'}).fill('Reviewing conflicting synthetic evidence.');
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'Resolve report',exact:true}).click();
 await expect(page.locator('#reports')).toContainText('Fresh private evidence');
 await expect(page.locator('#reports')).toContainText('reviewing');
 await expect(page.locator('#actionStatus')).toContainText('Queue refreshed; review the current evidence');
 await expect(page.locator('#actionStatus')).not.toContainText('Sensitive SQL detail');
 expect(await page.evaluate(()=>reviewWriteCount)).toBe(1);
 await page.evaluate(()=>{
  moderationFixture.rpc=async(name)=>{
   moderationCalls.push(name);
   if(name==='is_deckplay_moderator')return {data:true,error:null};
   if(name==='review_deckplay_report')return {data:null,error:{code:'42501',message:'Sensitive authorization details'}};
   throw Error('Unexpected RPC');
  };
 });
 await page.getByRole('textbox',{name:'Reason for review action (required)'}).fill('Newly reviewed evidence requires escalation.');
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'Resolve report',exact:true}).click();
 await expect(page.locator('#state')).toContainText('Moderator access could not be verified');
 await expect(page.locator('#reports')).toBeEmpty();
 await expect(page.locator('#incidentPanel')).toBeHidden();
 await expect(page.locator('#state')).not.toContainText('Sensitive authorization details');
});

test('T8.4: private review history is MFA-scoped, readable and cleared on account exit',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await page.evaluate(()=>{
  window.historyPayload=null;
  moderationFixture.rpc=async(name,payload)=>{
   moderationCalls.push(name);
   if(name==='is_deckplay_moderator')return {data:true,error:null};
   if(name==='moderation_report_queue')return {data:[{id:'synthetic-report',reason:'Counterfeit suspicion',details:'Private synthetic evidence',status:'reviewing'}],error:null};
   if(name==='moderation_report_review_history'){
    historyPayload=payload;
    return {data:[{reviewed_at:'2026-11-01T21:00:00Z',previous_status:'open',next_status:'reviewing',review_reason:'Reviewed supplied evidence before decision.'}],error:null};
   }
   throw Error('Unexpected moderation RPC');
  };
 });
 await page.locator('.review-history summary').click();
 await expect(page.locator('.review-history')).toContainText('open → reviewing');
 await expect(page.locator('.review-history')).toContainText('Reviewed supplied evidence before decision.');
 expect(await page.evaluate(()=>historyPayload)).toEqual({p_report_id:'synthetic-report'});
 await page.locator('.review-history summary').click();
 await page.evaluate(()=>{
  moderationFixture.rpc=async(name)=>{
   moderationCalls.push(name);
   if(name==='is_deckplay_moderator')return {data:true,error:null};
   if(name==='moderation_report_review_history')return await new Promise(resolve=>window.finishHistory=resolve);
   throw Error('Unexpected moderation RPC');
  };
 });
 await page.locator('.review-history summary').click();
 await expect.poll(()=>page.evaluate(()=>typeof window.finishHistory)).toBe('function');
 await page.evaluate(()=>{
  fireModerationAuth('SIGNED_OUT',null);
  finishHistory({data:[{reviewed_at:'2026-11-01T21:00:00Z',previous_status:'open',next_status:'resolved',review_reason:'Former account secret must not render'}],error:null});
 });
 await expect(page.locator('#reports')).toBeEmpty();
 await expect(page.locator('body')).not.toContainText('Former account secret must not render');
 await expect(page.locator('#state')).toContainText('Sign in');
});

test('T8.4: private appeal snapshot uses staff RLS, handles failure and scrubs stale replies',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await expect(page.locator('#appealsPanel')).toBeVisible();
 await page.evaluate(()=>{
  window.appealMode='ok';window.appealQuery=[];
  window.appealRows=[{id:'fixture-appeal',status:'waiting_on_staff',created_at:'2026-11-01T15:00:00Z',updated_at:'2026-11-01T18:30:00Z',body:'PRIVATE TICKET BODY MUST NOT RENDER',owner_id:'private-owner'}];
  moderationFixture.from=table=>{
   appealQuery.push(['from',table]);
   return {select(columns){
    appealQuery.push(['select',columns]);
    return {eq(k,v){appealQuery.push(['eq',k,v]);return this},
     neq(k,v){appealQuery.push(['neq',k,v]);return this},
     order(k,options){appealQuery.push(['order',k,options.ascending]);return this},
     limit(n){appealQuery.push(['limit',n]);
      if(appealMode==='error')return Promise.resolve({data:null,error:{message:'Private SQL details must not display'}});
      if(appealMode==='pending')return new Promise(resolve=>window.finishAppeal=resolve);
      return Promise.resolve({data:appealRows,error:null});
     }};
   }};
  };
 });
 await page.locator('#appealsRefresh').click();
 await expect(page.locator('#appealsStatus')).toContainText('Showing 1 active moderation appeal');
 await expect(page.locator('#appealsList')).toContainText('Waiting for staff');
 await expect(page.locator('#appealsList')).toContainText('2026-11-01 18:30 UTC');
 await expect(page.locator('#appealsPanel')).not.toContainText('PRIVATE TICKET BODY MUST NOT RENDER');
 expect(await page.evaluate(()=>appealQuery)).toEqual([
  ['from','support_tickets'],['select','status,updated_at'],
  ['eq','category','safety'],['eq','subject','Request a moderation review'],
  ['neq','status','resolved'],['order','updated_at',true],['order','id',true],['limit',21]
 ]);
 // A 21-item backlog must display the 20 longest-waiting appeals, not hide them behind new updates.
 await page.evaluate(()=>{
  appealRows=Array.from({length:21},(_,i)=>({status:'open',updated_at:new Date(Date.UTC(2026,10,1,0,i)).toISOString()}));
 });
 await page.locator('#appealsRefresh').click();
 await expect(page.locator('#appealsList li')).toHaveCount(20);
 await expect(page.locator('#appealsList li').first()).toContainText('2026-11-01 00:00 UTC');
 await expect(page.locator('#appealsList li').last()).toContainText('2026-11-01 00:19 UTC');
 await expect(page.locator('#appealsPanel')).not.toContainText('2026-11-01 00:20 UTC');
 await expect(page.locator('#appealsStatus')).toContainText('20 longest-waiting active appeals');
 await page.evaluate(()=>{appealMode='error'});
 await page.locator('#appealsRefresh').click();
 await expect(page.locator('#appealsStatus')).toContainText('unavailable. Refresh appeals to retry.');
 await expect(page.locator('#appealsStatus')).not.toContainText('Private SQL details');
 await expect(page.locator('#appealsList')).toBeEmpty();
 await page.evaluate(()=>{appealMode='pending'});
 await page.locator('#appealsRefresh').click();
 await expect.poll(()=>page.evaluate(()=>typeof finishAppeal)).toBe('function');
 await page.evaluate(()=>{
  fireModerationAuth('SIGNED_OUT',null);
  finishAppeal({data:[{id:'late',status:'open',updated_at:'2026-11-01T20:00:00Z',body:'STALE ACCOUNT SECRET'}],error:null});
 });
 await expect(page.locator('#appealsPanel')).toBeHidden();
 await expect(page.locator('#appealsList')).toBeEmpty();
 await expect(page.locator('body')).not.toContainText('STALE ACCOUNT SECRET');
 await expect(page.locator('#reports')).toBeEmpty();
});

test('T8.4: no-op review actions are hidden and unknown report statuses fail closed',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await page.evaluate(()=>{
  moderationFixture.rpc=async(name)=>{
   moderationCalls.push(name);
   if(name==='is_deckplay_moderator')return {data:true,error:null};
   if(name==='moderation_report_queue')return {data:[
    {id:'a',reason:'Open allegation',details:'Evidence pending',status:'open'},
    {id:'b',reason:'Under investigation',details:'Evidence under review',status:'reviewing'},
    {id:'c',reason:'Closed allegation',details:'Resolved evidence',status:'resolved'},
    {id:'d',reason:'Unexpected status',details:'Needs safe handling',status:'unrecognized'}
   ],error:null};
   throw Error('Unexpected RPC '+name);
  };
 });
 await page.locator('#refreshReports').click();
 const open=page.locator('#reports .card').filter({hasText:'Open allegation'});
 const reviewing=page.locator('#reports .card').filter({hasText:'Under investigation'});
 const resolved=page.locator('#reports .card').filter({hasText:'Closed allegation'});
 const unknown=page.locator('#reports .card').filter({hasText:'Unexpected status'});
 await expect(open.getByRole('button',{name:'Reopen',exact:true})).toHaveCount(0);
 await expect(open.getByRole('button',{name:'Resolve report',exact:true})).toBeVisible();
 await expect(reviewing.getByRole('button',{name:'Mark reviewing',exact:true})).toHaveCount(0);
 await expect(reviewing.getByRole('button',{name:'Reopen',exact:true})).toBeVisible();
 await expect(resolved.getByRole('button',{name:'Resolve report',exact:true})).toHaveCount(0);
 await expect(resolved.getByRole('button',{name:'Reopen',exact:true})).toBeVisible();
 await expect(unknown).toContainText('Unrecognized report status. Refresh the queue');
 await expect(unknown.locator('.controls button')).toHaveCount(0);
 await expect(unknown.locator('textarea')).toHaveCount(0);
 expect(await page.evaluate(()=>moderationCalls)).not.toContain('review_deckplay_report');
});

test('T8.4: unsent review reasons survive filters and unchanged refresh but not changed evidence or sign-out',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 const notes=page.getByRole('textbox',{name:'Reason for review action (required)'});
 const draft='Still reviewing supplied evidence; do not submit yet.';
 await notes.fill(draft);
 await page.locator('[data-report-filter="reviewing"]').click();
 await expect(page.locator('#reports section.card')).toHaveCount(0);
 await page.locator('[data-report-filter="all"]').click();
 await expect(notes).toHaveValue(draft);
 await page.locator('#refreshReports').click();
 await expect(notes).toHaveValue(draft);
 // The report remains open but its underlying evidence has changed:
 // a previous unsent decision rationale must not silently carry over.
 await page.evaluate(()=>{
  moderationFixture.rpc=async name=>{
   moderationCalls.push(name);
   if(name==='is_deckplay_moderator')return {data:true,error:null};
   if(name==='moderation_report_queue')return {data:[{
    id:'synthetic-report',reason:'Counterfeit suspicion',details:'Updated evidence requiring new review',
    status:'open',listing_id:null
   }],error:null};
   throw Error('No write or other RPC expected');
  };
 });
 await page.locator('#refreshReports').click();
 await expect(page.locator('#reports')).toContainText('Updated evidence requiring new review');
 await expect(notes).toHaveValue('');
 await notes.fill('A new unsent note that belongs to this moderator only.');
 await page.evaluate(()=>fireModerationAuth('SIGNED_OUT',null));
 await expect(page.locator('#reports')).toBeEmpty();
 await expect(page.locator('#state')).toContainText('Sign in');
 expect(await page.evaluate(()=>moderationCalls)).not.toContain('review_deckplay_report');
});

test('T8.4: confirmed review stays confirmed after failed refresh and uncertain writes require inspection',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await page.evaluate(()=>{
  window.reviewPhase='confirmed';window.reviewWriteCount=0;
  moderationFixture.rpc=async(name)=>{
   moderationCalls.push(name);
   if(name==='is_deckplay_moderator')return {data:true,error:null};
   if(name==='review_deckplay_report'){
    reviewWriteCount++;
    return reviewPhase==='confirmed'
     ?{data:null,error:null}
     :{data:null,error:{message:'Sensitive timeout details must not appear'}};
   }
   if(name==='moderation_report_queue')return reviewPhase==='confirmed'
    ?{data:null,error:{message:'Sensitive refresh error must not appear'}}
    :{data:[{id:'synthetic-report',reason:'Counterfeit suspicion',details:'Fresh private evidence',status:'open'}],error:null};
   throw Error('Unexpected moderation RPC: '+name);
  };
 });
 await page.getByRole('textbox',{name:'Reason for review action (required)'}).fill('Evidence reviewed and decision documented.');
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'Resolve report',exact:true}).click();
 await expect(page.locator('#state')).toContainText('Private report queue unavailable');
 await expect(page.locator('#actionStatus')).toContainText('Review action recorded, but the queue could not be reloaded');
 await expect(page.locator('#actionStatus')).toContainText('Do not repeat');
 await expect(page.locator('#reports')).toBeEmpty();
 expect(await page.evaluate(()=>reviewWriteCount)).toBe(1);
 await page.evaluate(()=>{reviewPhase='uncertain'});
 await page.locator('#refreshReports').click();
 await expect(page.locator('#reports')).toContainText('Fresh private evidence');
 await page.getByRole('textbox',{name:'Reason for review action (required)'}).fill('A separate review requires further investigation.');
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'Resolve report',exact:true}).click();
 await expect(page.locator('#actionStatus')).toContainText('Review outcome could not be confirmed');
 await expect(page.locator('#actionStatus')).toContainText('do not immediately repeat');
 await expect(page.locator('#actionStatus')).not.toContainText('Sensitive timeout details');
 await expect(page.locator('#state')).toContainText('outcome unconfirmed');
 await expect(page.locator('#reports')).toBeEmpty();
 await expect(page.locator('#refreshReports')).toBeEnabled();
 await expect(page.locator('[data-report-filter="all"]')).toBeDisabled();
 await page.locator('#refreshReports').click();
 await expect(page.locator('#reports')).toContainText('Fresh private evidence');
 // A fresh read never replays the earlier uncertain write.
 expect(await page.evaluate(()=>reviewWriteCount)).toBe(2);
});

test('T8.4: stalled appeal lookup times out safely and allows retry',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await expect(page.locator('#appealsPanel')).toBeVisible();
 await page.clock.install();
 await page.evaluate(()=>{
  window.pendingAppeal=null;window.appealMode='pending';
  moderationFixture.from=()=>({
   select:()=>({
    eq(){return this},neq(){return this},order(){return this},
    limit(){
     if(appealMode==='pending')return new Promise(resolve=>window.pendingAppeal=resolve);
     return Promise.resolve({data:[{status:'waiting_on_staff',updated_at:'2026-11-01T18:30:00Z'}],error:null});
    }
   })
  });
 });
 await page.locator('#appealsRefresh').click();
 await expect.poll(()=>page.evaluate(()=>typeof pendingAppeal)).toBe('function');
 await expect(page.locator('#appealsRefresh')).toBeDisabled();
 await page.clock.fastForward(12050);
 await expect(page.locator('#appealsStatus')).toContainText('took too long. Refresh appeals to retry.');
 await expect(page.locator('#appealsRefresh')).toBeEnabled();
 await page.evaluate(()=>{
  appealMode='ready';
  pendingAppeal({data:[{status:'open',updated_at:'2026-11-01T00:00:00Z',body:'STALE PRIVATE CONTENT'}],error:null});
 });
 await expect(page.locator('#appealsList')).toBeEmpty();
 await expect(page.locator('#appealsPanel')).not.toContainText('STALE PRIVATE CONTENT');
 await page.locator('#appealsRefresh').click();
 await expect(page.locator('#appealsStatus')).toContainText('Showing 1 active moderation appeal');
 await expect(page.locator('#appealsList')).toContainText('Waiting for staff');
 await expect(page.locator('#appealsList')).toContainText('2026-11-01 18:30 UTC');
});


test('T8.4: stalled private review history times out, ignores late audit reasons and retries',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await page.clock.install();
 await page.evaluate(()=>{
  window.historyMode='pending';window.finishStalledHistory=null;
  const original=moderationFixture.rpc;
  moderationFixture.rpc=async(name,payload)=>{
   if(name!=='moderation_report_review_history')return original(name,payload);
   moderationCalls.push(name);
   if(historyMode==='pending')return new Promise(resolve=>window.finishStalledHistory=resolve);
   return {data:[{reviewed_at:'2026-11-02T06:00:00Z',previous_status:'open',next_status:'reviewing',review_reason:'Newly verified decision after retry'}],error:null};
  };
 });
 const history=page.locator('.review-history');
 await history.locator('summary').click();
 await expect.poll(()=>page.evaluate(()=>typeof finishStalledHistory)).toBe('function');
 await page.clock.fastForward(12050);
 await expect(history).toContainText('Review history took too long. Close and reopen to retry.');
 await page.evaluate(()=>{
  historyMode='ready';
  finishStalledHistory({data:[{reviewed_at:'2026-11-01T00:00:00Z',previous_status:'open',next_status:'resolved',review_reason:'STALE AUDIT REASON MUST NOT APPEAR'}],error:null});
 });
 await expect(history).not.toContainText('STALE AUDIT REASON MUST NOT APPEAR');
 await history.locator('summary').click();
 await history.locator('summary').click();
 await expect(history).toContainText('Newly verified decision after retry');
 await page.evaluate(()=>fireModerationAuth('SIGNED_OUT',null));
 await expect(page.locator('#reports')).toBeEmpty();
});

test('T8.2: stalled report queue refresh times out safely and allows retry',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await page.clock.install();
 await page.evaluate(()=>{
  window.resolveStalledReport=null;window.reportMode='pending';
  moderationFixture.rpc=async name=>{
   moderationCalls.push(name);
   if(name==='is_deckplay_moderator')return {data:true,error:null};
   if(name==='moderation_report_queue')return reportMode==='pending'
    ?new Promise(resolve=>window.resolveStalledReport=resolve)
    :{data:[{id:'fresh-report',reason:'Fresh synthetic report',details:'Current authorized evidence',status:'open'}],error:null};
   throw Error('Unexpected RPC '+name);
  };
 });
 await page.locator('#refreshReports').click();
 await expect.poll(()=>page.evaluate(()=>typeof resolveStalledReport)).toBe('function');
 await expect(page.locator('#refreshReports')).toBeDisabled();
 await expect(page.locator('#reports')).toBeEmpty();
 await page.clock.fastForward(12050);
 await expect(page.locator('#state')).toContainText('took too long. Refresh to retry.');
 await expect(page.locator('#refreshReports')).toBeEnabled();
 await expect(page.locator('#reports')).toBeEmpty();
 await page.evaluate(()=>{
  reportMode='ready';
  resolveStalledReport({data:[{id:'stale-report',details:'STALE PRIVATE REPORT',status:'open'}],error:null});
 });
 await expect(page.locator('#reports')).toBeEmpty();
 await expect(page.locator('#state')).not.toContainText('STALE PRIVATE REPORT');
 await page.locator('#refreshReports').click();
 await expect(page.locator('#reports')).toContainText('Current authorized evidence');
 await expect(page.locator('#reports')).not.toContainText('STALE PRIVATE REPORT');
});

test('T8.4: stalled moderator verification never writes and timed-out decisions remain unconfirmed',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await page.clock.install();
 await page.evaluate(()=>{
  window.finishDecisionMfa=null;
  moderationFixture.auth.mfa.getAuthenticatorAssuranceLevel=()=>new Promise(resolve=>window.finishDecisionMfa=resolve);
 });
 await page.getByRole('textbox',{name:'Reason for review action (required)'}).fill('Reviewed synthetic evidence and documented the reason.');
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'Resolve report',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>typeof finishDecisionMfa)).toBe('function');
 await expect(page.locator('#refreshReports')).toBeDisabled();
 await page.clock.fastForward(12050);
 await expect(page.locator('#state')).toContainText('No review action was sent');
 await expect(page.locator('#reports')).toBeEmpty();
 await expect(page.locator('#refreshReports')).toBeEnabled();
 expect(await page.evaluate(()=>moderationCalls.filter(name=>name==='review_deckplay_report').length)).toBe(0);
 await page.evaluate(()=>{
  finishDecisionMfa({data:{currentLevel:'aal2'},error:null});
  moderationFixture.auth.mfa.getAuthenticatorAssuranceLevel=async()=>({data:{currentLevel:'aal2'},error:null});
  window.finishDecisionWrite=null;window.writeSettled=false;
  moderationFixture.rpc=async(name)=>{
   moderationCalls.push(name);
   if(name==='is_deckplay_moderator')return {data:true,error:null};
   if(name==='moderation_report_queue')return {data:[{id:'synthetic-report',reason:'Counterfeit suspicion',details:'Fresh synthetic evidence',status:writeSettled?'resolved':'open',listing_id:null}],error:null};
   if(name==='review_deckplay_report')return new Promise(resolve=>window.finishDecisionWrite=resolve);
   throw Error('Unexpected RPC '+name);
  };
 });
 await expect(page.locator('#reports')).toBeEmpty();
 await page.locator('#refreshReports').click();
 await expect(page.locator('#reports')).toContainText('Fresh synthetic evidence');
 await page.getByRole('textbox',{name:'Reason for review action (required)'}).fill('New evidence reviewed before changing report status.');
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'Resolve report',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>typeof finishDecisionWrite)).toBe('function');
 await page.clock.fastForward(12050);
 await expect(page.locator('#actionStatus')).toContainText('Review outcome could not be confirmed after 12 seconds');
 await expect(page.locator('#state')).toContainText('outcome unconfirmed');
 await expect(page.locator('#reports')).toBeEmpty();
 await expect(page.locator('#refreshReports')).toBeEnabled();
 expect(await page.evaluate(()=>moderationCalls.filter(name=>name==='review_deckplay_report').length)).toBe(1);
 await page.evaluate(()=>{writeSettled=true;finishDecisionWrite({data:null,error:null})});
 await expect(page.locator('#reports')).toBeEmpty();
 await expect(page.locator('#actionStatus')).toContainText('Do not repeat');
 await page.locator('#refreshReports').click();
 await expect(page.locator('#reports')).toContainText('resolved');
 await expect(page.getByRole('button',{name:'Resolve report',exact:true})).toHaveCount(0);
 expect(await page.evaluate(()=>moderationCalls.filter(name=>name==='review_deckplay_report').length)).toBe(1);
});


test('T8.4: stale report snapshot cannot submit decisions until a fresh authorized read',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await page.clock.install();
 await page.clock.fastForward(301000);
 await page.getByRole('textbox',{name:'Reason for review action (required)'}).fill('Five-minute-old evidence must not authorize a decision.');
 await page.getByRole('button',{name:'Resolve report',exact:true}).click();
 await expect(page.locator('#state')).toContainText('Report snapshot expired');
 await expect(page.locator('#reports')).toBeEmpty();
 await expect(page.locator('#queueCoverage')).toContainText('older than five minutes');
 expect(await page.evaluate(()=>moderationCalls.filter(name=>name==='review_deckplay_report').length)).toBe(0);
 await page.locator('#refreshReports').click();
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await page.getByRole('textbox',{name:'Reason for review action (required)'}).fill('Freshly loaded synthetic evidence has been reviewed.');
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'Resolve report',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>moderationCalls.filter(name=>name==='review_deckplay_report').length)).toBe(1);
});

test('T8.2: live staff support totals fail closed and never cross account boundaries',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await expect(page.locator('#supportHealthPanel')).toBeVisible();
 await page.evaluate(()=>{
  window.supportHealthMode='ok';
  window.supportHealthQueries=[];
  moderationFixture.from=table=>{
   if(table!=='support_tickets')throw Error('Unexpected table');
   const query={safety:false,
    select(columns,options){
     if(columns!=='id'||options?.count!=='exact'||options?.head!==true)throw Error('Unexpected private fields');
     return this;
    },
    eq(column,value){
     if(column!=='category'||value!=='safety')throw Error('Unexpected support filter');
     this.safety=true;return this;
    },
    neq(column,value){
     if(column!=='status'||value!=='resolved')throw Error('Unexpected unresolved filter');
     supportHealthQueries.push({safety:this.safety});
     if(supportHealthMode==='error')return Promise.resolve({count:null,error:{message:'PRIVATE TICKET BODY must not display'}});
     if(supportHealthMode==='pending')return new Promise(resolve=>{window.completeSupportHealth=resolve});
     return Promise.resolve({count:this.safety?3:7,error:null});
    }};
   return query;
  };
 });
 await page.locator('#supportHealthRefresh').click();
 await expect(page.locator('#supportOpenCount')).toHaveText('7');
 await expect(page.locator('#supportSafetyCount')).toHaveText('3');
 await expect(page.locator('#supportHealthStatus')).toContainText('Live unresolved support totals verified');
 expect(await page.evaluate(()=>supportHealthQueries)).toEqual([{safety:false},{safety:true}]);
 await page.evaluate(()=>{supportHealthMode='error'});
 await page.locator('#supportHealthRefresh').click();
 await expect(page.locator('#supportHealthStatus')).toContainText('totals unavailable');
 await expect(page.locator('#supportOpenCount')).toHaveText('—');
 await expect(page.locator('#supportSafetyCount')).toHaveText('—');
 await expect(page.locator('#supportHealthStatus')).not.toContainText('PRIVATE TICKET BODY');
 await page.evaluate(()=>{supportHealthMode='pending'});
 await page.locator('#supportHealthRefresh').click();
 await expect.poll(()=>page.evaluate(()=>typeof completeSupportHealth)).toBe('function');
 await page.evaluate(()=>{
  fireModerationAuth('SIGNED_OUT',null);
  completeSupportHealth({count:999,error:null});
 });
 await expect(page.locator('#supportHealthPanel')).toBeHidden();
 await expect(page.locator('#supportOpenCount')).toHaveText('—');
 await expect(page.locator('#supportSafetyCount')).toHaveText('—');
 await expect(page.locator('#reports')).toBeEmpty();
});

test('T8.2: support count authorization revocation clears all private moderator data',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await expect(page.locator('#supportHealthPanel')).toBeVisible();
 await page.evaluate(()=>{
  moderationFixture.from=table=>{
   if(table!=='support_tickets')throw Error('Unexpected table');
   return {
    select(columns,options){
     if(columns!=='id'||options?.head!==true||options?.count!=='exact')throw Error('Unexpected private fields');
     return this;
    },
    eq(){return this},
    neq(){return Promise.resolve({count:null,error:{code:'42501',status:403,message:'PRIVATE ACCESS DENIED DETAILS'}})}
   };
  };
 });
 await page.locator('#supportHealthRefresh').click();
 await expect(page.locator('#state')).toContainText('Moderator access could not be verified');
 await expect(page.locator('#state')).not.toContainText('PRIVATE ACCESS DENIED DETAILS');
 await expect(page.locator('#reports')).toBeEmpty();
 await expect(page.locator('#incidentPanel')).toBeHidden();
 await expect(page.locator('#appealsPanel')).toBeHidden();
 await expect(page.locator('#supportHealthPanel')).toBeHidden();
 await expect(page.locator('#supportOpenCount')).toHaveText('—');
 await expect(page.locator('#supportSafetyCount')).toHaveText('—');
 await expect(page.locator('[data-report-filter="all"]')).toBeDisabled();
});


test('T8.5: incident handoff refuses stale health claims and expired prepared copies',async({page})=>{
  await page.clock.install({time:new Date('2026-11-02T15:00:00Z')});
  await moderator(page);
  await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
  await expect(page.locator('#incidentPanel')).toBeVisible();
  // A freshly loaded report snapshot is still current when the draft is prepared.
  await page.clock.fastForward(4*60*1000);
  await page.locator('#incidentPrepare').click();
  await expect(page.locator('#incidentSummary')).toHaveValue(/Moderation queue: Loaded; snapshot only/);
  await expect(page.locator('#incidentCopy')).toBeEnabled();
  // Snapshot crossed the five-minute freshness boundary while the draft was open.
  await page.clock.fastForward(61*1000);
  await page.locator('#incidentCopy').click();
  await expect(page.locator('#incidentSummary')).toHaveValue('');
  await expect(page.locator('#incidentCopy')).toBeDisabled();
  await expect(page.locator('#incidentStatus')).toContainText('Handoff snapshot expired');
  // A new handoff can be prepared for an outage, but it must label old health as stale.
  await page.locator('#incidentPrepare').click();
  const stale=await page.locator('#incidentSummary').inputValue();
  expect(stale).toContain('Moderation queue: Stale; last report check older than five minutes');
  expect(stale).not.toContain('Private synthetic evidence');
  await page.clock.fastForward(301000);
  await page.locator('#incidentCopy').click();
  await expect(page.locator('#incidentCopy')).toBeDisabled();
  await expect(page.locator('#incidentSummary')).toHaveValue('');
  await expect(page.locator('#incidentStatus')).toContainText('Handoff snapshot expired');
});


test('T8.2: contradictory independent support counts never show misleading staff totals',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await page.evaluate(()=>{
  window.supportCountMode='mismatch';
  moderationFixture.from=table=>{
   if(table!=='support_tickets')throw Error('Unexpected table');
   return {
    safety:false,
    select(columns,options){
     if(columns!=='id'||options?.head!==true||options?.count!=='exact')throw Error('Unsafe support projection');
     return this;
    },
    eq(column,value){
     if(column!=='category'||value!=='safety')throw Error('Unexpected category filter');
     this.safety=true;return this;
    },
    neq(column,value){
     if(column!=='status'||value!=='resolved')throw Error('Unexpected status filter');
     return Promise.resolve({count:this.safety?(supportCountMode==='mismatch'?4:2):3,error:null});
    }
   };
  };
 });
 await page.locator('#supportHealthRefresh').click();
 await expect(page.locator('#supportOpenCount')).toHaveText('—');
 await expect(page.locator('#supportSafetyCount')).toHaveText('—');
 await expect(page.locator('#supportHealthStatus')).toContainText('totals did not agree');
 await expect(page.locator('#supportHealthRefresh')).toBeEnabled();
 await page.locator('#incidentPrepare').click();
 await expect(page.locator('#incidentSummary')).toHaveValue(/Support queues: Unavailable/);
 await page.evaluate(()=>{supportCountMode='consistent'});
 await page.locator('#supportHealthRefresh').click();
 await expect(page.locator('#supportOpenCount')).toHaveText('3');
 await expect(page.locator('#supportSafetyCount')).toHaveText('2');
 await expect(page.locator('#supportHealthStatus')).toContainText('separate point-in-time counts');
 await expect(page.locator('#incidentSummary')).toHaveValue('');
 await page.evaluate(()=>fireModerationAuth('SIGNED_OUT',null));
 await expect(page.locator('#supportHealthPanel')).toBeHidden();
 await expect(page.locator('#supportOpenCount')).toHaveText('—');
 await expect(page.locator('#supportSafetyCount')).toHaveText('—');
});

test('T8.5: uncertain moderation decision clears prepared incident handoff',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await expect(page.locator('#appealsStatus')).toContainText('unavailable');
 await expect(page.locator('#supportHealthStatus')).toContainText('unavailable');
 await page.locator('#incidentPrepare').click();
 await expect(page.locator('#incidentSummary')).toHaveValue(/Moderation queue: Loaded/);
 await expect(page.locator('#incidentCopy')).toBeEnabled();
 await page.evaluate(()=>{
  const original=moderationFixture.rpc;
  moderationFixture.rpc=async(name,payload)=>name==='review_deckplay_report'
   ?{data:null,error:{message:'PRIVATE WRITE DETAILS MUST NOT LEAK'}}
   :original(name,payload);
 });
 await page.getByRole('textbox',{name:'Reason for review action (required)'}).fill('Evidence checked before synthetic decision.');
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'Resolve report',exact:true}).click();
 await expect(page.locator('#state')).toContainText('outcome unconfirmed');
 await expect(page.locator('#incidentSummary')).toHaveValue('');
 await expect(page.locator('#incidentCopy')).toBeDisabled();
 await expect(page.locator('#incidentStatus')).toContainText('Queue state changed');
 await page.locator('#incidentPrepare').click();
 await expect(page.locator('#incidentSummary')).toHaveValue(/Moderation queue: Unavailable/);
 await expect(page.locator('#incidentSummary')).not.toHaveValue(/Private synthetic evidence|PRIVATE WRITE DETAILS/);
});


test('T8.5: copying a prepared incident handoff rechecks live staff MFA and role',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await page.evaluate(()=>{
  window.copiedHandoffs=[];
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
   writeText:async value=>{copiedHandoffs.push(value)}
  }});
 });
 await page.locator('#incidentPrepare').click();
 await expect(page.locator('#incidentCopy')).toBeEnabled();
 const checksBefore=await page.evaluate(()=>moderationCalls.filter(name=>name==='is_deckplay_moderator').length);
 await page.locator('#incidentCopy').click();
 await expect(page.locator('#incidentStatus')).toContainText('Handoff copied');
 expect(await page.evaluate(()=>moderationCalls.filter(name=>name==='is_deckplay_moderator').length)).toBeGreaterThan(checksBefore);
 const copied=await page.evaluate(()=>copiedHandoffs);
 expect(copied).toHaveLength(1);
 expect(copied[0]).toContain('OPERATOR INCIDENT HANDOFF');
 expect(copied[0]).not.toContain('Private synthetic evidence');

 // Revocation after the handoff was prepared must never reuse cached staff access.
 await page.evaluate(()=>{
  const original=moderationFixture.rpc;
  moderationFixture.rpc=async(name,payload)=>name==='is_deckplay_moderator'
   ?{data:false,error:null}:original(name,payload);
 });
 await page.locator('#incidentPrepare').click();
 await page.locator('#incidentCopy').click();
 await expect(page.locator('#state')).toContainText('Access restricted to DeckPlay moderators');
 await expect(page.locator('#incidentPanel')).toBeHidden();
 await expect(page.locator('#incidentSummary')).toHaveValue('');
 expect(await page.evaluate(()=>copiedHandoffs)).toHaveLength(1);
});


test('T8.5: report queue settlement invalidates prepared loading-state handoff',async({page})=>{
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 // Model a queue request that remains pending after moderator verification.
 // Staff can document an outage while loading, but the draft must be cleared
 // when that same request settles, whether it succeeds or fails.
 await page.evaluate(()=>{
  window.pendingReportQueues=[];
  moderationFixture.rpc=async name=>{
   moderationCalls.push(name);
   if(name==='is_deckplay_moderator')return {data:true,error:null};
   if(name==='moderation_report_queue')return new Promise(resolve=>pendingReportQueues.push(resolve));
   throw Error('Unexpected write RPC');
  };
 });
 for(const outcome of ['success','error']){
  await page.locator('#refreshReports').click();
  await expect.poll(()=>page.evaluate(()=>pendingReportQueues.length)).toBe(1);
  await expect(page.locator('#incidentPanel')).toBeVisible();
  await expect(page.locator('#state')).toContainText('Loading private report queue');
  await expect(page.locator('#appealsStatus')).toContainText('unavailable');
  await expect(page.locator('#supportHealthStatus')).toContainText('unavailable');
  await page.locator('#incidentPrepare').click();
  await expect(page.locator('#incidentSummary')).toHaveValue(/Moderation queue: Still loading/);
  await expect(page.locator('#incidentCopy')).toBeEnabled();
  await page.evaluate(result=>{
   pendingReportQueues.shift()(result==='success'
    ?{data:[{id:'settled-report',reason:'Synthetic review',details:'Private settled evidence',status:'open'}],error:null}
    :{data:null,error:{message:'PRIVATE BACKEND ERROR'}});
  },outcome);
  await expect(page.locator('#state')).toContainText(outcome==='success'?'1 report returned':'Private report queue unavailable');
  await expect(page.locator('#incidentSummary')).toHaveValue('');
  await expect(page.locator('#incidentCopy')).toBeDisabled();
  await expect(page.locator('#incidentStatus')).toContainText(outcome==='success'?'Queue state changed':'Report queue unavailable');
  await expect(page.locator('#incidentStatus')).not.toContainText('PRIVATE BACKEND ERROR');
 }
});

test('T8.2: idle private report evidence expires without a review action',async({page})=>{
 await page.clock.install();
 await moderator(page);
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
 await page.locator('#incidentPrepare').click();
 await expect(page.locator('#incidentSummary')).toHaveValue(/Moderation queue: Loaded/);
 await page.clock.fastForward(300001);
 await expect(page.locator('#reports')).toBeEmpty();
 await expect(page.locator('#state')).toContainText('Private report snapshot expired');
 await expect(page.locator('#actionStatus')).toContainText('cleared automatically');
 await expect(page.locator('[data-report-filter="all"]')).toBeDisabled();
 await expect(page.locator('#incidentSummary')).toHaveValue('');
 await expect(page.locator('#incidentCopy')).toBeDisabled();
 await expect(page.locator('#refreshReports')).toBeEnabled();
 expect(await page.evaluate(()=>moderationCalls)).not.toContain('review_deckplay_report');
 await page.locator('#refreshReports').click();
 await expect(page.locator('#reports')).toContainText('Private synthetic evidence');
});
