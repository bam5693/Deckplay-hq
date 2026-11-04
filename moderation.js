/* UI privacy safeguards supplement server authorization; never grant roles here. */
(() => {
 const state=document.getElementById('state'),out=document.getElementById('reports'),status=document.getElementById('actionStatus');
 const refresh=document.getElementById('refreshReports'),coverage=document.getElementById('queueCoverage');
 const filters=[...document.querySelectorAll('[data-report-filter]')];
 const incident=document.getElementById('incidentPanel'),incidentKind=document.getElementById('incidentKind');
 const incidentImpact=document.getElementById('incidentImpact'),incidentPrepare=document.getElementById('incidentPrepare');
 const incidentCopy=document.getElementById('incidentCopy'),incidentSummary=document.getElementById('incidentSummary');
 const incidentStatus=document.getElementById('incidentStatus');
 const appealsPanel=document.getElementById('appealsPanel'),appealsList=document.getElementById('appealsList');
 const appealsStatus=document.getElementById('appealsStatus'),appealsRefresh=document.getElementById('appealsRefresh');
 const supportPanel=document.getElementById('supportHealthPanel'),supportStatus=document.getElementById('supportHealthStatus');
 const supportRefresh=document.getElementById('supportHealthRefresh'),supportOpen=document.getElementById('supportOpenCount'),supportSafety=document.getElementById('supportSafetyCount');
 const client=window.supabase.createClient('https://yffruutknztvdyioovmp.supabase.co','sb_publishable_cHzM8sQmrqfcCH8lhESytg_FMJrQtCX');
 let generation=0,authorizedUser=null,busy=false,reportsSnapshot=[],reportFilter='all',appealsRequest=0,supportRequest=0;
 // Unsent review reasons live only in memory for this authorized page visit.
 // Never restore them against changed evidence, another account or a denied read.
 let reviewDrafts=new Map();
 function evidenceFingerprint(report){
  return JSON.stringify([report.status,report.reason,report.details,report.listing_id,report.reported_id,report.created_at]);
 }
 function rememberVisibleReviewDrafts(){
  if(!authorizedUser)return;
  const byId=new Map(reportsSnapshot.map(report=>[String(report.id),report]));
  out.querySelectorAll('section.card[data-report-id]').forEach(card=>{
   const report=byId.get(card.dataset.reportId),input=card.querySelector('textarea');
   if(!report||!input)return;
   if(input.value.trim())reviewDrafts.set(String(report.id),{fingerprint:evidenceFingerprint(report),value:input.value});
   else reviewDrafts.delete(String(report.id));
  });
 }
 let queueState='not checked',queueCheckedAt=null,appealQueueState='not checked',appealCheckedAt=null,supportQueueState='not checked',supportCheckedAt=null;
 let incidentPreparedAt=0,incidentFreshness='';
 let supportExpiryTimer=null,reviewExpiryTimer=null;
 // A successful read is a point-in-time observation, not perpetual health.
 function healthIsStale(checkedAt){
  const age=Date.now()-Date.parse(checkedAt||'');
  return Number.isFinite(age)&&(age>300000||age<0);
 }
 function incidentFreshnessSignature(){
  // Bind the prepared handoff to both observed health and exact queue states.
  // Null timestamps alone cannot distinguish a failed queue from an unchecked one.
  return [[queueState,queueCheckedAt],[appealQueueState,appealCheckedAt],[supportQueueState,supportCheckedAt]]
   .map(([state,checkedAt])=>[state,checkedAt||'none',healthIsStale(checkedAt)?'stale':'current'].join(':')).join('|');
 }
 function selectFilter(value){reportFilter=value;filters.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.reportFilter===value)))}
 function clearPrivate(){
  clearTimeout(supportExpiryTimer);supportExpiryTimer=null;
  clearTimeout(reviewExpiryTimer);reviewExpiryTimer=null;
  ++appealsRequest;++supportRequest;authorizedUser=null;busy=false;reportsSnapshot=[];reviewDrafts=new Map();queueState='not checked';queueCheckedAt=null;appealQueueState='not checked';appealCheckedAt=null;supportQueueState='not checked';supportCheckedAt=null;
  out.replaceChildren();status.textContent='';coverage.textContent='';refresh.disabled=false;
  filters.forEach(button=>button.disabled=true);
  incident.hidden=true;incidentSummary.value='';incidentStatus.textContent='';incidentCopy.disabled=true;incidentPreparedAt=0;incidentFreshness='';
  incidentKind.selectedIndex=0;incidentImpact.selectedIndex=0;
  appealsPanel.hidden=true;appealsList.replaceChildren();appealsStatus.textContent='';appealsRefresh.disabled=true;
  supportPanel.hidden=true;supportStatus.textContent='';supportOpen.textContent='—';supportSafety.textContent='—';supportRefresh.disabled=true;
 }
 function controls(disabled){out.querySelectorAll('button,textarea').forEach(control=>control.disabled=disabled);refresh.disabled=disabled;filters.forEach(button=>button.disabled=disabled)}
 function deny(message){const error=Error(message);error.accessDenied=true;throw error}
 async function verifyAccess(active){
  const {data,error}=await client.auth.getUser();
  if(!active())return null;
  if(error||!data?.user)deny('Sign in to DeckPlay first, then return to this page.');
  const assurance=await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if(!active())return null;
  if(assurance.error||assurance.data?.currentLevel!=='aal2')deny('MFA required. Use the authenticator setup link to set up or verify two-factor authentication before using moderator tools.');
  const role=await client.rpc('is_deckplay_moderator');
  if(!active())return null;
  if(role.error||role.data!==true)deny('Access restricted to DeckPlay moderators. Moderator services must be configured before this queue can be used.');
  return data.user.id;
 }
 // Appeals are existing private support tickets, never report decisions.
 // Fetch only status/timestamps under the existing MFA-aware staff RLS policy.
 async function loadAppeals(version,userId){
  const request=++appealsRequest;
  let expired=false,timeout;
  const current=()=>request===appealsRequest&&version===generation&&authorizedUser===userId&&!appealsPanel.hidden&&!document.hidden;
  const active=()=>current()&&!expired;
  if(!active())return;
  appealsRefresh.disabled=true;appealsList.replaceChildren();
  appealQueueState='loading';appealCheckedAt=null;invalidateIncidentDraft();
  appealsStatus.textContent='Verifying staff access to private appeals…';
  try{
   // A stalled mobile request must not permanently disable retry. The late
   // response is ignored, including if it arrives after another account signs in.
   const result=await Promise.race([
    (async()=>{
     const verified=await verifyAccess(active);if(!active())return null;
     if(verified!==userId)deny('Moderator account changed. Refresh to retry.');
     return client.from('support_tickets')
      .select('status,updated_at')
      .eq('category','safety')
      .eq('subject','Request a moderation review')
      .neq('status','resolved')
      .order('updated_at',{ascending:true})
      .order('id',{ascending:true})
      .limit(21);
    })(),
    new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Appeal lookup timed out')),12000)})
   ]);
   if(!active())return;
   if(!result)throw Error('Appeal queue unavailable');
   const {data,error}=result;
   if(error)throw error;
   if(!Array.isArray(data))throw Error('Appeal queue unavailable');
   appealQueueState=data.length>20?'bounded snapshot':'snapshot loaded';appealCheckedAt=new Date().toISOString();invalidateIncidentDraft();
   const statuses={open:'Open',waiting_on_staff:'Waiting for staff',waiting_on_user:'Waiting for requester'};
   for(const ticket of data.slice(0,20)){
    const item=document.createElement('li');
    const date=Date.parse(ticket.updated_at);
    const when=Number.isFinite(date)?new Date(date).toISOString().slice(0,16).replace('T',' ')+' UTC':'Update time unavailable';
    item.textContent=(statuses[ticket.status]||'Status unavailable')+' · Last updated '+when;
    appealsList.append(item);
   }
   appealsStatus.textContent=!data.length?'No active moderation appeal requests found.':
    data.length>20?'Showing the 20 longest-waiting active appeals (oldest update first); more requests exist beyond this snapshot. Open Help & support → Safety queue to respond.':
    'Showing '+data.length+' active moderation appeal request(s), oldest update first. Open Help & support → Safety queue to respond.';
  }catch(error){
   if(!current())return;
   if(error.message==='Appeal lookup timed out')expired=true;
   appealQueueState='unavailable';appealCheckedAt=null;invalidateIncidentDraft();
   appealsList.replaceChildren();
   if(error.accessDenied||error.code==='42501'||error.status===401||error.status===403){
    ++generation;clearPrivate();
    state.textContent=error.accessDenied?error.message:'Moderator access could not be verified. Refresh to retry.';
   }else appealsStatus.textContent=expired?'Private appeal lookup took too long. Refresh appeals to retry.':'Private appeal requests unavailable. Refresh appeals to retry.';
  }finally{clearTimeout(timeout);if(current())appealsRefresh.disabled=false}
 }
 // Staff-only, RLS-scoped HEAD counts; no ticket body, owner ID or subject is fetched.
 // Keep this independent from moderation and appeal availability.
 async function loadSupportHealth(version,userId){
  const request=++supportRequest;
  let expired=false,timeout;
  const current=()=>request===supportRequest&&version===generation&&authorizedUser===userId&&!supportPanel.hidden&&!document.hidden;
  const active=()=>current()&&!expired;
  if(!active())return;
  clearTimeout(supportExpiryTimer);supportExpiryTimer=null;
  supportRefresh.disabled=true;supportOpen.textContent='—';supportSafety.textContent='—';
  supportQueueState='loading';supportCheckedAt=null;invalidateIncidentDraft();
  supportStatus.textContent='Verifying staff access to live support queue totals…';
  try{
   const result=await Promise.race([
    (async()=>{
     const verified=await verifyAccess(active);
     if(!active())return null;
     if(verified!==userId)deny('Moderator account changed. Refresh to retry.');
     return Promise.all([
      client.from('support_tickets').select('id',{count:'exact',head:true}).neq('status','resolved'),
      client.from('support_tickets').select('id',{count:'exact',head:true}).eq('category','safety').neq('status','resolved')
     ]);
    })(),
    new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Support health timed out')),12000)})
   ]);
   if(!active())return;
   if(!Array.isArray(result)||result.length!==2)throw Error('Support health unavailable');
   // Do not mask permission revocation as a generic count failure: it must
   // immediately scrub previously loaded moderator evidence and controls.
   for(const row of result){
    if(row?.error)throw row.error;
    if(!Number.isSafeInteger(row?.count)||row.count<0)throw Error('Support health unavailable');
   }
   // Independent HEAD counts are not one transaction. Never display a safety
   // subset larger than the overall unresolved count, even during updates.
   if(result[1].count>result[0].count)throw Error('Inconsistent support snapshots');
   supportOpen.textContent=String(result[0].count);
   supportSafety.textContent=String(result[1].count);
   supportQueueState='snapshot loaded';supportCheckedAt=new Date().toISOString();invalidateIncidentDraft();
   supportStatus.textContent='Unresolved support totals checked for this staff session. Safety is included in the overall total; these are separate point-in-time counts, not a transaction.';
   // Counts are a temporary observation, not live analytics. Hide them after
   // five minutes even when an operator leaves this tab open and idle.
   const checkedAt=supportCheckedAt;
   supportExpiryTimer=setTimeout(()=>{
    if(!current()||supportCheckedAt!==checkedAt||supportQueueState!=='snapshot loaded')return;
    supportQueueState='stale snapshot';
    supportOpen.textContent='—';supportSafety.textContent='—';
    supportStatus.textContent='Support totals are older than five minutes and are hidden. Refresh support queue health for current counts.';
    invalidateIncidentDraft();
   },300001);
  }catch(error){
   if(!current())return;
   if(error.message==='Support health timed out')expired=true;
   supportOpen.textContent='—';supportSafety.textContent='—';
   supportQueueState='unavailable';supportCheckedAt=null;invalidateIncidentDraft();
   if(error.accessDenied||error.code==='42501'||error.status===401||error.status===403){
    ++generation;clearPrivate();
    state.textContent=error.accessDenied?error.message:'Moderator access could not be verified. Refresh to retry.';
   }else supportStatus.textContent=expired?'Support queue check took too long. Refresh support health to retry.':error.message==='Inconsistent support snapshots'?'Support totals did not agree. Refresh to check again; no counts are displayed.':'Support queue totals unavailable. Refresh support health to retry.';
  }finally{clearTimeout(timeout);if(current())supportRefresh.disabled=false}
 }
 async function load(){
  rememberVisibleReviewDrafts();
  const previousUser=authorizedUser,previousDrafts=new Map(reviewDrafts);
  const version=++generation;let expired=false,timeout;
  const current=()=>version===generation&&!document.hidden;
  const active=()=>current()&&!expired;
  clearPrivate();refresh.disabled=true;state.textContent='Checking your moderator access…';
  try{
   // Bound authorization and the private queue read together. If verification
   // returns late, it must not start a new report query after the deadline.
   const deadline=new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Private report queue timed out')),12000)});
   const userId=await Promise.race([verifyAccess(active),deadline]);if(!userId||!active())return;
   // Verified staff may prepare a safe incident handoff even if the queue RPC fails.
   // The panel contains no report data and is hidden on any role/MFA failure.
   authorizedUser=userId;incident.hidden=false;appealsPanel.hidden=false;supportPanel.hidden=false;
   void loadAppeals(version,userId);void loadSupportHealth(version,userId);queueState='loading';queueCheckedAt=null;
   state.textContent='Loading private report queue…';
   const {data,error}=await Promise.race([client.rpc('moderation_report_queue'),deadline]);
   if(!active())return;if(error)throw error;
   if(!Array.isArray(data))throw Error('Moderator queue is unavailable.');
   reportsSnapshot=data;queueState=data.length>=100?'bounded snapshot':'snapshot loaded';queueCheckedAt=new Date().toISOString();
   // The queue may settle after staff prepared a handoff during its loading state.
   // Invalidate that handoff immediately; a copy-time freshness check alone
   // leaves an outdated draft visible until the operator clicks Copy.
   invalidateIncidentDraft();
   // Keep only notes for the same verified moderator and identical report evidence.
   // Changed status/details and reports omitted from this snapshot lose old notes.
   if(previousUser===userId)for(const report of data){
    const draft=previousDrafts.get(String(report.id));
    if(draft&&draft.fingerprint===evidenceFingerprint(report))reviewDrafts.set(String(report.id),draft);
   }
   filters.forEach(button=>button.disabled=false);
   state.textContent=data.length?data.length+(data.length===1?' report':' reports')+' returned by the private queue. Reports are allegations, not proof of wrongdoing.':'No reports returned by the private queue.';
   // The server RPC returns at most 100 reports, sorted open first. Never
   // present that bounded snapshot as a complete database-wide total.
   coverage.textContent=data.length>=100
    ?'Showing the first 100 reports, prioritized by open, then reviewing, then resolved. More reports may exist. Refresh to check for changes.'
    :'Queue snapshot loaded. Refresh to check for new or updated reports.';
   renderSnapshot();
   armReviewExpiry(version,userId,queueCheckedAt);
  }catch(error){if(current()){
   if(error.message==='Private report queue timed out'){
    expired=true;
    if(!authorizedUser)clearPrivate();
    else{
     reportsSnapshot=[];out.replaceChildren();coverage.textContent='';status.textContent='';
     filters.forEach(button=>button.disabled=true);
     queueState='unavailable';queueCheckedAt=null;
     invalidateIncidentDraft();
     incidentStatus.textContent='Report queue timed out; prepare a handoff or retry.';
    }
    state.textContent='Private report queue took too long. Refresh to retry.';
   }else if(error.accessDenied||!authorizedUser||error.code==='42501'||error.status===401||error.status===403){
    clearPrivate();state.textContent=error.accessDenied?error.message:'Moderator access could not be verified. Refresh to retry.';
   }else{
    // Keep only the verified operator's generic recovery panel, not failed/stale evidence.
    reportsSnapshot=[];out.replaceChildren();coverage.textContent='';status.textContent='';
    filters.forEach(button=>button.disabled=true);
    queueState='unavailable';queueCheckedAt=null;
    invalidateIncidentDraft();
    incidentStatus.textContent='Report queue unavailable; prepare a handoff or retry.';
    state.textContent='Private report queue unavailable. Refresh to retry.';
   }
  }}finally{clearTimeout(timeout);if(current())refresh.disabled=false}
 }
 // An unconfirmed server write may still complete. Never leave the stale
 // decision buttons or evidence available for an immediate duplicate action.
 function markReviewUnconfirmed(message){
  reportsSnapshot=[];reviewDrafts=new Map();out.replaceChildren();
  coverage.textContent='';filters.forEach(control=>control.disabled=true);
  queueState='unavailable';queueCheckedAt=null;invalidateIncidentDraft();
  state.textContent='Moderation decision outcome unconfirmed. Refresh the queue and inspect status/history before any further action.';
  status.textContent=message;
 }
 // Decisions require evidence from a recent authorized queue read, not a
 // report left open for hours. A stale snapshot cannot initiate a write.
 function freshReviewSnapshot(){
  const age=Date.now()-Date.parse(queueCheckedAt||'');
  return (queueState==='snapshot loaded'||queueState==='bounded snapshot')&&Number.isFinite(age)&&age>=0&&age<=300000;
 }
 function expireReviewSnapshot(automatic=false){
  clearTimeout(reviewExpiryTimer);reviewExpiryTimer=null;
  reportsSnapshot=[];reviewDrafts=new Map();out.replaceChildren();
  filters.forEach(control=>control.disabled=true);
  queueState='stale snapshot';invalidateIncidentDraft();
  coverage.textContent='Report evidence is older than five minutes and has been removed. Refresh the private queue before deciding.';
  state.textContent='Private report snapshot expired. Refresh private report queue before making a moderation decision.';
  status.textContent=automatic
   ?'Private report details and review controls were cleared automatically. Refresh before reviewing.'
   :'No review action was sent. Refresh and review current evidence before trying again.';
  if(!busy)refresh.disabled=false;
 }
 // Private report evidence must not remain on an unattended, still-visible tab
 // indefinitely. The action-time freshness guard alone does not hide it.
 function armReviewExpiry(version,userId,checkedAt){
  clearTimeout(reviewExpiryTimer);
  const expire=()=>{
   if(version!==generation||authorizedUser!==userId||document.hidden||queueCheckedAt!==checkedAt||
      (queueState!=='snapshot loaded'&&queueState!=='bounded snapshot'))return;
   const age=Date.now()-Date.parse(checkedAt);
   if(!Number.isFinite(age)||age<0||age<=300000){
    reviewExpiryTimer=setTimeout(expire,1000);return;
   }
   // A pending decision has its own bounded result/recovery path. Avoid
   // overwriting that outcome with a misleading idle-expiration message.
   if(busy){reviewExpiryTimer=setTimeout(expire,1000);return}
   expireReviewSnapshot(true);
  };
  reviewExpiryTimer=setTimeout(expire,300001);
 }
 async function act(button,name,payload,question){
  if(busy||!authorizedUser)return;
  if(!freshReviewSnapshot()){expireReviewSnapshot();return}
  const version=generation,userId=authorizedUser;
  let expired=false,writeStarted=false,timer=null;
  const current=()=>version===generation&&authorizedUser===userId&&!document.hidden;
  const active=()=>current()&&!expired;
  if(!confirm(question))return;
  // Confirmation may remain open until the evidence expires.
  if(!freshReviewSnapshot()){expireReviewSnapshot();return}
  busy=true;controls(true);
  // A decision may be in flight or its outcome uncertain. An incident draft
  // prepared before/during the write must not describe that queue as healthy.
  invalidateIncidentDraft();
  incidentStatus.textContent='Moderation decision in progress. Wait for the outcome before preparing a handoff.';
  status.textContent='Verifying moderator access…';
  // Both the pre-write role/MFA check and the write itself must have a deadline.
  // A late role check must NEVER initiate a write; a late write is unconfirmed,
  // not a failure that can be retried automatically.
  async function bounded(promise,message){
   try{return await Promise.race([promise,new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(Error(message)),12000);
   })])}finally{clearTimeout(timer);timer=null}
  }
  try{
   const verified=await bounded(verifyAccess(active),'Moderator access timed out');
   if(!active())return;
   if(verified!==userId)deny('Your account changed. Reload the moderation queue.');
   if(!freshReviewSnapshot()){expired=true;expireReviewSnapshot();return}
   writeStarted=true;
   const {error}=await bounded(client.rpc(name,payload),'Moderation write timed out');
   if(!active())return;
   if(error)throw error;
   // A successful write and a successful follow-up read are separate outcomes.
   // Never imply that the decision failed merely because the queue refresh failed.
   const reloadVersion=version+1;
   await load();
   if(generation===reloadVersion&&authorizedUser===userId&&!document.hidden){
    if(queueState==='snapshot loaded'||queueState==='bounded snapshot')
     status.textContent='Review action recorded. Current report queue reloaded.';
    else if(queueState==='unavailable')
     status.textContent='Review action recorded, but the queue could not be reloaded. Do not repeat the action until you verify the report status and review history.';
   }
  }catch(error){if(current()){
   if(error.message==='Moderator access timed out'){
    expired=true;++generation;clearPrivate();
    state.textContent='Moderator access check took too long. No review action was sent. Refresh to verify access again.';
   }else if(error.message==='Moderation write timed out'){
    expired=true;
    // The server might still commit the original write. Remove old action
    // controls and evidence; require a fresh queue read before any new choice.
    markReviewUnconfirmed('Review outcome could not be confirmed after 12 seconds. The original decision may still finish. Do not repeat it without checking the current report and audit history.');
   }else if(error.accessDenied||error.code==='42501'||error.status===401||error.status===403){
    ++generation;clearPrivate();
    state.textContent=error.accessDenied?error.message:'Moderator access could not be verified. Refresh to retry.';
   }else if(error.code==='40001'||error.code==='P0002'){
    // Another moderator may have changed/deleted this report. Do not retry
    // the write automatically against a status the operator has not reviewed.
    await load();
    if(authorizedUser===userId&&(queueState==='snapshot loaded'||queueState==='bounded snapshot'))
     status.textContent='Report changed or is no longer available. Queue refreshed; review the current evidence and status before taking another action. No change was made by this attempt.';
   }else if(writeStarted){
    // Transport/RPC errors are not proof the server rejected the decision.
    // Fail closed until the operator independently reloads current evidence.
    expired=true;
    markReviewUnconfirmed('Review outcome could not be confirmed. Refresh and check the current report status and history before trying again; do not immediately repeat the action.');
   }else status.textContent='Moderator access could not be verified. Refresh before trying again.';
  }}
  finally{
   clearTimeout(timer);
   if(current()){busy=false;if(!expired)controls(false);else refresh.disabled=false}
  }
 }
 function renderSnapshot(){
  if(!authorizedUser)return;
  out.replaceChildren();
  const visible=reportFilter==='all'?reportsSnapshot:reportsSnapshot.filter(report=>report.status===reportFilter);
  const total=reportsSnapshot.length;
  state.textContent=total?total+(total===1?' report':' reports')+' returned by the private queue. Reports are allegations, not proof of wrongdoing.':'No reports returned by the private queue.';
  if(reportFilter!=='all')state.textContent+=' Showing '+visible.length+' '+reportFilter+' in the returned snapshot.';
  if(!visible.length&&total){
   const note=document.createElement('p');note.className='card';
   note.textContent='No '+reportFilter+' reports in the returned snapshot.'+(total>=100?' Other reports may exist beyond the first 100.':'');
   out.append(note);
  }
  for(const report of visible)renderReport(report);
 }

 // Read-only audit history is fetched on demand, after a fresh AAL2/role check.
 // No moderator identity, session ID, or report contents are returned by this RPC.
 function appendReviewHistory(card,report){
  const history=document.createElement('details');history.className='review-history';
  const summary=document.createElement('summary');summary.textContent='View private review history (latest 20)';
  const message=document.createElement('p');message.setAttribute('role','status');message.setAttribute('aria-live','polite');
  const entries=document.createElement('ol');
  history.append(summary,message,entries);card.append(history);
  let request=0;
  history.addEventListener('toggle',()=>{
   const token=++request;
   entries.replaceChildren();
   if(!history.open){message.textContent='';return}
   const version=generation,userId=authorizedUser;
   let expired=false,timeout;
   const current=()=>token===request&&version===generation&&userId===authorizedUser&&history.isConnected&&history.open&&!document.hidden;
   const active=()=>current()&&!expired;
   void (async()=>{
    message.textContent='Verifying access to private review history…';
    try{
     // Recheck access and fetch audit history within one bounded request.
     // A late authorization result must not start a new audit read.
     const result=await Promise.race([
      (async()=>{
       const verified=await verifyAccess(active);if(!active())return null;
       if(verified!==userId)deny('Moderator account changed. Refresh to retry.');
       return client.rpc('moderation_report_review_history',{p_report_id:report.id});
      })(),
      new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Review history timed out')),12000)})
     ]);
     if(!active())return;
     if(!result)throw Error('History unavailable');
     const {data,error}=result;
     if(error)throw error;
     if(!Array.isArray(data))throw Error('History unavailable');
     if(!data.length){message.textContent='No recorded status decisions for this report.';return}
     for(const event of data.slice(0,20)){
      const item=document.createElement('li');
      const when=Date.parse(event.reviewed_at);
      const date=Number.isFinite(when)?new Date(when).toLocaleString():'Date unavailable';
      item.textContent=date+' — '+String(event.previous_status||'unknown')+' → '+String(event.next_status||'unknown')+'. Reason: '+String(event.review_reason||'No reason recorded.');
      entries.append(item);
     }
     message.textContent=data.length>=20?'Showing the latest 20 recorded status decisions.':'Showing '+data.length+' recorded status decision(s).';
    }catch(error){
     if(!current())return;
     if(error.message==='Review history timed out')expired=true;
     entries.replaceChildren();
     if(error.accessDenied||error.code==='42501'||error.status===401||error.status===403){
      ++generation;clearPrivate();
      state.textContent=error.accessDenied?error.message:'Moderator access could not be verified. Refresh to retry.';
     }else message.textContent=expired?'Review history took too long. Close and reopen to retry.':'Review history unavailable. Close and reopen to retry.';
    }finally{clearTimeout(timeout)}
   })();
  });
 }
 function renderReport(report){
  const card=document.createElement('section');card.className='card';card.dataset.reportId=String(report.id);
  const heading=document.createElement('h2');heading.textContent=report.reason||'Report';card.append(heading);
  for(const [label,value] of Object.entries({Status:report.status,Created:report.created_at,Details:report.details,Listing:report.listing_id,'Reported user':report.reported_id,'Report ID':report.id})){
   const row=document.createElement('p'),title=document.createElement('strong');title.textContent=label+': ';row.append(title,document.createTextNode(String(value??'—')));card.append(row);
  }
  const supportedStatus=report.status==='open'||report.status==='reviewing'||report.status==='resolved';
  const reasonLabel=document.createElement('label');reasonLabel.textContent='Reason for review action (required)';
  const reviewReason=document.createElement('textarea');reviewReason.maxLength=1000;reviewReason.rows=3;reviewReason.placeholder='Explain the evidence and review decision';
  const saved=reviewDrafts.get(String(report.id));
  if(saved?.fingerprint===evidenceFingerprint(report))reviewReason.value=saved.value;
  reasonLabel.append(reviewReason);if(supportedStatus)card.append(reasonLabel);
  else {const warning=document.createElement('p');warning.textContent='Unrecognized report status. Refresh the queue before taking a review action.';card.append(warning)}
  const actions=document.createElement('div');actions.className='controls';
  for(const [label,next] of [['Mark reviewing','reviewing'],['Resolve report','resolved'],['Reopen','open']]){
   // The SQL RPC silently ignores same-status writes; do not offer a fake success action.
   if(!supportedStatus||next===report.status)continue;
   const button=document.createElement('button');button.type='button';button.textContent=label;
   button.addEventListener('click',()=>{
    const reason=reviewReason.value.trim();
    if(reason.length<8){status.textContent='Enter a moderation reason of 8–1,000 characters before changing this report.';reviewReason.focus();return}
    act(button,'review_deckplay_report',{p_report_id:report.id,p_status:next,p_reason:reason,p_expected_status:report.status},'Change report status to '+next+'? This reason will be recorded in the private audit log.');
   });
   actions.append(button);
  }
  if(report.listing_id){
   const note=document.createElement('p');note.textContent='Listing removal is not available yet. Reviewing a report does not remove its listing.';card.append(note);
  }
  if(actions.children.length)card.append(actions);
  appendReviewHistory(card,report);out.append(card);
 }
 const allowedIssues=new Set([...incidentKind.options].map(option=>option.value));
 const allowedImpacts=new Set([...incidentImpact.options].map(option=>option.value));
 function clearIncidentDraft(){incidentSummary.value='';incidentCopy.disabled=true;incidentStatus.textContent='';incidentPreparedAt=0;incidentFreshness=''}
 function invalidateIncidentDraft(){
  if(!incidentSummary.value)return;
  clearIncidentDraft();incidentStatus.textContent='Queue state changed. Prepare a new handoff with the latest verified health.';
 }
 incidentKind.addEventListener('change',clearIncidentDraft);
 incidentImpact.addEventListener('change',clearIncidentDraft);
 incidentPrepare.addEventListener('click',()=>{
  if(!authorizedUser||incident.hidden||document.hidden)return;
  if(busy){
   incidentStatus.textContent='Wait for the moderation decision outcome before preparing a handoff.';
   return;
  }
  const issue=incidentKind.value,impact=incidentImpact.value;
  if(!allowedIssues.has(issue)||!allowedImpacts.has(impact))return;
  const host=window.location.hostname;
  const environment=host==='deckplayhq.com'||host==='www.deckplayhq.com'?'PUBLIC PRODUCTION (no actions authorized)'
   :host==='deckplay-hq-staging.cstivers56.workers.dev'?'PRIVATE STAGING'
   :host==='localhost'||host==='127.0.0.1'?'LOCAL PREVIEW (synthetic)'
   :'UNVERIFIED ORIGIN — confirm separately';
  const appeals=appealCheckedAt&&healthIsStale(appealCheckedAt)?'Stale; last appeal check older than five minutes — refresh before relying on availability':appealQueueState==='unavailable'?'Unavailable (verified staff; appeal request failed)'
   :appealQueueState==='loading'?'Still loading; no verified result'
   :appealQueueState==='bounded snapshot'?'Loaded; limited to the 20 longest-waiting active appeals'
   :appealQueueState==='snapshot loaded'?'Loaded; bounded active-appeal snapshot'
   :'Not checked';
  const support=supportCheckedAt&&healthIsStale(supportCheckedAt)?'Stale; last support check older than five minutes — refresh before relying on availability':supportQueueState==='unavailable'?'Unavailable (verified staff; support request failed)'
    :supportQueueState==='loading'?'Still loading; no verified result'
    :supportQueueState==='snapshot loaded'?'Loaded; RLS-scoped unresolved totals (snapshot only)'
    :'Not checked';
   const queue=queueCheckedAt&&healthIsStale(queueCheckedAt)?'Stale; last report check older than five minutes — refresh before relying on availability':queueState==='unavailable'?'Unavailable (verified staff; queue request failed)'
   :queueState==='loading'?'Still loading; no verified result'
   :queueState==='bounded snapshot'?'Loaded; limited to the first 100 reports'
   :queueState==='snapshot loaded'?'Loaded; snapshot only'
   :queueState==='stale snapshot'?'Expired; staff must refresh before review'
   :'Not checked';
  incidentSummary.value=[
   'DECKPLAY HQ — OPERATOR INCIDENT HANDOFF (DRAFT; NOT SENT)',
   'UTC time: '+new Date().toISOString(),
   'Environment: '+environment,
   'Affected operation: '+issue,
   'Observed impact: '+impact,
   'Moderation queue: '+queue,
   'Last successful queue check (UTC): '+(queueCheckedAt||'None this session'),
   'Moderation appeals: '+appeals,
   'Last successful appeal check (UTC): '+(appealCheckedAt||'None this session'),
    'Support queues: '+support,
    'Last successful support check (UTC): '+(supportCheckedAt||'None this session'),
   '',
   'MANUAL RESPONSE:',
   '1. Verify the affected environment independently; staging is not production.',
   '2. Pause releases/feature changes and notify the owner.',
   '3. Do not share report contents, user identifiers, credentials or screenshots.',
   '4. Before any production rollback, verify fresh DB, Auth and Storage backups plus a rehearsed restore plan; obtain explicit owner approval.',
   '5. Verify recovery on the affected customer journey and record the result.',
   '',
   'No incident was filed. No feature control, rollback or account action was executed.'
  ].join('\n');
  incidentPreparedAt=Date.now();incidentFreshness=incidentFreshnessSignature();
  incidentCopy.disabled=false;incidentStatus.textContent='Safe draft prepared locally. Nothing has been sent.';
 });
 incidentCopy.addEventListener('click',async()=>{
  if(!authorizedUser||incident.hidden||document.hidden||busy||!incidentSummary.value||incidentCopy.disabled)return;
  // A prepared handoff is not proof the staff session still has MFA/role access.
  // Reverify before copying, and recheck freshness after any slow authorization.
  const fresh=()=>incidentPreparedAt&&Date.now()>=incidentPreparedAt&&Date.now()-incidentPreparedAt<=300000&&incidentFreshness===incidentFreshnessSignature();
  if(!fresh()){
   clearIncidentDraft();
   incidentStatus.textContent='Handoff snapshot expired. Refresh relevant queues and prepare a new handoff before copying.';
   return;
  }
  const version=generation,owner=authorizedUser,value=incidentSummary.value;
  let expired=false,timeout,verified=false;
  const current=()=>version===generation&&owner===authorizedUser&&!incident.hidden&&!document.hidden;
  const active=()=>current()&&!expired;
  incidentCopy.disabled=true;incidentStatus.textContent='Rechecking staff MFA and moderator access before copying…';
  try{
   const userId=await Promise.race([
    verifyAccess(active),
    new Promise((_,reject)=>{timeout=setTimeout(()=>{expired=true;reject(Error('Handoff access timed out'))},12000)})
   ]);
   if(!active())throw Error('Handoff access timed out');
   if(userId!==owner)deny('Moderator account changed. Refresh to retry.');
   verified=true;
   if(!fresh()||incidentSummary.value!==value){
    clearIncidentDraft();
    incidentStatus.textContent='Handoff changed or expired during access verification. Prepare a fresh handoff.';
    return;
   }
   if(!navigator.clipboard?.writeText)throw Error('clipboard unavailable');
   await navigator.clipboard.writeText(value);
   if(active())incidentStatus.textContent='Handoff copied. Share it only through an approved private channel.';
  }catch(error){
   if(!current())return;
   if(error.accessDenied||error.code==='42501'||error.status===401||error.status===403){
    ++generation;clearPrivate();
    state.textContent=error.accessDenied?error.message:'Moderator access could not be verified. Refresh to retry.';
   }else if(!verified){
    clearIncidentDraft();
    incidentStatus.textContent='Staff access could not be reverified. Refresh the queues and prepare a new handoff before copying.';
   }else{
    incidentSummary.focus();incidentSummary.select();
    incidentStatus.textContent='Clipboard unavailable. The verified handoff is selected for manual copying.';
   }
  }finally{
   clearTimeout(timeout);
   if(current()&&incidentSummary.value)incidentCopy.disabled=false;
  }
 });
 filters.forEach(button=>button.addEventListener('click',()=>{
  if(!authorizedUser||busy||button.disabled)return;
  rememberVisibleReviewDrafts();selectFilter(button.dataset.reportFilter);renderSnapshot();
 }));
 refresh.addEventListener('click',()=>{if(!refresh.disabled&&!busy)void load()});
 appealsRefresh.addEventListener('click',()=>{
  if(!appealsRefresh.disabled&&authorizedUser&&!busy)void loadAppeals(generation,authorizedUser);
 });
 supportRefresh.addEventListener('click',()=>{
  if(!supportRefresh.disabled&&authorizedUser&&!busy)void loadSupportHealth(generation,authorizedUser);
 });
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){++generation;clearPrivate();selectFilter('all');state.textContent='Private reports hidden while this tab is inactive.'}
  else void load(); // Recheck both MFA and server role on return.
 });
 window.addEventListener('pagehide',()=>{++generation;clearPrivate();selectFilter('all')});
 client.auth.onAuthStateChange((event,session)=>{
  if(event==='INITIAL_SESSION')return;
  ++generation;clearPrivate();selectFilter('all');
  state.textContent='Sign in and verify MFA to view private reports.';
  // Defer auth calls until Supabase finishes dispatching the auth event.
  if(session?.user&&event!=='PASSWORD_RECOVERY')setTimeout(()=>load(),0);
 });
 load();
})();
