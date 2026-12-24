/* One persisted encounter projection. Only configuration is frozen; vitals,
   rewards and progression continue to belong to the real actors. Each generator
   step restores the editable configuration before yielding to the UI. */
(()=>{
 'use strict';
 const S=__EMBERWILD_SKILLS,copy=EmberwildSkillSystem.copy;
 // tokenId: a companion token changed during an encounter applies from the next encounter, like gear.
 const fields=['skills','supportLevels','active','procSlots','supportSlots','skillLoadout','passiveEnabled','equipped','tokenId'];
 // frozenActive: the lineup that started the encounter; roster changes during it apply from the next encounter.
 let owner=null,rows=null,active=false,live=null,notified=false,frozenActive=null,liveActive=null;
 const gemEffects=new Map();
 // tokenId is always stored (null when absent) so a fresh session and a loaded save produce the same snapshot.
 const values=h=>Object.fromEntries(fields.filter(k=>k==='tokenId'||h[k]!==undefined).map(k=>[k,k==='tokenId'?h[k]??null:h[k]]));
 function assign(h,v){for(const k of fields){if(Object.hasOwn(v,k))h[k]=v[k];else delete h[k];}}
 // rows is only ever replaced (capture/clear/restore), never edited in place, so lookups
 // are memoised per rows array: combat reads these on every passive and skill check.
 let rowCacheFor=null,rowCache=new WeakMap(),learnedCache=new WeakMap();
 const row=h=>{
  if(owner!==party)return false;if(!rows)return undefined;
  if(rowCacheFor!==rows){rowCacheFor=rows;rowCache=new WeakMap();learnedCache=new WeakMap();}
  if(!h||typeof h!=='object')return rows.find(r=>r.key===memberKey(h));
  if(rowCache.has(h))return rowCache.get(h);
  const found=rows.find(r=>r.key===memberKey(h));rowCache.set(h,found);return found;
 };
 const learnedIds=r=>{let set=learnedCache.get(r);if(!set){set=new Set(r.learned);learnedCache.set(r,set);}return set;};
 const pending=()=>!!(owner===party&&rows&&foes.length&&foes.some(e=>e.hp>0));
 function capture(){
  S.refreshAll();owner=party;notified=false;gemEffects.clear();frozenActive=[...party.active];
  rows=heroes().map(h=>({key:memberKey(h),config:copy(values(h)),gear:copy(equipment(h)),learned:S.system().definitions.filter(sk=>S.learned(h,sk)).map(sk=>sk.id)}));
 }
 function editable(fn){
  if(!active)return fn();
  const frozen=new Map(party.members.map(h=>[h,values(h)]));
  const frozenLineup=party.active;active=false;for(const [h,v] of live)assign(h,v);if(liveActive)party.active=liveActive;
  try{return fn();}finally{for(const h of live.keys())live.set(h,values(h));for(const [h,v] of frozen)assign(h,v);if(liveActive){liveActive=party.active;party.active=frozenLineup;}active=true;}
 }
 function combat(fn){
  if(active||!pending())return fn();
  const prior=live;live=new Map(party.members.map(h=>[h,values(h)]));
  for(const h of party.members){const r=row(h);if(r)assign(h,copy(r.config));}
  const priorActive=liveActive;liveActive=null;if(frozenActive){liveActive=party.active;party.active=frozenActive.filter(k=>partyMember(k));}
  active=true;
  try{return fn();}finally{active=false;for(const [h,v] of live)assign(h,v);live=prior;if(liveActive)party.active=liveActive;liveActive=priorActive;}
 }
 function clear(){owner=null;rows=null;notified=false;frozenActive=null;gemEffects.clear();}
 function notify(){if(pending()&&!notified){notified=true;toast('配置已更新，將於下一場戰鬥生效。');}}
 function validate(data,members){
  if(data==null)return;
  if(data.version!==1||!Array.isArray(data.heroes)||data.heroes.length>members.length||new Set(data.heroes.map(r=>r.key)).size!==data.heroes.length)throw Error('戰鬥配置快照無效');
  if(data.active!==undefined&&(!Array.isArray(data.active)||!data.active.length||data.active.length>3||new Set(data.active).size!==data.active.length||data.active.some(k=>!members.some(h=>memberKey(h)===k))))throw Error('戰鬥配置出戰隊員無效');
  for(const r of data.heroes){
   const h=members.find(h=>memberKey(h)===r.key),c=r.config;
   // 技能刪除或改 id 後，舊快照的已學清單丟掉不存在的 id，不拒絕整份存檔。
   if(Array.isArray(r.learned))r.learned=r.learned.filter(id=>S.byId(id));
   if(c?.passiveEnabled&&typeof c.passiveEnabled==='object'&&!Array.isArray(c.passiveEnabled))for(const id of Object.keys(c.passiveEnabled))if(!S.byId(id))delete c.passiveEnabled[id];
   if(!h||!c||Object.keys(c).some(k=>!fields.includes(k))||!Array.isArray(r.gear)||r.gear.length>5||!Array.isArray(r.learned)||new Set(r.learned).size!==r.learned.length||r.learned.some(id=>!S.byId(id)?.jobs.includes(h.job)))throw Error('戰鬥配置角色無效');
   // skills／supportLevels 存 {技能id: 等級}；舊快照仍可能是陣列。
   const badLevel=n=>!Number.isInteger(n)||n<0||n>5;
   for(const [f,kind] of [['skills','core'],['supportLevels','support']]){const box=c[f];
    if(Array.isArray(box)){if(box.length>64||box.some(badLevel))throw Error('戰鬥配置技能無效');c[f]=Object.fromEntries(box.map((n,i)=>[skillIdAt(h.job,kind,i),n]).filter(([id,n])=>id&&n>0));} // index-ok: 舊版陣列快照轉 id
    else if(!box||typeof box!=='object'||Object.keys(box).length>64||Object.entries(box).some(([id,n])=>skillIndexOf(h.job,kind,id)<0||badLevel(n)))throw Error('戰鬥配置技能無效');}
   for(const [f,kind] of [['active','core'],['procSlots','core'],['supportSlots','support']])if(!Array.isArray(c[f])||c[f].length>64||c[f].some(id=>id!==null&&(typeof id!=='string'||skillIndexOf(h.job,kind,id)<0)))throw Error('戰鬥配置技能槽無效');
   if(!Array.isArray(c.equipped)||c.equipped.length!==5||c.equipped.some(id=>id!==null&&typeof id!=='string')||c.tokenId!=null&&typeof c.tokenId!=='string'||!c.passiveEnabled||typeof c.passiveEnabled!=='object'||Array.isArray(c.passiveEnabled)||Object.entries(c.passiveEnabled).some(([id,v])=>S.byId(id)?.type!=='passive'||typeof v!=='boolean'))throw Error('戰鬥配置啟用資料無效');
   if(h.companionId===undefined&&(!c.skillLoadout||['active','proc','support'].some(k=>!Array.isArray(c.skillLoadout[k])||c.skillLoadout[k].some(id=>id!==null&&!r.learned.includes(id)))))throw Error('戰鬥配置技能引用無效');
   for(const g of r.gear){if(!g||typeof g.id!=='string'||!Number.isInteger(g.slot)||g.slot<0||g.slot>4||!Array.isArray(g.affix))throw Error('戰鬥配置裝備無效');EmberwildSkillSystem.gear(g,{legacy:true,system:S.system()});}
  }
 }
 globalThis.EmberwildBattleConfiguration={begin:capture,get active(){return active;},has:h=>!!row(h),learned:(h,id)=>{const r=row(h);return !!r&&learnedIds(r).has(id);},pending,notify,editable,combat,
  equipmentEffects(h,read){if(!row(h))return read();if(!gemEffects.has(memberKey(h)))gemEffects.set(memberKey(h),read());return gemEffects.get(memberKey(h));},
  pack:()=>owner===party&&rows?{version:1,heroes:copy(rows),...(frozenActive?{active:[...frozenActive]}:{})}:null,
  validate,restore(data){clear();if(data){validate(data,party.members);owner=party;rows=copy(data.heroes);frozenActive=data.active?[...data.active]:rows.map(r=>r.key).filter(k=>party.active.includes(k));}else if(foes.some(e=>e.hp>0))editable(capture);}
 };
 EmberwildSteps.wrap('equipment','battle-configuration',liveEquipment=>function(h=state){return active&&row(h)?row(h).gear:liveEquipment(h);});
 EmberwildSteps.wrap('spawnGroup','battle-configuration',spawn=>function(...args){return editable(()=>{capture();for(const h of heroes())h.hp=Math.min(h.hp,stats(h).hp);return spawn(...args);});});
 EmberwildSteps.wrap('resetEncounter','battle-configuration',reset=>function(...args){clear();return reset(...args);});
 const withCombat=fn=>function(...args){return combat(()=>fn(...args));};
 // These entry points also support manual casts, status ticks and battle details.
 for(const name of ['battleStats','castPartySkill','castSupport','performHeroBasic','performEnemyAction','resolveHit','effectTotal']){
  EmberwildSteps.wrap(name,'battle-configuration',withCombat);
 }
 for(const name of ['inspect','showUnit'])EmberwildSteps.wrap('EmberwildBattleSummary.'+name,'battle-configuration',withCombat);
 // Saving and progression always see the latest permanent configuration, even
 // when a reward or a checkpoint is produced inside an encounter step.
 const withPermanent=fn=>function(...args){return editable(()=>fn(...args));};
 EmberwildSteps.wrap('save','battle-configuration',base=>{const saveBase=withPermanent(base);return function(...args){return __EMBERWILD_TEAMS.savingSuppressed()?true:saveBase(...args);};});
 EmberwildSteps.wrap('packParty','battle-configuration',withPermanent);
 EmberwildSteps.wrap('render','battle-configuration',withPermanent);
})();
