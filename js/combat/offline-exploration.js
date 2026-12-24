/* One event timeline for visible play, background throttling and cold saves.
   Party, combat cursor and pending receipt are committed by one KEY setItem. */
(()=>{
 'use strict';
 const voucherMinutes=()=>globalThis.EmberwildIdleStatistics?.voucherSettings?.().ticketMinutes||30;
 const copy=v=>v==null?v:JSON.parse(JSON.stringify(v)),api=EmberwildTimedBoosts;
 const hooks=()=>[EmberwildControlCombatState,EmberwildEnemyCombatState,EmberwildStatusCombatState,EmberwildTokenCombatState];
 const transient=['eventPassiveCooldowns','hp','mp','shield','healPotionCooldownRemaining','manaPotionCooldownRemaining'];
 let internal=false,stepping=false,job=null,failed=false,restoring=false,lastMode=false,actionSerial=0,lastRendered=0,gearPage=0,lastCheck=0,lastHeartbeat=0,requestedAt=0,renderedReceipt=null,jobOffline=false,lastCommitted=globalThis.__EMBERWILD_BOOT_SAVE_RAW||null;
 // Profiling: full saves dominated replay (about 23ms each on an 8h debt).
 // One wall-clock second of work amortizes serialization while bounding replay
 // lost on close. Only commit()/successful save moves the durable checkpoint.
 const checkpointIntervalMs=1000,maxOfflineMs=24*60*60*1000;
 let settlementProgress=null,bootResumePending=!!globalThis.__EMBERWILD_BOOT_SAVE_RAW;
 const atTitle=()=>!!globalThis.isEmberwildTitleOpen?.();
 // System clocks can step back slightly (time sync); a small step means no time has passed yet.
 const CLOCK_SLACK_MS=5000;
 const nowReal=Date.now.bind(Date),baseSave=save;
 const active=()=>!!party&&running&&!$('modal')?.open&&!globalThis.isEmberwildTitleOpen?.();
 const clock=()=>party?.offlineExploration;
 function fresh(){return {version:3,startedAt:nowReal(),lastAt:nowReal(),status:'stopped',nextAt:0,combat:null,receipt:null,pendingReceipt:null};}
 function migrate(c){
  if(c.version===1){
   if(c.receipt?.complete){c.status=c.resumeRunning?'running':c.status==='paused'?'paused':'stopped';c.receipt.legacy=true;}
   else if(c.receipt){c.pendingReceipt=c.receipt;c.receipt=null;}
   delete c.resumeRunning;c.version=2;
  }
  // Earlier versions could save a visible but empty completed receipt.
  if(c.receipt?.complete&&!hasRewards(c.receipt))c.receipt=null;
  c.pendingReceipt??=null;if(c.pendingReceipt)c.pendingReceipt.battles??=0;
  return c;
 }
 function ensure(){if(party&&!party.offlineExploration)party.offlineExploration=fresh();return clock()?migrate(clock()):null;}
 function snapshot(){return copy({seconds:globalThis.DreamingAbyssSecondsCombat?.pack()??null,configuration:globalThis.EmberwildBattleConfiguration?.pack()??null,foes,enemyId:enemy?.id,partyClock,effects,actorCooldowns,supportCooldowns,activeBattleStat,questChallenge:party.questChallenge||null,states:hooks().map(h=>h.pack()),heroes:party.members.map(h=>Object.fromEntries(transient.filter(k=>h[k]!==undefined).map(k=>[k,h[k]])))});}
 function hydrate(c){
  migrate(c);
  nextActionAt=c.nextAt;
  running=c.status==='running';lastMode=running;
  const b=c.combat;if(!b){globalThis.EmberwildBattleConfiguration?.restore(null);if(c.version!==3)DreamingAbyssSecondsCombat.migrateLegacy();return;}
  foes=copy(b.foes);enemy=foes.find(e=>e.id===b.enemyId)||null;partyClock=b.partyClock;effects=copy(b.effects);
  actorCooldowns=copy(b.actorCooldowns);supportCooldowns=copy(b.supportCooldowns);activeBattleStat=copy(b.activeBattleStat);party.questChallenge=copy(b.questChallenge);
  hooks().forEach((h,i)=>h.restore(copy(b.states[i])));
  party.members.forEach((h,i)=>{for(const k of transient){if(b.heroes[i]?.[k]===undefined)delete h[k];else h[k]=b.heroes[i][k];}});
  globalThis.EmberwildBattleConfiguration?.restore(b.configuration);
  running=c.status==='running';lastMode=running;
  if(b.seconds)DreamingAbyssSecondsCombat.restore(b.seconds);else DreamingAbyssSecondsCombat.migrateLegacy();c.version=3;
 }
 function validateCombat(b,members){
  const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v),count=n=>Number.isSafeInteger(n)&&n>=0;
  const counters=v=>object(v)&&Object.values(v).every(n=>Number.isFinite(n)&&n>=0);
  const ids=new Set(b.foes.map(e=>e.id)),heroIds=new Set(members.map(h=>'hero-'+memberKey(h)));
  if(ids.size!==b.foes.length||!counters(b.actorCooldowns)||!counters(b.supportCooldowns)||b.effects.some(e=>!object(e)||typeof e.target!=='string'||typeof e.kind!=='string'||!(Number.isFinite(e.value)||e.kind==='skillTaunt'&&typeof e.value==='string')||!Number.isFinite(e.until)))throw Error('離線戰鬥狀態無效');
  const [control,enemies,status,tokens]=b.states;
  if(!object(control)||!object(control.states)||!Array.isArray(control.summons)||control.summons.some(v=>!object(v))||!object(enemies)||Object.values(enemies).some(v=>!counters(v))||!object(status)||!Array.isArray(status.active)||status.active.some(v=>!object(v))||!Number.isSafeInteger(status.clock)||status.clock< -1||!count(status.serial)||!Array.isArray(tokens)||tokens.some(row=>!Array.isArray(row)||row.length!==2||!['number','string'].includes(typeof row[0])||!object(row[1])))throw Error('離線戰鬥效果快照無效');
  if(b.activeBattleStat&&(!object(b.activeBattleStat)||!Array.isArray(b.activeBattleStat.deaths)||!counters(b.activeBattleStat.drops)||!Number.isFinite(b.activeBattleStat.xp)||b.activeBattleStat.xp<0))throw Error('離線戰鬥統計無效');

 }
 function validate(raw,members=[]){
  if(raw===undefined)return null;
  const c=copy(raw),validTime=n=>Number.isSafeInteger(n)&&n>=0&&n<=8.64e15;
  if(![1,2,3].includes(c.version)||!validTime(c.lastAt)||!validTime(c.startedAt)||!['running','paused','stopped'].includes(c.status)||![c.nextAt,...(c.roundAt===undefined?[]:[c.roundAt])].every(n=>Number.isFinite(n)&&n>=0))throw Error('離線探索時間或狀態無效');
  if(c.offlineWindow!=null&&(!validTime(c.offlineWindow.capAt)||!validTime(c.offlineWindow.untilAt)))throw Error('離線結算上限資料無效');
  if(c.combat){const b=c.combat;if(!Array.isArray(b.foes)||!Array.isArray(b.states)||b.states.length!==4||!Array.isArray(b.heroes)||!Array.isArray(b.effects)||!(c.version===3?Number.isFinite(b.partyClock)&&b.partyClock>=0:Number.isSafeInteger(b.partyClock)))throw Error('離線戰鬥進度無效');
   if(b.seconds)globalThis.DreamingAbyssSecondsCombat?.validateSnapshot(b.seconds);
   if(b.heroes.length!==members.length||b.heroes.some(h=>!Number.isFinite(h.hp)||h.hp<0||!Number.isFinite(h.shield)||h.shield<0)||b.foes.some(e=>!e||typeof e.id!=='string'||!Number.isFinite(e.hp)||e.hp<0||!Number.isFinite(e.maxhp)||e.maxhp<=0))throw Error('離線戰鬥角色資料無效');
   if(b.questChallenge&&(typeof b.questChallenge.key!=='string'||typeof b.questChallenge.name!=='string'||!Number.isInteger(b.questChallenge.mapIndex)))throw Error('離線任務關卡無效');
   validateCombat(b,members);globalThis.EmberwildBattleConfiguration?.validate(b.configuration,members);
  }
  for(const r of [c.receipt,c.pendingReceipt].filter(Boolean)){if(!validTime(r.start)||!validTime(r.end)||r.end<r.start||typeof r.id!=='string'||typeof r.complete!=='boolean'||!Array.isArray(r.levels)||!Array.isArray(r.gear)||!r.items||!r.boosts||![r.effectiveMs,r.kills,r.xp,r.goldGained,r.goldSpent].every(n=>Number.isFinite(n)&&n>=0))throw Error('離線收益紀錄無效');
   if(c.version===2&&((r===c.receipt&&!r.complete)||(r===c.pendingReceipt&&r.complete)))throw Error('離線收益紀錄狀態無效');
   if(r.battles!==undefined&&(!Number.isSafeInteger(r.battles)||r.battles<0))throw Error('離線戰鬥完成數無效');
   if(r.intervals!==undefined&&(!Array.isArray(r.intervals)||r.intervals.some((x,i)=>!validTime(x.start)||!validTime(x.end)||x.end<x.start||i>0&&x.start<r.intervals[i-1].end)))throw Error('離線收益時間區間無效');
  }
  function finite(v){if(typeof v==='number'&&!Number.isFinite(v))throw Error('離線存檔包含無效數值');if(v&&typeof v==='object')for(const x of Object.values(v))finite(x);}finite(c);
  return migrate(c);
 }
 EmberwildSteps.wrap('validateParty','offline-exploration',baseValidate=>function(raw){raw=repairMemberVitals(raw);const c=validate(raw?.offlineExploration,raw?.members),p=baseValidate(raw);if(c){for(const r of [c.receipt,c.pendingReceipt])if(Array.isArray(r?.gear))globalThis.migrateSlimEquipmentForms?.(r.gear);p.offlineExploration=c;}return p;});
 EmberwildSteps.wrap('loadParty','offline-exploration',baseLoad=>function(raw){
  if(job&&!restoring)throw Error('離線結算進行中，請完成後再讀取存檔');
  restoring=true;try{const out=baseLoad(raw);const c=ensure();hydrate(c);failed=false;lastCheck=nowReal();renderedReceipt=null;return out;}finally{restoring=false;}
 });
 EmberwildSteps.wrap('packParty','offline-exploration',basePack=>function(){
  const c=ensure();if(c&&!restoring){c.buffDeadlines=buffs().map(b=>({name:b.name,expiresAt:c.lastAt+b.remainingMs,enabled:b.enabled}));c.status=running?'running':foes.length?'paused':'stopped';c.nextAt=c.status==='stopped'?0:nextActionAt;delete c.roundAt;c.combat=c.status==='stopped'?null:snapshot();}
  const out=basePack();if(c)out.offlineExploration=copy(c);return out;
 });
 save=function(...args){
  if(stepping||restoring)return true;
  if(!internal){sync();if(job)return true;}
  if(failed||globalThis.__EMBERWILD_SAVE_OWNER===false){globalThis.__EMBERWILD_SAVE_ERROR=failed?'離線結算未完成，請先處理結算訊息':'存檔已交給其他分頁，請重新整理此頁';return false;}
  // Never move lastAt just because a save ran: it represents settled events only.
  const saved=baseSave(...args);if(saved===true&&typeof globalThis.__EMBERWILD_BOOT_SAVE_RAW==='string')lastCommitted=globalThis.__EMBERWILD_BOOT_SAVE_RAW;return saved;
 };
 function virtual(at,fn){const prev=Date.now;Date.now=()=>at;try{return fn();}finally{Date.now=prev;}}
 function quiet(fn){
  // Keep the modal DOM contract (dataset/classList) for boss reward cleanup,
  // while leaving replay dialogs detached and unable to pause the event loop.
  const originals={render,note,toast,refreshGlobalJournal,GS},fake=document.createElement('dialog');
  fake.showModal=()=>{};fake.close=()=>{};
  globalThis.__EMBERWILD_OFFLINE_SILENT=true;globalThis.__EMBERWILD_OFFLINE_RULE_CACHE=jobOffline?(replayCache??={}):{};render=()=>{};toast=()=>{};refreshGlobalJournal=()=>{};
  if(jobOffline){
   const settings=globalThis.__EMBERWILD_OFFLINE_RULE_CACHE.settings??=new Map();
   GS=(path,fallback)=>{if(!settings.has(path))settings.set(path,originals.GS(path,undefined));const value=settings.get(path);return value===undefined?fallback:value;};
  }
  // Live ticks use this same event loop; only offline replay suppresses reports.
  if(jobOffline)note=()=>{};
  globalThis.__EMBERWILD_SIMULATION_MODAL=fake;
  try{return fn();}finally{({render,note,toast,refreshGlobalJournal,GS}=originals);globalThis.__EMBERWILD_SIMULATION_MODAL=null;globalThis.__EMBERWILD_OFFLINE_RULE_CACHE=null;globalThis.__EMBERWILD_OFFLINE_SILENT=false;}
 }
 function buffs(){return [...(party?.timedBoosts||[]),...party.members.flatMap(h=>api.ELEMENTAL_TYPES.flatMap(k=>api.buffRows(h[k])))];}
 function receipt(start,end){const p=playerHero();return {id:String(start)+'-'+String(end)+'-'+String(p.created),start,end,map:MAPS[party.map]?.name||'',stage:party.questChallenge?.name||(party.bossChallenge?.active?'BOSS 難關':'一般探索'),intervals:[],battles:0,effectiveMs:0,kills:0,xp:0,goldGained:0,goldSpent:0,items:{},consumed:{},gear:[],boosts:{},levels:party.members.map(h=>({key:memberKey(h),name:characterName(h),before:characterLevel(h),after:characterLevel(h)})),complete:false,reason:'',stoppedAt:null};}
 // Scratch buffers belong to one synchronous advance batch, never to the save.
 function stock(out={}){
  const h=playerHero();for(const k in out)out[k]=0;
  out['material:鍛鐵']=h.ore;out['material:粉塵']=h.dust;out['item:legacy-potion']=h.potions;
  for(let i=0;i<h.gems.length;i++)out['gem:'+i]=h.gems[i];
  for(const k in h.materials)out['material:'+k]=h.materials[k];
  for(const k in h.healingPotions)out['item:'+k]=h.healingPotions[k];
  for(const k in h.consumables)out['item:'+k]=h.consumables[k];
  return out;
 }
 function captureResources(before){
  const r=clock()?.pendingReceipt;if(!r||r.complete)return null;
  const t=performance.now(),h=playerHero();before??={items:{},after:{}};before.gold=h.gold;before.gained=r.goldGained;
  stock(before.items);before.bag=h.bag;before.length=h.bag.length;if(metrics)metrics.inventoryMs+=performance.now()-t;return before;
 }
 function collect(before){
  const r=clock()?.pendingReceipt;if(!before||!r||r.complete)return;
  const t=performance.now(),h=playerHero(),delta=h.gold-before.gold-(r.goldGained-before.gained);r.goldGained+=Math.max(0,delta);r.goldSpent+=Math.max(0,-delta);
  const after=stock(before.after);
  for(const k in before.items){const n=(after[k]||0)-(before.items[k]||0);if(n>0)r.items[k]=(r.items[k]||0)+n;else if(n<0){r.consumed??={};r.consumed[k]=(r.consumed[k]||0)-n;}}
  for(const k in after)if(!(k in before.items)&&after[k]>0)r.items[k]=(r.items[k]||0)+after[k];
  // Combat only appends through addGear (equipment and tokens). UI disposal is
  // blocked while replaying. Inspect just the appended tail, preserving order.
  // Retain ID comparison if a future event replaces the bag array.
  if(h.bag===before.bag){for(let i=before.length;i<h.bag.length;i++)r.gear.push(copy(h.bag[i]));}
  else {const ids=new Set(before.bag.map(g=>g.id));for(const g of h.bag)if(!ids.has(g.id))r.gear.push(copy(g));}
  for(const l of r.levels){const m=partyMember(l.key);if(m)l.after=characterLevel(m);}if(metrics)metrics.inventoryMs+=performance.now()-t;
 }
 // Receipts count character XP; levels record the character level before/after.
 (globalThis.__EMBERWILD_LEVEL_LISTENERS??=[]).push((h,amount)=>{const r=clock()?.pendingReceipt;if(stepping&&jobOffline&&r&&!r.complete&&h&&party?.members?.includes(h))r.xp+=Math.max(0,Math.floor(Number(amount)||0));});
 const reward=rewardGroupKill;
 rewardGroupKill=function(e){const started=performance.now(),eligible=e&&!e.rewarded,before=playerHero()?.gold||0,out=reward(e),r=clock()?.pendingReceipt;if(stepping&&jobOffline&&metrics)metrics.dropMs+=performance.now()-started;if(stepping&&jobOffline&&eligible&&e.rewarded&&r&&!r.complete){r.kills++;r.goldGained+=Math.max(0,playerHero().gold-before);}return out;};
 const finalize=finalizeBattleStatistics;
 finalizeBattleStatistics=function(result){
  const finished=!!activeBattleStat&&(result==='victory'||result==='wipe'),out=finalize(result),r=clock()?.pendingReceipt;
  if(stepping&&jobOffline&&finished&&r){r.battles++;r.lastBattleAt=Date.now();}return out;
 };
 function hasRewards(r){return !!r&&(r.vouchers>0||r.kills>0||r.xp>0||r.goldGained>0||r.gear.length>0||Object.values(r.items).some(n=>n>0));}
 function eligible(r){return hasRewards(r)&&(r.battles>0||r.legacy===true||r.vouchers>0);}
 // An interrupted replay keeps its original 24-hour window in the saved cursor.
 function ensureOfflineWindow(c,target){
  if(!c.offlineWindow||c.lastAt>=c.offlineWindow.untilAt)c.offlineWindow={capAt:Math.min(8.64e15,c.lastAt+maxOfflineMs),untilAt:target};
  else c.offlineWindow.untilAt=Math.max(c.offlineWindow.untilAt,target);
 }
 function track(target){
  const c=ensure();if(!c.pendingReceipt&&lastMode&&target>c.lastAt)c.pendingReceipt=receipt(c.lastAt,target);
 }
 function recordInterval(r,start,end){
  if(!r||end<=start)return;r.intervals??=[{start:r.start,end:Math.min(start,r.end)}];
  const tail=r.intervals.at(-1);if(tail&&tail.end===start)tail.end=end;else r.intervals.push({start,end});
 }
 function promote(){
  const c=clock(),r=c?.pendingReceipt;if(c&&!c.receipt&&eligible(r)){r.complete=true;c.receipt=r;c.pendingReceipt=null;gearPage=0;}
 }
 function consumeTo(at,combatActive){
  const c=clock(),elapsed=at-c.lastAt;if(elapsed<=0)return;
  const r=c.pendingReceipt,rows=buffs(),disabled=rows.filter(b=>!b.enabled);
  if(jobOffline&&r&&!r.complete&&combatActive){r.effectiveMs+=elapsed;for(const b of rows.filter(b=>b.enabled&&b.remainingMs>0)){
   const key=api.sourceKey(b);const entry=r.boosts[key]??={name:b.name,effect:b.boostType==='exp'?'人物經驗＋'+b.bonusPercent+'%':b.boostType==='drop'?'掉寶＋'+b.bonusPercent+'%':'屬性藥水',ms:0};entry.ms+=Math.min(elapsed,b.remainingMs);
  }}
  if(combatActive)party.combatSession.idleTimeMs+=elapsed;
  api.consume(party,elapsed);
  // Disabled effects also retain their actual wall-clock deadline.
  for(const b of disabled)b.remainingMs=Math.max(0,b.remainingMs-elapsed);
  if(jobOffline&&r&&!r.complete)r.end=at;
  c.lastAt=at;
  virtual(at,()=>__EMBERWILD_TIMED_BOOST_TEST.expireBoosts(at));
 }
 function event(at){
  actionSerial++;stepping=true;
  const visual=!jobOffline?globalThis.EmberwildBattleEffects:null;visual?.begin();
  try{virtual(at,()=>{
   const result=DreamingAbyssSecondsCombat.step();
   const actionMs=Math.max(1,Math.round(result.delaySeconds*1000/battleRate));nextActionAt=at+actionMs;
  });}finally{stepping=false;visual?.end();}
 }
 // Fast replay learns combat cost only. Every new encounter and every reward is
 // still generated by spawnGroup/rewardGroupKill, never copied from sample loot.
 const HOUR=3600000;
 let metrics=null,replayCache=null;

 // Finite batches yield to the browser; settlement enforces the offline cap.
 // Yield between settlement batches. Nested setTimeout(0) is clamped to >=4ms in browsers, which
 // left the CPU idle for a quarter of every 12ms batch; a message-channel task has no such clamp.
 function yieldBatch(){
  if(typeof MessageChannel!=='function')return new Promise(resolve=>setTimeout(resolve,0));
  return new Promise(resolve=>{const channel=new MessageChannel();channel.port1.onmessage=()=>{channel.port1.close();resolve();};channel.port2.postMessage(0);});
 }
 function advance(target,maxEvents=150,foreground=false){
  let c=ensure();if(globalThis.__EMBERWILD_SAVE_OWNER===false)throw Error('存檔已由另一分頁接手');
  if(!c||target<c.lastAt)return false;
  let count=0,resources=null;const batchStart=performance.now();
  // Stop at the exact event that completed a no-snapshot average, so the conversion point never depends on batch timing.
  quiet(()=>{while(c.lastAt<target&&count<maxEvents&&(count===0||performance.now()-batchStart<12)&&!(averageWindow!==null&&IS()?.averageReadyFor?.(averageWindow))){
   if(!lastMode||!running){const wait=target-c.lastAt;if(nextActionAt)nextActionAt+=wait;consumeTo(target,false);break;}
   const expiry=Math.min(...buffs().filter(b=>b.enabled&&b.remainingMs>0).map(b=>c.lastAt+b.remainingMs),Infinity);
   const at=Math.min(target,Math.max(c.lastAt,nextActionAt),expiry);consumeTo(at,true);
   if(at===expiry){count++;continue;}
   if(nextActionAt<=at){
    
    resources=jobOffline?captureResources(resources):null;const eventStart=performance.now();event(at);if(jobOffline&&metrics)metrics.fullMs+=performance.now()-eventStart;collect(resources);count++;if(!running){lastMode=false;const r=c.pendingReceipt;if(jobOffline&&r&&!r.complete){r.stoppedAt=at;r.reason=playerHero().bag.length>=RULES.bagCapacity?'背包已滿，掉落已保留':globalThis.expeditionChallengeResult?(expeditionChallengeResult.success?'任務關卡完成':'任務關卡戰敗'):'本次探索已依戰鬥規則結束';}}}
   // A foreground seconds tick can resolve several independent actions.
   // Publish a captured impact before advancing again, or the single pending
   // visual frame is overwritten and some targets lose their HP/icon effects.
   // Offline replay still processes its full batch without presentation waits.
   if(foreground&&globalThis.EmberwildBattleEffects?.pendingEvents.length||at===target)break;
  }});
  c.status=running?'running':foes.length?'paused':'stopped';return c.lastAt<target;
 }
 // Expire wall-clock boosts during the excess absence without granting combat time.
 function skipUncreditedTime(target){
  const c=clock(),delta=target-c.lastAt;if(delta<=0)return;
  if(nextActionAt)nextActionAt+=delta;
  const recording=jobOffline;jobOffline=false;
  try{consumeTo(target,false);}finally{jobOffline=recording;}
 }
 function commit(){const t=performance.now();internal=true;try{if(save()!==true)throw Error('無法儲存結算進度，原存檔與未補算時間仍保留');}finally{internal=false;if(metrics)metrics.saveMs+=performance.now()-t;}}
 function rollback(message){
  let raw=null;try{raw=localStorage.getItem(KEY);}catch{}
  restoring=true;try{for(const candidate of new Set([raw,lastCommitted]))if(candidate){try{loadParty(JSON.parse(candidate));break;}catch{}}}finally{restoring=false;}failed=true;
  showProgress(message,true);
 }
 // Region vouchers are an alternative to finishing the replay: the remaining settled time of this absence
 // becomes 30-minute tickets of the current region (js/world/region-vouchers.js). Offered only during an
 // offline replay of ordinary exploration in a region that already has a 30-minute earnings snapshot.
 let voucherState=null,averageWindow=null;
 const IS=()=>globalThis.EmberwildIdleStatistics;
 const averageHours=()=>Math.round((IS()?.RULES.averageMs||3*HOUR)/HOUR*10)/10;
 function voucherQuote(){
  const c=clock(),V=globalThis.EmberwildRegionVouchers;
  if(!job||!jobOffline||!V||party.questChallenge||party.bossChallenge?.active||!V.available(party.map,party.difficulty||0))return null;
  const end=c.offlineWindow?Math.min(requestedAt,c.offlineWindow.capAt):requestedAt,ms=Math.max(0,end-c.lastAt),q=V.quote(party.map,party.difficulty||0,ms);
  return q.tickets>0?{...q,ms,name:MAPS[party.map].name}:null;
 }
 globalThis.offerOfflineVouchers=function(step){
  if(!job||!jobOffline||voucherState==='requested')return false;
  if(step==='confirm'){if(!voucherQuote())return false;voucherState='requested';showProgress('正在改領收益券');return true;}
  voucherState=step==='open'&&voucherQuote()?'confirm':null;showProgress(metrics?.phase||'正在推進戰鬥與產生掉落');return true;
 };
 function voucherHTML(){
  if(voucherState==='requested')return '<p class="small">已確認改領收益券，正在停止計算並寄送收益券。</p>';
  if(averageWindow!==null&&IS()?.averaging(averageWindow))return `<p class="small offline-voucher-average">此地區還沒有收益樣本：先完整計算 ${averageHours()} 小時，剩餘時間依這段時間的平均收益自動改領收益券。</p>`;
  const q=voucherQuote();if(!q){voucherState=null;return '';}
  if(voucherState==='confirm')return `<div class="offline-voucher-confirm" role="group" aria-label="改領收益券確認"><h3>改領收益券</h3><p>停止目前的離線戰鬥計算。已計算的收益照常入帳；剩餘的 ${api.timeText(q.ms,true)} 轉換為 <b>${q.tickets} 張「${esc(q.name)}」${voucherMinutes()} 分鐘收益券</b>，寄到信箱。</p><ul class="small"><li>收益券以道具形式寄到信箱，領取後放入背包的道具欄。</li><li>使用時才計算經驗、金幣與道具，收益寄到信箱。</li><li>收益依此地區收益最高的掛機紀錄換算；道具依地區掉落機率實際抽取。</li>${q.remainder?`<li>不足 ${voucherMinutes()} 分鐘的 ${api.timeText(q.remainder,true)} 保留，下次改領時累積。</li>`:''}</ul><p>確定要停止計算並改領收益券嗎？</p><div class="actions"><button type="button" class="primary" onclick="offerOfflineVouchers('confirm')">確認改領</button><button type="button" onclick="offerOfflineVouchers('cancel')">繼續計算</button></div></div>`;
  return `<div class="offline-voucher-offer"><button type="button" onclick="offerOfflineVouchers('open')">改領收益券（${q.tickets} 張）</button><p class="small">不想等待計算時，可將剩餘時間改為收益券。</p></div>`;
 }
 function showProgress(message,error=false){
  const box=document.getElementById('offline-settlement');if(!box||atTitle())return;
  const c=clock(),p=settlementProgress;
  const total=p?Math.max(1,p.target-p.start):0,done=p?Math.max(0,Math.min(total-1,c.lastAt-p.start)):0,percent=total?Math.floor(done/total*1000)/10:0;box.hidden=false;renderedReceipt=null;
  const voucher=error?'':voucherHTML(),layout=[error,!!p,voucher].join('|'),section=box.querySelector('section[data-offline-progress]');
  // Refresh only the moving parts while the layout is unchanged, so the voucher buttons stay clickable.
  if(section&&box.dataset.progressLayout===layout){
   section.querySelector('[data-progress-message]').textContent=message;
   const bar=section.querySelector('progress');if(bar){bar.max=total;bar.value=done;section.querySelector('.offline-progress-value').textContent=`${percent}% · 已計算 ${api.timeText(done,true)} / ${api.timeText(total,true)}`;}
   return;
  }
  box.dataset.progressLayout=layout;
  box.innerHTML=`<section data-offline-progress role="status" aria-live="polite" aria-busy="${!error}"><h2>離線探索收益</h2><p data-progress-message>${esc(message)}</p>${p?`<progress max="${total}" value="${done}" aria-label="離線結算進度"></progress><p class="offline-progress-value">${percent}% · 已計算 ${api.timeText(done,true)} / ${api.timeText(total,true)}</p><p class="small">進度代表已計算時間；計算期間分批儲存，完成時立即儲存全部收益。</p>`:''}${voucher}${error?'<button onclick="retryOfflineExploration()">重試結算</button>':''}</section>`;
 }
 // Stop the replay and turn the rest of this absence (up to its cap) into vouchers, in the same commit.
 function convertToVouchers(auto=false){
  const c=clock(),end=c.offlineWindow?Math.min(requestedAt,c.offlineWindow.capAt):requestedAt,ms=Math.max(0,end-c.lastAt),r=c.pendingReceipt;
  const n=EmberwildRegionVouchers.issue(party.map,party.difficulty||0,ms);
  if(r&&!r.complete){r.vouchers=(r.vouchers||0)+n;r.voucherMs=(r.voucherMs||0)+ms;r.voucherRegion=MAPS[party.map].name;r.end=end;recordInterval(r,c.lastAt,end);r.reason=auto?`無收益樣本：計算 ${averageHours()} 小時後依平均改領收益券`:'已改領收益券';}
  skipUncreditedTime(requestedAt);
 }
 function showReceipt(){
  const r=clock()?.receipt,box=document.getElementById('offline-settlement');if(!r?.complete||!eligible(r)||!box||atTitle()||document.hidden)return;
  if(renderedReceipt===r.id&&!box.hidden)return;renderedReceipt=r.id;
  box.hidden=false;const fmt=n=>Math.round(n).toLocaleString('zh-TW'),time=t=>new Date(t).toLocaleString('zh-TW',{hour12:false});
  // v0.180: enhancement materials (鍛鐵、粉塵、以太鍛鐵) have their own section, apart from the region materials.
  const ENHANCE=new Set(['material:鍛鐵','material:粉塵','material:以太鍛鐵']);
  const group=(kind,title,only=()=>true)=>{const rows=Object.entries(r.items).filter(([k,n])=>k.startsWith(kind+':')&&n>0&&only(k));return rows.length?`<h3>${title}</h3><div class="offline-items">${rows.map(([k,n])=>itemSlotHTML(kind,k.slice(kind.length+1),{count:n,detailLabel:'本次獲得'})).join('')}</div>`:'';};
  box.innerHTML=`<section role="dialog" tabindex="-1" aria-modal="true" aria-labelledby="offline-heading"><h2 id="offline-heading">離線探索收益</h2><p>${esc(r.map)} · ${esc(r.stage||'一般探索')} · ${r.reason?esc(r.reason):'正常完成補算'}</p><p class="small">開始 ${time(r.start)}<br>結束 ${time(r.end)}${r.stoppedAt?'<br>探索終止 '+time(r.stoppedAt):''}</p>${r.vouchers?`<p class="offline-voucher-note">已改領 ${r.vouchers} 張「${esc(r.voucherRegion||'')}」${voucherMinutes()} 分鐘收益券（${api.timeText(r.voucherMs||0,true)}），已寄至信箱；到信箱領取後使用。</p>`:r.voucherMs?`<p class="offline-voucher-note">改領的 ${api.timeText(r.voucherMs,true)} 不足 ${voucherMinutes()} 分鐘，已保留到下次累積。</p>`:''}<div class="offline-summary"><div>計入離線<b>${api.timeText(r.intervals?.reduce((n,x)=>n+x.end-x.start,0)??r.end-r.start,true)}</b></div><div>有效掛機<b>${api.timeText(r.effectiveMs,true)}</b></div><div>擊殺怪物<b>${fmt(r.kills)} 隻</b></div><div>獲得人物經驗<b>＋${fmt(r.xp)}</b></div><div>金錢獲得<b>＋${fmt(r.goldGained)}</b></div><div>金錢消耗<b>−${fmt(r.goldSpent)}</b></div><div>金錢淨增加<b>${fmt(r.goldGained-r.goldSpent)}</b></div></div><p class="small">單次離線最多計算 24 小時，超過的時間不產生戰鬥收益。</p><div>${r.levels.map(l=>`<p>${esc(l.name)}：人物等級 Lv.${l.before} → Lv.${l.after}（提升 ${l.after-l.before} 級）</p>`).join('')}</div>${group('material','強化素材',k=>ENHANCE.has(k))}${group('material','地區素材',k=>!ENHANCE.has(k))}${group('item','消耗品收益')}${group('gem','寶石收益')}${r.gear.length?'<h3>裝備收益 · '+r.gear.length+' 件</h3>'+(r.gear.some(g=>g.unidentified)?'<p class="small">未鑑定的裝備請到背包鑑定。</p>':'')+'<div class="offline-items">'+r.gear.slice(gearPage*30,gearPage*30+30).map((g,j)=>{const i=gearPage*30+j;if(g.unidentified)return `<span class="offline-gear is-unidentified">${gearSlotHTML(g,{contentOnly:true})}</span>`;return `<button class="offline-gear" onclick="showOfflineGear(${i})">${gearSlotHTML(g,{preview:g,count:1,contentOnly:true})}<span class="q${gearQualityRank(g)}">${AFFIX_RANK[gearQualityRank(g)]}</span></button>`;}).join('')+'</div>'+ (r.gear.length>30?`<div class="actions"><button onclick="changeOfflineGearPage(-1)" ${gearPage===0?'disabled':''}>上一頁</button><span>${gearPage+1} / ${Math.ceil(r.gear.length/30)}</span><button onclick="changeOfflineGearPage(1)" ${(gearPage+1)*30>=r.gear.length?'disabled':''}>下一頁</button></div>`:''):''}<h3>增益實際生效時間</h3>${Object.values(r.boosts).map(b=>`<p>${esc(b.name)} · ${esc(b.effect)}：${api.timeText(b.ms,true)}</p>`).join('')||'<p>無限時增益</p>'}${Object.keys(r.consumed||{}).length?'<h3>道具消耗</h3><div class="offline-items">'+Object.entries(r.consumed).filter(([,n])=>n>0).map(([k,n])=>{const split=k.indexOf(':'),kind=k.slice(0,split),id=k.slice(split+1);if(k==='item:legacy-potion')return '<p>舊版治療藥水 ×'+fmt(n)+'</p>';return ['item','material','gem'].includes(kind)?itemSlotHTML(kind,id,{count:n,detailLabel:'本次消耗'}):'<p>'+esc(k)+' ×'+fmt(n)+'</p>';}).join('')+'</div>':''}<p class="small">收益已存入角色與背包；視窗僅顯示已保存的收益，探索仍會持續進行。</p><button class="primary" onclick="acknowledgeOfflineExploration()">確認／關閉</button></section>`;box.querySelector('[role="dialog"]')?.focus({preventScroll:true});
 }
 globalThis.changeOfflineGearPage=function(delta){renderedReceipt=null;gearPage=Math.max(0,Math.min(Math.ceil((clock()?.receipt?.gear.length||1)/30)-1,gearPage+delta));showReceipt();};
 // v0.115: the receipt shows the same gear detail as the backpack (stats and abilities, not only the source breakdown).
 // Unidentified gear has no detail here: it is identified in the backpack.
 globalThis.showOfflineGear=function(i){const g=clock()?.receipt?.gear[i];if(!g||g.unidentified)return;$('modal').innerHTML=dialogHead(equipmentNameHTML(g))+'<div class="offline-gear-detail">'+(globalThis.gearInfoHTML?.(g).replace(/^<h3>[\s\S]*?<\/h3>/,'')||equipmentAttributeDetailsHTML(g))+'</div>';$('modal').showModal();};
 globalThis.acknowledgeOfflineExploration=function(){
  const c=clock();if(job||failed||!c?.receipt?.complete||globalThis.__EMBERWILD_SAVE_OWNER===false)return false;
  const previous=copy(c);c.receipt=null;promote();
  try{commit();}catch(e){Object.assign(c,previous);return false;}
  renderedReceipt=null;document.getElementById('offline-settlement').hidden=true;showReceipt();return true;
 };
 function settle(target=nowReal(),offline=true){
  if(!party||restoring||atTitle()||globalThis.__EMBERWILD_SAVE_OWNER===false)return Promise.resolve();
  let c=ensure();
  if(job){if(Number.isSafeInteger(target)){requestedAt=Math.max(requestedAt,target);if(offline){jobOffline=true;ensureOfflineWindow(c,requestedAt);track(Math.min(requestedAt,c.offlineWindow.capAt));}if(c.offlineWindow)c.offlineWindow.untilAt=Math.max(c.offlineWindow.untilAt,requestedAt);}return job;}
  if(Number.isSafeInteger(target)&&target<c.lastAt&&c.lastAt-target<=CLOCK_SLACK_MS)return Promise.resolve();
  if(!Number.isSafeInteger(target)||target<0||target>8.64e15||target<c.lastAt){failed=true;settlementProgress=null;showProgress('裝置時間無效或早於最後結算時間；收益與時間已保留，請校正時間後重試。',true);return Promise.resolve();}
  requestedAt=target;jobOffline=offline;
  if(offline||c.offlineWindow||target-c.lastAt>maxOfflineMs)ensureOfflineWindow(c,target);
  if(offline)track(Math.min(target,c.offlineWindow?.capAt??target));
  metrics={fullMs:0,dropMs:0,inventoryMs:0,saveMs:0,totalMs:0,phase:'正在推進戰鬥與產生掉落'};
  replayCache=null;averageWindow=null;
  // A region without any earnings snapshot: replay the configured average time, then price the rest of this absence by it.
  if(offline&&c.offlineWindow&&IS()?.planAverage?.(c.offlineWindow.capAt,Math.min(target,c.offlineWindow.capAt)-c.lastAt))averageWindow=c.offlineWindow.capAt;
  failed=false;settlementProgress={start:c.lastAt,target};
  job=Promise.resolve().then(async()=>{
   try{
    // Foreground catch-up is silent; an unread receipt keeps its DOM and scroll.
    const show=jobOffline&&!c.receipt&&settlementProgress.target-settlementProgress.start>1000;
    const settlementStarted=performance.now();if(show)showProgress('正在分析戰鬥效率');commit();
    // Paint the overlay before starting CPU-intensive combat replay.
    if(show)await new Promise(resolve=>setTimeout(resolve,0));
    let lastProgress=performance.now(),lastCheckpoint=lastProgress;
    do{
     const end=c.offlineWindow?Math.min(requestedAt,c.offlineWindow.capAt):requestedAt;
     if(c.offlineWindow)c.offlineWindow.untilAt=Math.max(c.offlineWindow.untilAt,requestedAt);
     settlementProgress.target=end;
     let more;
     do{if(averageWindow!==null&&IS()?.takeAverage(averageWindow)){averageWindow=null;if(voucherQuote()){convertToVouchers(true);voucherState=null;more=false;break;}}
      if(voucherState==='requested'){convertToVouchers();voucherState=null;more=false;break;}
      // While the player reads the voucher confirmation the replay pauses, so its figures and buttons stay still.
      if(voucherState==='confirm'){await new Promise(resolve=>setTimeout(resolve,100));more=true;continue;}
      const start=c.lastAt,r=c.pendingReceipt,status=c.status;more=advance(end);if(c!==clock()){c=clock();more=c.lastAt<end;}else if(jobOffline)recordInterval(r,start,c.lastAt);if(c.status!==status||more&&performance.now()-lastCheckpoint>=checkpointIntervalMs){commit();lastCheckpoint=performance.now();}if(show&&(performance.now()-lastProgress>=100||!more)){showProgress(metrics.fastBattles?'正在快速結算收益 · 正在生成掉落物品':metrics.phase);lastProgress=performance.now();}if(more)await yieldBatch();}while(more);
     if(c.offlineWindow&&c.lastAt<requestedAt)skipUncreditedTime(requestedAt);
    }while(c.lastAt<requestedAt);
    // A throttled tick takes this async path; do not starve online life jobs.
    if(show){showProgress('正在完成收益與存檔');await new Promise(resolve=>setTimeout(resolve,0));}if(jobOffline&&!document.hidden)promote();c.offlineWindow=null;commit();metrics.totalMs=performance.now()-settlementStarted;lastRendered=actionSerial;render();showReceipt();
    if(!c.receipt)document.getElementById('offline-settlement').hidden=true;
   }catch(e){rollback(String(e.message||e));}
   finally{if(averageWindow!==null){IS()?.cancelAverage?.(averageWindow);averageWindow=null;}voucherState=null;replayCache=null;job=null;lastMode=atTitle()?false:running;lastCheck=nowReal();}
  });return job;
 }
 globalThis.retryOfflineExploration=function(){failed=false;return settle(nowReal(),jobOffline);};
 function sync(now=nowReal()){
  if(internal||stepping||restoring||!party||failed||atTitle()||globalThis.__EMBERWILD_SAVE_OWNER===false)return;
  if(job){requestedAt=Math.max(requestedAt,now);return;}
  const c=ensure();if(now<c.lastAt){if(c.lastAt-now>CLOCK_SLACK_MS)void settle(now,false);return;}
  // Hidden tabs and sleep-sized gaps keep the unrestricted shared replay path.
  // Ordinary foreground jitter must never start an asynchronous catch-up job.
  if(now-c.lastAt>=10000||document.hidden&&now-c.lastAt>1000){void settle(now,false);return;}
  jobOffline=false;
  internal=true;try{
   // save()/UI callbacks can sync before tick paints. Do not overwrite that
   // unpresented event with another action; the next 50ms tick publishes it.
   if(document.hidden||actionSerial===lastRendered)advance(now,50,!document.hidden);
   else consumeTo(now,lastMode&&running);
  }finally{internal=false;}
  lastMode=active();c.status=running?'running':foes.length?'paused':'stopped';
  if(c.receipt&&renderedReceipt!==c.receipt.id){try{commit();showReceipt();}catch(e){rollback(String(e.message||e));}}
 }
 tick=function(){
  if(failed||atTitle()||globalThis.__EMBERWILD_SAVE_OWNER===false)return;
  const now=nowReal();if(now-lastCheck<(document.hidden?1000:50))return;lastCheck=now;sync(now);
  if(!job&&!document.hidden){
   if(now-lastHeartbeat>=1000){lastHeartbeat=now;__EMBERWILD_TIMED_BOOST_TEST.refreshJournalRealtime();}
   if(lastRendered!==actionSerial){
    // save()/UI sync can resolve an action before tick presents it. Its wait
    // must survive a delayed publication or a slow render, rather than already
    // being overdue on the following tick. Keep the unpainted-event guard until
    // rendering finishes; replay never enters this foreground publication path.
    const serial=actionSerial;
    if(tab==='battle'){if(!globalThis.refreshBattleStage?.())render();}else refreshGlobalJournal();
    lastRendered=serial;
   }
  }
 };
 // UI actions are already synchronous. Flush debt before changing the team/map,
 // and persist the new running/paused/stopped state after the operation.
 for(const name of [
  'toggleBattle','stopTeamExploration','restartExploration','startSelectedExploration','startBossChallenge','startQuestEncounter','leaveBossChallenge',
  'chooseMap','changeDifficulty','setEncounterMode','returnToTitle','setTimedBoostEnabled','useSupply','closeModal',
  'buyFixedShopOffer','buyMarketOffer','buyHealingPotion','buySupply','craftEtherIron','sellInventoryItem',
  'setHeroAutoPotion','setHeroAutoPotionThreshold','setHeroAutoPotionItem','potion',
  'enhance','reroll','autoReroll','acceptAffix','resolveInlineAffix','socket',
  'salvage','salvageAll','sellGear','sellAllGearByQuality','confirmGearInventoryBatch','confirmGearQuickSale','confirmTokenBatch','sellMaterial','sellCatalogueGem',
  'startDailyCommission','claimBoard','startSideQuest','claimQuest','completeStoryStage','claimMailboxAttachments','claimAllMailboxAttachments','useLevelScroll'
 ]){
  // Mail claims commit attachments and claim flags atomically, including rollback.
  const savesOwnState=['claimMailboxAttachments','claimAllMailboxAttachments','craftEtherIron'].includes(name),base=globalThis[name];if(typeof base!=='function')continue;
  globalThis[name]=function(...args){if(!stepping){if(globalThis.__EMBERWILD_SAVE_OWNER===false)return false;sync();if(job||failed)return false;}const wasRunning=running,wasEncounter=foes.length;const out=base.apply(this,args);if(!stepping){if(!wasRunning&&running&&!wasEncounter)ensure().startedAt=nowReal();sync();if(!savesOwnState)save();if(atTitle()){document.getElementById('offline-settlement').hidden=true;renderedReceipt=null;}}return out;};
 }
 const continueBase=continueFromTitle;
 continueFromTitle=function(...args){const out=continueBase(...args);if(party){const c=ensure();lastMode=c.status==='running';const offline=bootResumePending&&lastMode;bootResumePending=false;void settle(nowReal(),offline);}return out;};
 const ui=document.createElement('div');ui.id='offline-settlement';ui.className='offline-settlement';ui.hidden=true;document.body.appendChild(ui);ui.tabIndex=-1;
 ui.addEventListener('keydown',event=>{if($('modal').open)return;if(event.key==='Escape'&&clock()?.receipt?.complete){event.preventDefault();acknowledgeOfflineExploration();}else if(event.key==='Tab'){const buttons=[...ui.querySelectorAll('button:not([disabled])')];if(!buttons.length){event.preventDefault();ui.focus();return;}const index=buttons.indexOf(document.activeElement),next=event.shiftKey?(index<=0?buttons.length-1:index-1):(index+1)%buttons.length;event.preventDefault();buttons[next].focus();}});
 document.addEventListener('visibilitychange',()=>{if(!party||atTitle())return;if(document.hidden){sync();save();}else{if(!job)lastMode=clock()?.status==='running';void settle(nowReal(),false);}});
 addEventListener('pagehide',()=>{if(party&&!job&&!failed&&!atTitle())save();});
 if(party){ensure();}lastCheck=nowReal();
 globalThis.EmberwildOffline={get metrics(){return copy(metrics);},sync,settle,advance,snapshot,hydrate,validate,get busy(){return !!job;},get replaying(){return !!job&&jobOffline;},get failed(){return failed;},get active(){return lastMode;}};
})();
