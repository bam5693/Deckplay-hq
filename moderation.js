/* UI privacy safeguards supplement server authorization; never grant roles here. */
(() => {
 const state=document.getElementById('state'),out=document.getElementById('reports'),status=document.getElementById('actionStatus');
 const client=window.supabase.createClient('https://yffruutknztvdyioovmp.supabase.co','sb_publishable_cHzM8sQmrqfcCH8lhESytg_FMJrQtCX');
 let generation=0,authorizedUser=null,busy=false,queueExpiryTimer=null;
 const PRIVATE_QUEUE_MAX_AGE_MS=5*60*1000;
 function clearPrivate(){
  if(queueExpiryTimer!==null){clearTimeout(queueExpiryTimer);queueExpiryTimer=null}
  authorizedUser=null;busy=false;out.replaceChildren();status.textContent='';
 }
 function expirePrivateQueue(){
  // Invalidate pending reads and decisions so stale responses cannot repaint
  // report evidence after a timeout or tab switch. The server still owns writes.
  ++generation;clearPrivate();
  state.textContent='Private reports cleared for safety. Refresh the queue to verify your MFA and moderator access again.';
 }
 function armPrivateExpiry(){
  if(queueExpiryTimer!==null)clearTimeout(queueExpiryTimer);
  queueExpiryTimer=setTimeout(expirePrivateQueue,PRIVATE_QUEUE_MAX_AGE_MS);
 }

 function controls(disabled){out.querySelectorAll('button,textarea').forEach(control=>control.disabled=disabled)}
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
 async function load(){
  const version=++generation;
  let expired=false,timeout;
  const current=()=>version===generation&&!document.hidden;
  const active=()=>current()&&!expired;
  clearPrivate();state.textContent='Checking your moderator access…';
  try{
   // Bound MFA/role checks and the private queue read by one deadline. If an
   // access check finishes late, it must not start a report fetch afterward.
   const deadline=new Promise((_,reject)=>{
    timeout=setTimeout(()=>{expired=true;reject(Error('Private report queue timed out'))},12000);
   });
   const userId=await Promise.race([verifyAccess(active),deadline]);if(!userId||!active())return;
   state.textContent='Loading private report queue…';
   const {data,error}=await Promise.race([client.rpc('moderation_report_queue'),deadline]);
   if(!active())return;if(error)throw error;
   if(!Array.isArray(data))throw Error('Moderator queue is unavailable.');
   authorizedUser=userId;
   state.textContent=data.length?data.length+' reports in this queue. Reports are allegations, not proof of wrongdoing.':'No reports in the queue.';
   for(const report of data)renderReport(report);
   armPrivateExpiry();
  }catch(error){if(current()){
   clearPrivate();
   // A failed private read reveals no partial report details or raw server errors.
   state.textContent=error.message==='Private report queue timed out'
    ?'Private report queue took too long. Refresh to retry.'
    :error.accessDenied?error.message:'Private report queue unavailable. Refresh to retry.';
  }}finally{clearTimeout(timeout)}
 }
 async function act(button,name,payload,question){
  if(busy||!authorizedUser)return;
  const version=generation,userId=authorizedUser,active=()=>version===generation&&authorizedUser===userId;
  if(!confirm(question))return;
  busy=true;controls(true);status.textContent='Verifying moderator access…';
  try{
   const verified=await verifyAccess(active);if(!active())return;
   if(verified!==userId)deny('Your account changed. Reload the moderation queue.');
   const {error}=await client.rpc(name,payload);if(!active())return;if(error)throw error;
   await load();
  }catch(error){if(active()){if(error.accessDenied){++generation;clearPrivate();state.textContent=error.message}else status.textContent='Action failed: '+(error.message||'Please try again.')}}
  finally{if(active()){busy=false;controls(false)}}
 }
 function renderReport(report){
  const card=document.createElement('section');card.className='card';
  const heading=document.createElement('h2');heading.textContent=report.reason||'Report';card.append(heading);
  for(const [label,value] of Object.entries({Status:report.status,Created:report.created_at,Details:report.details,Listing:report.listing_id,'Reported user':report.reported_id,'Report ID':report.id})){
   const row=document.createElement('p'),title=document.createElement('strong');title.textContent=label+': ';row.append(title,document.createTextNode(String(value??'—')));card.append(row);
  }
  const reasonLabel=document.createElement('label');reasonLabel.textContent='Reason for review action (required)';
  const reviewReason=document.createElement('textarea');reviewReason.maxLength=1000;reviewReason.rows=3;reviewReason.placeholder='Explain the evidence and review decision';
  reasonLabel.append(reviewReason);card.append(reasonLabel);
  const actions=document.createElement('div');actions.className='controls';
  for(const [label,next] of [['Mark reviewing','reviewing'],['Resolve report','resolved'],['Reopen','open']]){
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
  card.append(actions);out.append(card);
 }
 // Hiding a tab must not leave allegation details in browser memory.
 document.addEventListener('visibilitychange',()=>{if(document.hidden)expirePrivateQueue()});
 document.getElementById('refreshReports').addEventListener('click',()=>load());
 client.auth.onAuthStateChange((event,session)=>{
  if(event==='INITIAL_SESSION')return;
  ++generation;clearPrivate();
  state.textContent='Sign in and verify MFA to view private reports.';
  // Defer auth calls until Supabase finishes dispatching the auth event.
  if(session?.user&&event!=='PASSWORD_RECOVERY')setTimeout(()=>load(),0);
 });
 load();
})();
