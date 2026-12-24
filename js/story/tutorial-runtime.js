/* Tutorial manager. Shows the modules of the `tutorials` balance data (rules: js/story/tutorial-model.js) as one-time
   popups listing their steps, plus the guide notices. It never changes values, items, costs or unlocks.
   Player progress lives in party.tutorials, apart from the story. */
(()=>{
 'use strict';
 const M=EmberwildTutorial,copy=M.copy,STORY=()=>globalThis.__EMBERWILD_STORY,PRO=()=>globalThis.__EMBERWILD_PROLOGUE;
 const COUNTERS=['gearAcquired','explorationStarted','gearSelected','wearOpened','gearEquipped','skillSlotOpened','skillSlotted','catalogOpened','socketsOpened','enhanceOpened','socketSelected','gemSocketed','enhanceClosed','explorePageOpened','itemsOpened','itemDetailsOpened','ticketUsed','blessingOpened','blessingApplied'];
 let design=M.defaults();
 // v0.176: a 說明彈窗 (type notice) guide shown as a popup: {id,mode}. It holds no step and takes no focus.
 let tip=null;
 const notices=new Map();     // id -> {kind:'unlock'|'revision'}
 let lastTab=null;

 // ---------- progress record ----------
 // auto:false — no automatic notices or guides (characters made without the prologue); review and replay still work.
 function fresh(auto=true){const events={};for(const k of COUNTERS)events[k]=0;return {version:1,auto,records:{[TOURS_MARK]:{completed:true}},pages:{},events};}
 // v0.173 added a guide for every system page. A save from before then has already used the pages it visited, so those
 // guides count as done (legacy) once; pages it never opened still get theirs. The marker record keeps this to one pass.
 const TOURS_MARK='system_tours_v173';
 const TOUR_IDS=['statistics_basics','roster_basics','partner_basics','character_basics','worn_basics','boss_basics','story_basics','wishing_basics'];
 function migrateTours(t){
  if(!t||t.records[TOURS_MARK])return false;
  for(const id of TOUR_IDS){const m=design.modules.find(x=>x.id===id);if(m&&!t.records[id]&&t.pages[m.trigger.page])t.records[id]={triggered:true,completed:true,skipped:false,step:-1,revision:m.revision,legacy:true};}
  t.records[TOURS_MARK]={completed:true};return true;
 }
 const recordKeys={triggered:'boolean',completed:'boolean',skipped:'boolean',notified:'boolean',revision:'number',step:'number',notifiedRevision:'number',legacy:'boolean'};
 function validateProgress(raw){
  if(raw===undefined)return undefined;
  const x=copy(raw),bad=m=>{throw Error('教學存檔格式無效：'+m);};
  if(!x||typeof x!=='object'||Array.isArray(x)||x.version!==1)bad('版本');
  for(const k of ['records','pages','events'])if(!x[k]||typeof x[k]!=='object'||Array.isArray(x[k]))bad(k);
  if(x.pages.bossCraft===1)x.pages.crafting=1;for(const key of ['gather','alchemy','lifeSkills','bossCraft'])delete x.pages[key];for(const key of ['gather_basics','alchemy_basics'])delete x.records[key];
  if(x.auto!==undefined&&typeof x.auto!=='boolean')bad('auto');
  for(const k of Object.keys(x))if(!['version','auto','records','pages','events'].includes(k))bad(k);
  for(const [id,r] of Object.entries(x.records)){
   if(['__proto__','constructor','prototype'].includes(id)||!r||typeof r!=='object'||Array.isArray(r))bad('紀錄 '+id);
   for(const [k,v] of Object.entries(r)){if(!Object.hasOwn(recordKeys,k)||typeof v!==recordKeys[k])bad('紀錄欄位 '+id+'.'+k);if(typeof v==='number'&&(!Number.isSafeInteger(v)||v<-1||v>9999))bad('紀錄數值 '+id+'.'+k);}
  }
  for(const [k,v] of Object.entries(x.pages))if(!Object.hasOwn(M.PAGES,k)||v!==1)bad('頁面 '+k);
  for(const k of COUNTERS){x.events[k]??=0;if(!Number.isSafeInteger(x.events[k])||x.events[k]<0||x.events[k]>1e9)bad('事件 '+k);}
  for(const k of Object.keys(x.events))if(!COUNTERS.includes(k))bad('事件 '+k);
  return x;
 }
 // Saves made before the tutorial system have no record. Their counters are seeded from what the save already shows,
 // and a module whose waits are all evidenced (and whose prerequisites hold) counts as done, so long-time players are
 // not walked through basics again. Nothing else changes.
 function migrate(){
  const t=fresh(),h=party.members?.[0],explored=Object.values(party.progressStats?.explore||{}).some(n=>n>0)||(h?.totalKills||0)>0;
  t.events.explorationStarted=explored?1:0;t.events.gearAcquired=explored?allGear().filter(normalGear).length:0;
  const worn=h?(h.equipped||[]).filter(Boolean).map(id=>(h.bag||[]).find(g=>g.id===id)).filter(g=>g&&normalGear(g)).length:0;
  t.events.gearEquipped=t.events.gearSelected=t.events.wearOpened=worn?1:0;
  const slotted=h?(h.skillLoadout?.active||[]).filter(Boolean).length:0;t.events.skillSlotOpened=t.events.skillSlotted=slotted?1:0;
  party.tutorials=t;
  for(const m of design.modules)if(m.enabled&&m.implemented&&met(m.prerequisites)&&evidenced(m))t.records[m.id]={triggered:true,completed:true,skipped:false,revision:m.revision,step:-1,legacy:true};
  return t;
 }
 let creating=false,viaPrologue=false;
 function ensure(){if(!party)return null;if(!party.tutorials){if(creating)party.tutorials=fresh(viaPrologue);else migrate();}migrateTours(party.tutorials);return party.tutorials;}
 const rec=id=>{const t=ensure();return t?(t.records[id]??={triggered:false,completed:false,skipped:false,step:-1}):null;};
 const peek=id=>party?.tutorials?.records?.[id]||null;
 // Tutorial progress is saved after the current task (a microtask), never inside the render or the game action that
 // changed it: the action's own transaction and save stay exactly as they were, and a rolled-back action keeps nothing.
 // No timer is used, so the offline settlement's own timer queue is untouched; while it is busy the save waits for the
 // next tutorial check.
 let persistQueued=false,persistPending=false;
 function flush(){persistQueued=false;if(!party||!state)return;if(globalThis.EmberwildOffline?.busy){persistPending=true;return;}persistPending=false;try{save();}catch{}}
 const persist=()=>{if(persistQueued)return true;persistQueued=true;(globalThis.queueMicrotask||(fn=>Promise.resolve().then(fn)))(flush);return true;};

 // ---------- conditions ----------
 const hero=()=>party?.members?.[0]||null;
 // v0.206: unidentified gear counts once it is identified (it cannot be inspected or worn before).
 const normalGear=g=>!!g&&!g.unidentified&&!g.starterPack&&!g.storyRewardKey&&!globalThis.EmberwildTokens?.isToken?.(g);
 const allGear=()=>party?.sharedGear?.items||hero()?.bag||[];
 const prologueRunning=()=>!!STORY()?.prologueRunning?.()||!!PRO()?.active?.();
 // v0.173: only the name and class screens hold tutorials back; the onboarding tasks after them play their own guides.
 const creatingCharacter=()=>!!PRO()?.creating?.();
 const onboardingStage=()=>{const r=STORY()?.record?.('prologue');return r&&!r.done?r.current:'';};
 function prologueLesson(action){const S=STORY(),q=S?.prologueQuest?.();if(!q)return 0;const r=S.record(q.id);if(!r)return 0;return Number(q.stages.some(s=>s.prologue?.action===action&&r.completed.includes(s.id)));}
 function skillDefs(h){const K=globalThis.__EMBERWILD_SKILLS;return K?K.system().definitions.filter(sk=>!sk.disabled&&sk.partnerId==null&&sk.jobs?.includes(h.job)):[];}
 function value(c){
  const h=hero(),t=party?.tutorials;if(!party||!h)return 0;
  switch(c.type){
   case 'prologueDone':return Number(!!state&&!prologueRunning());
   case 'tutorialDone':return Number(!!t?.records?.[c.key]?.completed);
   case 'pageVisited':return Number(!!t?.pages?.[c.key]);
   case 'featureUnlocked':return Number(!!party.story?.unlocks?.[c.key]);
   case 'questDone':return Number(!!party.story?.quests?.[c.key]?.done);
   case 'characterLevel':return characterLevel(h);
   case 'companions':return Math.max(0,party.members.length-1);
   case 'gearOwned':return allGear().filter(normalGear).length;
   case 'itemAcquired':return STORY()?.value?.({type:'acquired',key:c.key,itemType:c.itemType})||0;
   case 'exploring':return Number(!!globalThis.running||typeof running!=='undefined'&&!!running);
   case 'explorationStarted':case 'gearEquipped':case 'gearAcquired':return t?.events?.[c.type]||0;
   case 'learnedActiveSkills':{const K=globalThis.__EMBERWILD_SKILLS;return K?skillDefs(h).filter(sk=>sk.type==='active'&&K.learned(h,sk)).length:0;}
   case 'activeSkillSlotted':return (h.skillLoadout?.active||[]).filter(Boolean).length;
   case 'skillSlots':return (h.skillLoadout?.[c.key]||[]).length;
   case 'prologueLesson':return prologueLesson(c.key);
   case 'prologueStage':return Number(onboardingStage()===c.key);
   case 'lakeUnlocked':return Number(!!party.wishingLake?.unlocked);
   case 'companionTicket':return globalThis.companionTicketCount?.(String(c.key))||0;
   // v0.226: a quest waiting on the quest page (its record exists but was never opened), or a chapter that can be begun.
   case 'questOffered':{const r=party.story?.quests?.[c.key];return Number(r?!r.started&&!r.done:!!globalThis.__EMBERWILD_CHAPTER?.offerable?.(c.key));}
   case 'questStarted':return Number(!!party.story?.quests?.[c.key]?.started);
   case 'socketGearWorn':return Number((h.equipped||[]).some(id=>id&&h.bag.find(g=>g.id===id)?.skillSockets?.count>0));
   default:return 0;
  }
 }
 const need=c=>c.type==='exploring'||c.type==='prologueLesson'||c.type==='prologueStage'||c.type==='lakeUnlocked'||c.type==='socketGearWorn'||c.type==='prologueDone'||c.type==='tutorialDone'||c.type==='pageVisited'||c.type==='featureUnlocked'||c.type==='questDone'||c.type==='questOffered'||c.type==='questStarted'?Math.max(1,c.count):c.count;
 const ok=c=>value(c)>=need(c);
 const met=g=>!g||!g.conditions.length||(g.mode==='any'?g.conditions.some(ok):g.conditions.every(ok));
 const label=c=>{const d=M.CONDITIONS[c.type];let key=c.key;if(c.type==='pageVisited')key=M.PAGES[c.key]||c.key;if(c.type==='tutorialDone')key=design.modules.find(m=>m.id===c.key)?.title||c.key;if(c.type==='skillSlots')key=M.SLOT_TYPES[c.key]||c.key;return (d?.label||c.type)+(key?'：'+key:'');};
 const explain=g=>(g?.conditions||[]).map(c=>({label:label(c),value:value(c),count:need(c),met:ok(c)}));
 // Migration evidence: every required wait of the module is already shown by the seeded counters.
 function evidenced(m){
  if(m.completion.type==='condition')return met(m.completion.condition);
  const t=party.tutorials;return m.steps.filter(s=>!s.optional).every(s=>{const a=s.advance;if(a.type==='event')return (t.events[a.key]||0)>0;if(a.type==='condition')return a.condition.type==='exploring'?t.events.explorationStarted>0:ok(a.condition);return true;});
 }

 // ---------- module state ----------
 const byId=id=>design.modules.find(m=>m.id===id)||null;
 const live=m=>!!m&&m.enabled&&m.implemented&&m.steps.length>0;
 const unlocked=m=>live(m)&&(met(m.prerequisites)||!!peek(m.id)?.completed||!!peek(m.id)?.triggered);
 function status(m){const r=peek(m.id);if(r?.completed)return 'completed';if(r?.skipped)return 'skipped';if(r?.triggered)return 'started';return 'new';}
 const STATUS_TEXT={new:'尚未開始',started:'進行到一半',running:'進行中',paused:'暫停中',completed:'已完成',skipped:'已跳過'};
 const playing=()=>!!party&&!!state&&!globalThis.isEmberwildTitleOpen?.()&&!creatingCharacter();
 const blocked=()=>{const layer=document.getElementById('prologue-layer');return !!document.getElementById('modal')?.open&&!dialogPage()||!!layer&&!layer.hidden;};
 // The wishing lake opens as a dialog instead of a page; while it is open it counts as its own page.
 // Pages that open as a dialog (許願湖, 戰鬥統計) count as that page for the guides.
 const dialogPage=()=>{const d=document.getElementById('modal');if(!d?.open)return '';return {'wishing-lake':'wishingLake','battle-statistics':'statistics'}[d.dataset?.view]||'';};
 const pageOf=s=>s?.page||M.TARGETS[s?.target]?.page||'';
 const currentPage=()=>dialogPage()||(typeof tab==='string'?tab:'');

 // ---------- targets ----------
 const $q=(sel,root=document)=>root.querySelector?.(sel)||null;
 // v0.178: the bag's item details are their own dialog; a step pointing into it is shown there.
 const modal=()=>{for(const id of ['enhance-window','modal','item-detail-dialog']){const d=document.getElementById(id);if(d?.open)return d;}return null;};
 // The companion whose ticket the running guide is about (its companionTicket prerequisite), or the priest's in the onboarding.
 const ticketFor=()=>{const m=tip&&byId(tip.id),c=m?.prerequisites.conditions.find(c=>c.type==='companionTicket');return c?String(c.key):m?.id==='onboarding_helper'?'irene':null;};
 // The first of these that is on screen (a section can be present but empty and collapsed).
 const shown=(...sels)=>sels.map(s=>$q(s)).find(el=>el&&el.getBoundingClientRect?.().height>0)||null;
 function newestGearRow(){
  const grid=$q('.bag-grid');if(grid){const g=allGear().filter(normalGear).sort((a,b)=>(b.acquiredAt||0)-(a.acquiredAt||0))[0];return (g&&grid.querySelector(`.bag-cell[data-bag-ref="g:${g.id}"]`))||grid.querySelector('.bag-cell[data-bag-ref]');}
  const list=$q('.inline-equipment-list');if(!list)return null;
  const g=allGear().filter(normalGear).sort((a,b)=>(b.acquiredAt||0)-(a.acquiredAt||0))[0];
  return g?[...list.querySelectorAll('.gear-management-row')].find(r=>r.querySelector(`[onclick*="selectInventoryGear('${g.id}')"]`))||null:list.querySelector('.gear-management-row');
 }
 const FIND={
  'battle.destination':()=>$q('main .seconds-destination-bar')||$q('main .expedition-control-card'),
  'battle.categories':()=>$q('main [onclick^="setExplorationCategory"]')?.parentElement||null,
  'battle.mapSelect':()=>$q('main select[aria-label="探索地圖"]'),
  'battle.start':()=>$q('main [onclick="startSelectedExploration()"]')||$q('main .seconds-adventure-toolbar [onclick="toggleBattle()"]'),
  'battle.allies':()=>$q('main .seconds-side-ally')||$q('main .party-combat'),
  'battle.enemies':()=>$q('main .seconds-side-enemy'),
  'bag.categories':()=>$q('main .bag-tabs')||$q('main [onclick^="setInventoryCategory"]')?.parentElement||null,
  'bag.list':()=>$q('main .bag-grid')||$q('main .inline-equipment-list'),
  'bag.newGear':newestGearRow,
  // The bag opens the gear detail dialog on a click; its 穿戴 button is the one the player can press.
  'bag.wearButton':()=>$q('#modal[open] [onclick*="unifiedGearWear("]')||$q('main [onclick*="openInventoryWear("]'),
  'worn.slots':()=>$q('main [onclick^="selectWornSlot("]')?.parentElement?.parentElement||null,
  'worn.candidate':()=>{const m=modal();if(m)return $q('[onclick^="confirmEquipComparison("]',m)||$q('[onclick^="previewEquip("]',m);return $q('main [onclick^="previewEquip("]');},
  'worn.confirm':()=>{const m=modal();return m?$q('[onclick^="confirmEquipComparison("]',m):null;},
  'skills.catalog':()=>$q('main [onclick="openSkillCatalog()"]'),
  'skills.activeSlots':()=>$q('main [onclick^="openSkillSlot(\'active\'"]')?.parentElement||null,
  'skills.firstActiveSlot':()=>$q('main [onclick="openSkillSlot(\'active\',0)"]'),
  'skills.procSlots':()=>$q('main [onclick^="openSkillSlot(\'proc\'"]')?.parentElement||null,
  'skills.supportSlots':()=>$q('main [onclick^="openSkillSlot(\'support\'"]')?.parentElement||null,
  'skills.slotChoice':()=>{const m=modal();return m?[...m.querySelectorAll('[onclick^="chooseSkillSlot("]')].find(b=>!b.disabled&&!/null\)$/.test(b.getAttribute('onclick')))||null:null;},
  'shop.categories':()=>$q('main .shop-category-tabs'),
  'shop.fixed':()=>$q('main .shop-fixed-section')||$q('main .shop-product-grid'),
  'shop.random':()=>$q('main .shop-random-section'),
  'quests.board':()=>$q('main .quest-design-card')?.parentElement||null,
  'quests.start':()=>$q('main [onclick^="startDailyCommission("]')||$q('main [onclick^="claimBoard("]'),
  'header.options':()=>document.getElementById('utilityButton-options'),
  'bag.starterGear':()=>{const h=hero(),g=(h?.bag||[]).filter(x=>x.starterPack&&!(h.equipped||[]).includes(x.id)).sort((a,b)=>(a.slot||0)-(b.slot||0))[0];return g?$q(`main .bag-cell[data-bag-ref="g:${g.id}"]`)||$q(`main [onclick*="selectInventoryGear('${g.id}')"]`):null;},
  'stats.summary':()=>$q('main .statistics-summary'),
  'stats.combat':()=>$q('main .statistics-combat-data'),
  'stats.drops':()=>$q('main .statistics-layout'),
  'roster.plans':()=>$q('main .team-plan-panel'),
  'roster.list':()=>$q('main .roster-page .roster-list'),
  'partners.list':()=>$q('main .partner-owned-list'),
  'bag.itemsCategory':()=>$q(`main [data-bag-tab="special"]`)||$q(`main [onclick="setInventoryCategory('items')"]`),
  'bag.companionTicket':()=>{const id=ticketFor();return $q(id===null?'main .bag-cell[data-bag-ref^="t:"]':`main .bag-cell[data-bag-ref^="t:${id}:"]`)||$q(id===null?'main [data-companion-ticket] .item-slot':`main [data-companion-ticket="${id}"] .item-slot`);},
  'items.useTicket':()=>{const d=document.getElementById('item-detail-dialog');return d?.open?$q('[onclick*="useCompanionRecruitmentTicket("]',d):$q('main .bag-detail [onclick*="useCompanionRecruitmentTicket("]');},
  'character.stats':()=>$q('main .page-owner-content .grid')||$q('main .page-owner-content'),
  'character.level':()=>$q('main .char-level-panel'),
  'worn.socketButton':()=>{const h=hero(),list=(h?.equipped||[]).map(id=>id&&h.bag.find(x=>x.id===id)).filter(x=>x?.skillSockets?.count>0),g=list.find(x=>x.storyRewardKey)||list[0];return g?($q(`main [onclick*="showWornEquipmentDetail('${g.id}')"]`)||$q(`main [onclick*="moveToWorkshop('${g.id}')"]`)):null;},
  'gear.socketSlot':()=>$q('#modal[open] [onclick^="unifiedGearSelectSocket("]'),
  'worn.socketOpen':()=>{const h=hero(),list=(h?.equipped||[]).map(id=>id&&h.bag.find(x=>x.id===id)).filter(x=>x?.skillSockets?.count>0),g=list.find(x=>x.storyRewardKey)||list[0];if(!g)return null;const pos=h.equipped.indexOf(g.id);
   // On phones a slot's buttons appear in its sheet after the slot is tapped, so the slot itself is pointed at until then.
   return shown(`[onclick*="openEnhanceWindow('${g.id}'"]`,`main [onclick="selectWornSlot(${keyArg(h)},${pos})"]`);},
  'enhance.socketTab':()=>$q(`#enhance-window[open] .enhance-menu [onclick*="'socket'"]`),
  'enhance.socketSlot':()=>$q('#enhance-window[open] .enhance-socket'),
  'enhance.close':()=>$q('#enhance-window[open] .enhance-close'),
  'nav.explore':()=>$q('.game-menu-item[data-page="battle"]'),
  'enhance.gemChoice':()=>$q('#enhance-window[open] .enhance-gem-grid [onclick*="enhanceWindowGem("]:not([disabled])'),
  'enhance.blessingTab':()=>$q(`#enhance-window[open] .enhance-menu [onclick*="'blessing'"]`),
  'enhance.blessingPanel':()=>$q('#enhance-window[open] .enhance-blessing-guide'),
  'gear.gemChoice':()=>$q('#modal[open] [onclick*="socketEquipmentGem("]:not([disabled]):not([onclick*=",-1)"])'),
  'worn.socketSlot':()=>$q('main .equipment-socket-editor .equipment-socket-slot'),
  'worn.gemChoices':()=>$q('main .equipment-socket-choices')||$q('main .equipment-socket-editor'),
  'worn.socketBadge':()=>$q('main .worn-socket-badge')?.closest('.worn-slot-choice')||null,
  'worn.tokens':()=>$q('main .companion-token-panel'),
  'worn.skillLink':()=>$q('main .inventory-wear-skill-link button')||$q('main [onclick="setTab(\'skills\')"]'),
  'boss.classTabs':()=>$q('main .boss-class-tabs'),
  'boss.recipe':()=>$q('main .boss-recipe'),
  'story.tabs':()=>$q('main .game-subtabs'),
  'story.card':()=>$q('main .story-card'),
  'story.action':()=>$q('main .story-card .actions'),
  'story.begin':()=>$q('main [onclick="readStory(\'chapter1\')"]')||$q('main [data-chapter-begin="chapter1"]'),
  'bag.storyGear':()=>{const h=hero(),g=(h?.bag||[]).find(x=>x.storyRewardKey&&!(h.equipped||[]).includes(x.id));return g?$q(`main .bag-cell[data-bag-ref="g:${g.id}"]`)||$q(`main [onclick*="selectInventoryGear('${g.id}')"]`):null;},
  'skills.firstProcSlot':()=>$q('main [onclick="openSkillSlot(\'proc\',0)"]'),
  'skills.echoChoice':()=>{const m=modal();return m?$q('[onclick^="chooseSkillSlot(\'proc\',"][onclick*="\'tutorial_echo\'"]',m):null;},
  'lake.panel':()=>$q('#modal .lake-panel h1')||$q('#modal .lake-panel'),
  'lake.offerings':()=>shown('#modal .lake-offerings','#modal .lake-panel'),
  'lake.confirm':()=>shown('#modal .lake-confirm','#modal .lake-result','#modal .lake-panel'),
 };
 // A control marked data-tutorial-target="id" wins over the built-in lookup, so a redesigned screen can keep its target.
 function resolve(id){
  if(!id)return {state:'none',el:null};
  let el=document.querySelector?.(`[data-tutorial-target~="${globalThis.CSS?.escape?CSS.escape(id):id}"]`)||null;
  try{el=el||FIND[id]?.()||null;}catch{el=null;}
  if(!el||!el.isConnected)return {state:'missing',el:null};
  const r=el.getBoundingClientRect?.();if(!r||!r.width||!r.height)return {state:'hidden',el};
  if(el.disabled)return {state:'disabled',el};
  return {state:'found',el};
 }

 // ---------- events from the game's own handlers ----------
 function count(kind){const t=party&&ensure();if(t)t.events[kind]=Math.min(1e9,(t.events[kind]||0)+1);}
 function wrap(name,check){const base=globalThis[name];if(typeof base!=='function')return;globalThis[name]=function(...args){const before=check?.before?.(...args),out=base.apply(this,args);try{if(check?check.after(out,before,...args):out!==false)count(check?.kind||name);}catch{}return out;};}
 const wornSignature=()=>party?party.members.map(h=>(h.equipped||[]).join(',')).join('|'):'';
 function installHooks(){
  wrap('startSelectedExploration',{kind:'explorationStarted',after:()=>value({type:'exploring'})>0});
  wrap('selectInventoryGear',{kind:'gearSelected',after:out=>out!==false});
  let wearDepth=0;
  const wearBase=globalThis.openInventoryWear;
  if(typeof wearBase==='function')globalThis.openInventoryWear=function(...args){const before=wornSignature();wearDepth++;let out;try{out=wearBase.apply(this,args);}finally{wearDepth--;}try{if(out===true){count('wearOpened');if(wornSignature()!==before)count('gearEquipped');}}catch{}return out;};
  // The bag's gear detail dialog wears the item directly: it opens the wear step and equips in one press.
  const unifiedWear=globalThis.unifiedGearWear;
  if(typeof unifiedWear==='function')globalThis.unifiedGearWear=function(...args){const before=wornSignature();wearDepth++;let out;try{out=unifiedWear.apply(this,args);}finally{wearDepth--;}try{count('wearOpened');if(wornSignature()!==before)count('gearEquipped');}catch{}return out;};
  wrap('equipSharedGear',{kind:'gearEquipped',before:wornSignature,after:(out,before)=>!wearDepth&&wornSignature()!==before});
  wrap('openSkillSlot',{kind:'skillSlotOpened',after:out=>out!==false});
  wrap('setTab',{kind:'explorePageOpened',after:(out,before,page)=>page==='battle'});
  document.addEventListener?.('close',e=>{if(e.target?.id==='enhance-window')count('enhanceClosed');},true);
  wrap('chooseSkillSlot',{kind:'skillSlotted',after:out=>out===true});
  wrap('openSkillCatalog',{kind:'catalogOpened',after:out=>out!==false});
  wrap('setWorkshopAction',{kind:'socketsOpened',after:(out,before,action)=>out===true&&action==='socket'});
  wrap('setInventoryCategory',{kind:'itemsOpened',after:(out,before,value)=>value==='items'||value==='special'});
  wrap('bagCellClick',{kind:'itemDetailsOpened',after:(out,before,ref)=>out===true&&/^[stv]:/.test(String(ref))});
  wrap('openItemSlotDetails',{kind:'itemDetailsOpened',after:()=>!!document.getElementById('item-detail-dialog')?.open});
  wrap('useCompanionRecruitmentTicket',{kind:'ticketUsed',after:out=>out===true});
  wrap('showWornEquipmentDetail',{kind:'socketsOpened',after:(out,before,id)=>out===true&&findGear(id)?.skillSockets?.count>0});
  wrap('unifiedGearSelectSocket',{kind:'socketSelected',after:()=>true});
  wrap('selectEquipmentSocket',{kind:'socketSelected',after:out=>out===true});
  wrap('socketEquipmentGem',{kind:'gemSocketed',after:out=>out===true});
 }

 // ---------- guides ----------
 // v0.310: every guide is a one-time popup listing its steps; there is no step-by-step walkthrough.
 function begin(id,mode='normal'){
  const m=byId(id);if(!m)return {ok:false,error:'教學不存在：'+id};
  if(!live(m))return {ok:false,error:'這個教學尚未實裝或已停用'};
  if(!party||!state)return {ok:false,error:'尚未建立角色'};
  if(creatingCharacter())return {ok:false,error:'建立角色後才能使用教學'};
  if(mode==='replay'&&!unlocked(m))return {ok:false,error:'這個功能尚未解鎖'};
  if(mode==='replay'&&!m.replayable)return {ok:false,error:'這個教學不提供重播'};
  if(tip&&tip.id!==id&&mode==='normal')return {ok:false,error:'另一個說明正在顯示'};
  tip={id,mode};notices.delete(id);
  if(mode==='normal'){const r=rec(id);r.triggered=true;r.completed=true;r.skipped=false;r.step=-1;r.revision=m.revision;persist();}
  draw();return {ok:true};
 }
 // Closing the popup completes the guide (a replay completes it only when it never was).
 globalThis.tutorialCloseTip=function(){
  if(!tip)return false;const m=byId(tip.id),mode=tip.mode;tip=null;
  if(m&&(mode==='normal'||!peek(m.id)?.completed)){const r=rec(m.id);r.triggered=true;r.completed=true;r.skipped=false;r.step=-1;r.revision=m.revision;persist();}
  draw();return true;
 };
 globalThis.tutorialNotice=function(id,action){
  const m=byId(id);if(!m)return false;const n=notices.get(id);notices.delete(id);
  if(action==='go'){const r=begin(id,n?.kind==='revision'?'replay':'normal');if(!r.ok)toast(r.error);return r.ok;}
  if(action==='skip'&&n?.kind!=='revision'&&m.skippable){const r=rec(id);r.skipped=true;persist();}
  draw();return true;
 };
 globalThis.replayTutorial=function(id){const r=begin(id,'replay');if(!r.ok){toast(r.error);return false;}closeModal();return true;};

 // ---------- automatic triggers ----------
 // New gear is counted by id as it appears. Drops, shop and wishing-lake gear carry acquiredAt; starting gear does not,
 // and neither does the gear already owned when tracking begins (the baseline).
 let known=null,knownOwner=null;
 function trackGear(){
  if(!party)return false;const ids=allGear().map(g=>g.id);
  if(knownOwner!==party||!known){known=new Set(ids);knownOwner=party;return false;}
  let n=0;for(const g of allGear())if(!known.has(g.id)&&!g.unidentified){known.add(g.id);if(normalGear(g)&&g.acquiredAt!==undefined)n++;}
  if(n){const t=ensure();t.events.gearAcquired=Math.min(1e9,(t.events.gearAcquired||0)+n);}return n>0;
 }
 // v0.198: count gear when it enters the bag, so the counter is part of the same save as the gear (an offline checkpoint
 // or a reload no longer depends on whether a redraw ran in between).
 {const addBase=addGear;addGear=function(...args){const out=addBase.apply(this,args);if(knownOwner===party&&known)trackGear();return out;};}
 // Pages opened by a developer test run are not the player's visits.
 function notePage(page){const t=party&&ensure();if(!t||!Object.hasOwn(M.PAGES,page)||t.pages[page])return false;t.pages[page]=1;return true;}
 function evaluate(){
  if(!playing())return;
  const page=currentPage();let dirty=trackGear();
  if(persistPending)dirty=true;
  if(page!==lastTab){if(notePage(page))dirty=true;lastTab=page;}
  if(party.tutorials?.auto===false){if(dirty)persist();return;}
  for(const m of design.modules){
   if(!live(m)||!met(m.prerequisites))continue;
   const r=peek(m.id);
   // Revised content: offer it once to players who completed an older revision; never force it.
   if(false&&m.reprompt&&r?.completed&&(r.revision||1)<m.revision&&(r.notifiedRevision||0)<m.revision&&m.replayable){notices.set(m.id,{kind:'revision'});rec(m.id).notifiedRevision=m.revision;dirty=true;continue;}
   if(r?.completed||r?.skipped)continue;
   // v0.310: no 新功能 cards; an unlock guide opens its corner popup once, when nothing else is shown.
   if(m.trigger.type==='unlock'&&!r?.notified&&!tip&&!blocked()){rec(m.id).notified=true;dirty=true;begin(m.id,'normal');}
  }
  if(dirty)persist();
  // A guide popup belongs to its page: leaving the page puts it away unread, and it shows again on the next visit.
  if(tip){const m=byId(tip.id);if(tip.mode==='normal'&&m&&m.trigger.type==='pageEnter'&&page!==m.trigger.page){tip=null;draw();}else return;}
  if(blocked())return;
  // One guide at a time: the first eligible module in list order whose page is open starts (or resumes).
  for(const m of design.modules){
   if(!live(m)||m.trigger.type!=='pageEnter'||!met(m.prerequisites))continue;
   const r=peek(m.id);if(r?.completed||r?.skipped)continue;
   const at=r?.triggered&&r.step>=0&&r.step<m.steps.length?r.step:0,startPage=at?pageOf(m.steps[at])||m.trigger.page:m.trigger.page;
   if(page!==startPage&&!(at&&page===m.trigger.page))continue;
   if(m.steps[at]?.requires?.conditions?.length&&!met(m.steps[at].requires)&&at===0)continue;
   const out=begin(m.id,'normal');if(out.ok)return;
  }
 }
 // Passive completion for condition-type modules the player already finished reading.
 function passiveCompletion(){if(!playing())return;let dirty=false;for(const m of design.modules){if(m.completion.type!=='condition')continue;const r=peek(m.id);if(r?.triggered&&!r.completed&&!r.skipped&&r.step===-1&&met(m.completion.condition)){r.completed=true;r.revision=m.revision;dirty=true;}}if(dirty)persist();}
 // ---------- drawing ----------
 const esc2=s=>typeof esc==='function'?esc(String(s??'')):String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 function layer(id,tag='div'){let n=document.getElementById(id);if(!n){n=document.createElement(tag);n.id=id;n.hidden=true;document.body.appendChild(n);}return n;}
 function draw(){
  if(typeof document.createElement!=='function'||!document.body)return;
  const box=layer('tutorial-notices');
  // Notices: non-blocking cards; at most three shown.
  const shown=playing()?[...notices.entries()].filter(([id])=>byId(id)).slice(0,3):[];
  const html=shown.map(([id,n])=>{const m=byId(id);return `<div class="tutorial-notice" data-tutorial-notice="${esc2(id)}"><b>${n.kind==='revision'?'教學已更新：':'新功能：'}${esc2(m.title)}</b><p>${esc2(n.kind==='revision'?'內容有新的步驟，可以重新看一次。':m.trigger.notifyText||m.description)}</p><div class="tutorial-card-actions"><button type="button" class="primary" onclick="tutorialNotice('${esc2(id)}','go')">${m.trigger.type==='pageEnter'&&n.kind!=='revision'?'前往':'查看'}</button>${n.kind!=='revision'&&m.skippable?`<button type="button" onclick="tutorialNotice('${esc2(id)}','skip')">不需要</button>`:''}<button type="button" onclick="tutorialNotice('${esc2(id)}','later')">關閉</button></div></div>`;}).join('');
  if(box.dataset.html!==html){box.innerHTML=html;box.dataset.html=html;}box.hidden=!html;
  drawTip();
 }
 function drawTip(){
  const box=layer('tutorial-tip'),m=tip&&byId(tip.id);
  box.setAttribute('role','status');box.setAttribute('aria-live','polite');box.setAttribute('aria-label','說明');
  if(!m||!playing()){box.hidden=true;return;}
  const html=`<div class="tutorial-card-head"><span>${M.CATEGORIES[m.category]&&M.CATEGORIES[m.category]!==m.title?esc2(M.CATEGORIES[m.category])+' · ':''}${esc2(m.title)}</span></div><ul class="tutorial-tip-steps">${m.steps.map(s=>`<li><b>${esc2(s.title)}</b><p>${esc2(s.text)}</p></li>`).join('')}</ul><div class="tutorial-card-actions"><button type="button" onclick="tutorialCloseTip()">關閉</button></div>`;
  if(box.dataset.html!==html){box.innerHTML=html;box.dataset.html=html;box.dataset.tutorialTip=m.id;}
  // Inside an open dialog (the wishing lake) the popup joins it, so it is not under the dialog.
  const dlg=modal(),host=dlg||document.body;if(box.parentElement!==host)host.appendChild(box);
  box.hidden=false;
 }
 // ---------- review (Settings → 教學回顧) ----------
 let reviewOpen='';
 globalThis.toggleTutorialReview=id=>{reviewOpen=reviewOpen===id?'':id;render();};
 globalThis.tutorialReviewView=function(){
  if(!party)return '';
  const rows=design.modules.filter(unlocked);
  if(!rows.length)return '<section class="panel option-row"><div><h2>教學回顧</h2><p class="small">目前沒有已解鎖的教學。</p></div></section>';
  return rows.map(m=>{
   const st=status(m),why=creatingCharacter()?'建立角色後才能重播':!m.replayable?'這個教學不提供重播':'';
   const steps=reviewOpen===m.id?`<ol class="tutorial-review-steps">${m.steps.map(s=>`<li><b>${esc2(s.title)}</b>：${esc2(s.text)}</li>`).join('')}</ol>`:'';
   return `<section class="panel option-row tutorial-review" data-tutorial-review="${esc2(m.id)}"><div><h2>${esc2(m.title)} <span class="tag">${esc2(M.TYPES[m.type])}</span> <span class="tag">${esc2(STATUS_TEXT[st])}</span></h2><p class="small">${esc2(M.CATEGORIES[m.category])} · ${esc2(m.description)}</p>${steps}${why?`<p class="small">${esc2(why)}</p>`:''}</div><div class="actions"><button type="button" onclick="toggleTutorialReview('${esc2(m.id)}')">${reviewOpen===m.id?'收起說明':'查看說明'}</button><button type="button" class="primary" onclick="replayTutorial('${esc2(m.id)}')" ${why?'disabled':''}>${m.type==='guide'?'重新執行引導':'重新查看'}</button></div></section>`;
  }).join('');
 };

 // ---------- balance document ----------
 const ctx=d=>({quests:d.story?.quests,items:d.items});
 EmberwildSteps.wrap('exportableBalance','tutorial-runtime',exportBase=>function(){return {...exportBase(),tutorials:copy(design)};});
 EmberwildSteps.wrap('validateBalanceConfig','tutorial-runtime',validateBase=>function(input){const d=validateBase(input);d.tutorials=M.validate(input.tutorials??M.defaults(),ctx(d));return d;});
 EmberwildSteps.wrap('applyBalanceConfig','tutorial-runtime',applyBase=>function(input,options={}){
  const d=validateBalanceConfig(input),old=design;design=d.tutorials;
  try{const out=applyBase(d,options);if(out===false){design=old;return out;}
   draw();return out;}catch(e){design=old;throw e;}
 });
 try{const d=JSON.parse(balanceSourceText()||'null');if(d?.tutorials)design=M.validate(d.tutorials,ctx(d));}catch(e){console.warn(e);}

 // ---------- save ----------
 EmberwildSteps.wrap('validateParty','tutorial-runtime',validatePartyBase=>function(raw){const p=validatePartyBase(raw);const t=validateProgress(raw?.tutorials);if(t)p.tutorials=t;else delete p.tutorials;return p;});
 EmberwildSteps.wrap('packParty','tutorial-runtime',packBase=>function(){const out=packBase();if(party?.tutorials)out.tutorials=copy(party.tutorials);return out;});
 EmberwildSteps.wrap('loadParty','tutorial-runtime',loadBase=>function(...args){const out=loadBase(...args);tip=null;/* v0.198: the gear baseline is the loaded save, so gear gained by the offline settlement that follows the load still counts. */known=party?new Set(allGear().map(g=>g.id)):null;knownOwner=party;notices.clear();lastTab=null;ensure();return out;});
 // Only a character made through the prologue gets automatic guides; one made by a direct start(job) (old flow, tests)
 // is treated as already arrived, like the prologue does.
 // The prologue creates its character through the starter pack's asPrologue(); that marks it.
 const SP=globalThis.__EMBERWILD_STARTER_PACK;if(SP?.asPrologue){const base=SP.asPrologue;SP.asPrologue=function(action){viaPrologue=true;try{return base.call(this,action);}finally{viaPrologue=false;}};}
 const startBase=start;start=function(...args){creating=true;let out;try{out=startBase(...args);}finally{creating=false;}notices.clear();lastTab=null;if(party&&!party.tutorials)party.tutorials=fresh(viaPrologue);viaPrologue=false;known=null;trackGear();return out;};
 const newGameBase=newGame;newGame=function(...args){tip=null;notices.clear();return newGameBase(...args);};

 EmberwildSteps.wrap('render','tutorial-runtime',baseRender=>function(...args){const out=baseRender(...args);try{evaluate();draw();}catch(e){console.warn(e);}return out;});
 installHooks();
 setInterval(()=>{try{if(!playing()){draw();return;}evaluate();passiveCompletion();drawTip();}catch(e){console.warn(e);}},200);

 // ---------- developer API (balance editor preview) ----------
 function report(){
  const out={ready:!!party&&!!state,prologue:prologueRunning(),tip:tip?{id:tip.id,mode:tip.mode}:null};
  return out;
 }
 function moduleReport(id){const m=byId(id);if(!m||!party)return null;return {id,trigger:{type:m.trigger.type,page:m.trigger.page,notify:m.trigger.notify},prerequisites:{met:met(m.prerequisites),conditions:explain(m.prerequisites)},completion:{type:m.completion.type,met:m.completion.type==='condition'?met(m.completion.condition):null,conditions:m.completion.type==='condition'?explain(m.completion.condition):[]},record:copy(peek(id)||null),status:status(m)};}
 globalThis.__EMBERWILD_TUTORIAL=Object.freeze({
  // Windows loaded after this file (the enhancement window) report lesson events here; only known counters count.
  notify(kind){if(COUNTERS.includes(kind))count(kind);},
  get design(){return copy(design);},
  records:()=>copy(party?.tutorials||null),
  status:report,module:moduleReport,
  start:(id,mode='normal')=>begin(id,mode),
  targets:()=>Object.fromEntries(Object.keys(M.TARGETS).map(id=>[id,resolve(id).state])),
  value:c=>value(c),met,validateProgress,fresh,evaluate,draw
 });
 draw();
})();
