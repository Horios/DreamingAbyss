
(()=>{
/* STATUS_PURE_START */
const STATUS_SCHEMA_VERSION=1;
const STATUS_TAGS=['modifier'];
const STATUS_MODIFIER_KINDS=['damageSpread'];
const STATUS_ELEMENTS=['physical','fire','ice','wind','light','shadow'];
function statusNum(v,fallback=0){v=Number(v);return Number.isFinite(v)?v:fallback;}
function statusInt(v,fallback=0,min=0,max=99){return Math.max(min,Math.min(max,Math.round(statusNum(v,fallback))));}
function statusPolarity(def){
  if(['buff','debuff','neutral'].includes(def?.polarity))return def.polarity;
  let good=false,bad=false;
  for(const m of def?.modifiers||[]){if(!m.value)continue;if(m.value>0)good=true;else bad=true;}
  return good===bad?'neutral':good?'buff':'debuff';
}
function normalizeStatusDefinition(raw,index=0){
  raw=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
  const tags=[...new Set((Array.isArray(raw.tags)?raw.tags:[]).filter(x=>STATUS_TAGS.includes(x)))];
  const modifiers=tags.includes('modifier')?(Array.isArray(raw.modifiers)?raw.modifiers:[]).slice(0,3).map(x=>({kind:STATUS_MODIFIER_KINDS.includes(x?.kind)?x.kind:'damageSpread',value:statusNum(x?.value,0)})):[];
  return {...(raw.timing?{timing:deepClone(raw.timing)}:{}),polarity:['auto','buff','debuff','neutral'].includes(raw.polarity)?raw.polarity:'auto',id:String(raw.id||('status-'+(index+1))).trim()||('status-'+(index+1)),name:String(raw.name||'未命名狀態').trim()||'未命名狀態',tags,duration:statusInt(raw.duration,1,1,99),modifiers};
}
function validateStatusDefinition(raw){
  const s=normalizeStatusDefinition(raw),issues=[];
  if(!s.id)issues.push('缺少狀態 ID');
  if(!s.name)issues.push('缺少狀態名稱');
  if(!Number.isInteger(s.duration)||s.duration<1||s.duration>99)issues.push('持續回合必須介於 1～99');
  if(s.modifiers.length>3)issues.push('增減益最多三種');
  return issues;
}
function statusPureSelfTest(){
  const samples=[
    {id:'cap-test',name:'上限測試',tags:['modifier'],duration:150,modifiers:[{kind:'damageSpread',value:.1},{kind:'damageSpread',value:.2},{kind:'damageSpread',value:.3},{kind:'damageSpread',value:.4}]},
    {id:'mark',name:'標記',tags:[],duration:2}
  ];
  const normalized=samples.map(normalizeStatusDefinition),issues=normalized.flatMap(validateStatusDefinition);
  return {schema:STATUS_SCHEMA_VERSION,ok:issues.length===0&&normalized[0].duration===99&&normalized[0].modifiers.length===3,issues,summary:normalized.map(s=>({id:s.id,duration:s.duration,tags:s.tags}))};
}
/* STATUS_PURE_END */

const STATUS_TARGETS=['enemy','enemies','self','weakest','allies'];
const STATUS_TARGET_LABELS={enemy:'目前敵人',enemies:'敵方全體',self:'自己',weakest:'生命比例最低隊友',allies:'我方全體'};
const STATUS_HERO_ONLY_MODIFIERS=new Set(['damageSpread']);
function statusAllowedTargetsForDefinition(def){
  if(!def)return STATUS_TARGETS.slice();
  const heroOnly=def.modifiers.some(m=>STATUS_HERO_ONLY_MODIFIERS.has(m.kind));
  if(heroOnly)return ['self','weakest','allies'];
  return STATUS_TARGETS.slice();
}
let statusDefinitions=[];
let activeStatuses=[];
let lastStatusTickClock=-1;
const deepClone=v=>JSON.parse(JSON.stringify(v));
const normalizeStatusList=list=>Array.isArray(list)?list.map((x,i)=>normalizeStatusDefinition(x,i)):[];
function statusById(id){return statusDefinitions.find(x=>x.id===id)||null;}
function statusTargetKey(target){return target&&Object.prototype.hasOwnProperty.call(target,'job')?heroKey(target):target?.id||null;}
function statusTargetByKey(key){if(!key)return null;if(String(key).startsWith('hero-'))return party?.members?.find(h=>heroKey(h)===key)||null;return foes?.find(e=>e.id===key)||null;}
function statusIsHero(target){return !!target&&Object.prototype.hasOwnProperty.call(target,'job');}
function statusMaxHp(target){return statusIsHero(target)?Math.max(1,Number(stats(target).hp)||1):Math.max(1,Number(target?.maxhp??target?.maxHp??target?.hp)||1);}
function statusAttack(target){return statusIsHero(target)?Math.max(0,Number(battleStats(target).atk)||0):Math.max(0,Number(target?.atk)||0);}
function statusDefense(target){return statusIsHero(target)?Math.max(0,Number(battleStats(target).def)||0):Math.max(0,Number(target?.def)||0);}
function statusApplyShieldAwareDamage(target,amount,bypassShield=false){
  amount=Math.max(0,Math.round(amount));if(amount<=0){globalThis.EmberwildBattleEffects?.result('resolved',target,null,{critical:false});return 0;}
  const before=Math.max(0,Number(target.hp)||0);let hpDamage=amount;
  if(!bypassShield&&statusIsHero(target)){
    const absorb=Math.min(Math.max(0,Number(target.shield)||0),amount);target.shield=Math.max(0,(Number(target.shield)||0)-absorb);hpDamage=Math.max(0,amount-absorb);if(absorb>0&&typeof recordCombatContribution==='function')recordCombatContribution(target,'mitigation',absorb);
  }else if(!bypassShield&&!statusIsHero(target)){
    const api=globalThis.EmberwildControlState,p=api?.states?.[target.id]?.polymorph;
    if(p?.shield>0){const absorb=Math.min(p.shield,amount);p.shield=Math.max(0,p.shield-absorb);hpDamage=Math.max(0,amount-absorb);if(p.shield<=0){delete api.states[target.id].polymorph;note(combatEnemyName(target)+' 的變形護盾被持續效果打破，變形解除。');}}
    const absorb=Math.min(Math.max(0,Number(target.shield)||0),hpDamage);target.shield=Math.max(0,(Number(target.shield)||0)-absorb);hpDamage-=absorb;
  }
  target.hp=Math.max(0,before-hpDamage);globalThis.EmberwildBattleEffects?.result('resolved',target,null,{critical:false});const dealt=Math.max(0,before-target.hp);if(statusIsHero(target)){globalThis.EmberwildTokenRuntime?.afterDamage(target,null,before,target.hp);if(typeof recordCombatContribution==='function')recordCombatContribution(target,'taken',amount-hpDamage+dealt);}return dealt;
}
function tickCustomStatuses(){
  if(globalThis.EmberwildSecondsCombat?.active)return;
  if(lastStatusTickClock===partyClock)return;lastStatusTickClock=partyClock;
  const keep=[];
  for(const inst of activeStatuses){
    const target=statusTargetByKey(inst.targetKey),elapsed=partyClock-inst.appliedClock;
    if(inst.definition.triggers){
      if(!target||target.hp<=0&&target.__eventDeathHandled||partyClock>=inst.expiresClock)continue;
      keep.push(inst);continue;
    }
    if(!target||target.hp<=0)continue;
    if(elapsed<inst.duration)keep.push(inst);
  }
  activeStatuses=keep;
}
function statusTargetsForSkill(h,meta){
  const mode=STATUS_TARGETS.includes(meta?.statusTarget)?meta.statusTarget:'enemy';
  if(mode==='self')return [h];if(mode==='allies')return living();if(mode==='weakest'){const xs=[...living()].sort((a,b)=>a.hp/statusMaxHp(a)-b.hp/statusMaxHp(b));return xs.length?[xs[0]]:[];}if(mode==='enemies')return foes.filter(e=>e.hp>0);const e=foes.find(enemyAvailableForSingleTarget);return e?[e]:[];
}
function customStatusSummary(def){return def?'純標記狀態':'未指定狀態';}
function customStatusTooltip(def){
 if(!def)return '狀態效果';
 const pct=v=>Number((Math.max(0,Number(v)||0)*100).toFixed(1))+'%';
 const bits=[];
 for(const t of def.triggers||[])bits.push(({targetTurnEnd:'受術者回合結束（含受控）',targetDeath:'受術者死亡'})[t.event]+'：'+pct(t.power)+' '+(t.target==='enemies'?'敵方全體':'目標')+' '+(ELEMENTS[t.element]||t.element)+'；觸發後'+(def.removeOnTrigger?'移除':'保留'));
 if(def.permanent)bits.push('永久');
 return bits.join('；')||'狀態效果';
}


const statusInitiativeBase=initiativeOrder;
initiativeOrder=function(){tickCustomStatuses();return statusInitiativeBase();};

const statusCastBase=castPartySkill;
castPartySkill=function(h,i,v){
  const sk=CLASSES[h.job]?.skills?.[i],meta=sk?.[6];if(!sk||sk[5]!=='applyStatus')return statusCastBase(h,i,v);
  const def=statusById(meta?.statusId);if(!def||!statusAllowedTargetsForDefinition(def).includes(meta?.statusTarget||'enemy'))return false;const targets=statusTargetsForSkill(h,meta).slice(0,meta?.statusMaxTargets??99);if(!targets.length)return false;
  let success=false;for(const target of targets)success=applyCustomStatus(def,h,target)||success;
  const mastery=globalThis.__EMBERWILD_MASTERY;
  if(success&&meta?.mastery&&mastery?.gainMastery)mastery.gainMastery(h,meta.mastery,mastery.masterySettings().skillUseXp);
  return success;
};
function customStatusRemainingTurns(inst){
  if(inst.definition?.permanent)return Infinity;
  return Math.max(0,Math.ceil(inst.definition?.triggers&&inst.definition.durationClock!=='battle'?(inst.remainingTurns??inst.duration):inst.expiresClock-partyClock));
}
const statusCoreDetailBase=coreSkillDetail;
coreSkillDetail=function(job,i,h=state){const sk=CLASSES[job]?.skills?.[i];if(sk?.[5]!=='applyStatus')return statusCoreDetailBase(job,i,h);const def=statusById(sk[6]?.statusId),target=STATUS_TARGET_LABELS[sk[6]?.statusTarget]||STATUS_TARGET_LABELS.enemy;return '套用狀態：'+(def?.name||'未指定')+' · 目標 '+target+' · '+(def?(def.permanent?'永久':def.duration+' 回合')+' · '+customStatusSummary(def):'請在平衡設計器指定狀態');};

if(typeof effectBadges==='function'){
  const statusBadgesBase=effectBadges;
  effectBadges=function(key){let html=statusBadgesBase(key);for(const x of activeStatuses.filter(s=>s.targetKey===key&&partyClock<s.expiresClock)){html+=combatStatusBadge(x.name,customStatusRemainingTurns(x),customStatusTooltip(x.definition),x.definition.permanent?'永久':'');}return html;};
}
if(typeof battleBuffRows==='function'){
  const statusRowsBase=battleBuffRows;
  battleBuffRows=function(){const rows=activeStatuses.filter(x=>partyClock<x.expiresClock).map(x=>{const t=statusTargetByKey(x.targetKey),time=x.definition.permanent?'永久':customStatusRemainingTurns(x)+' / '+x.duration+' 回合';return '<tr><td>'+esc(t?(statusIsHero(t)?characterName(t):t.name):x.targetKey)+'</td><td>'+esc(x.name)+'</td><td>'+esc(customStatusSummary(x.definition))+'</td><td class="buff-time">'+time+'</td><td>自訂狀態</td></tr>';});const base=statusRowsBase();return rows.length?rows.join('')+(base.includes('no-buffs')?'':base):base;};
}

function attachStatusSkillExtras(raw){
  for(let job=0;job<(raw?.classes||[]).length;job++)for(let i=0;i<(raw.classes[job]?.skills||[]).length;i++){
    const src=raw.classes[job].skills[i],runtime=CLASSES[job]?.skills?.[i];if(!runtime||src?.effect!=='applyStatus')continue;runtime[6]??={};runtime[6].statusMaxTargets=src.statusMaxTargets??99;runtime[6].statusId=String(src.statusId||'');runtime[6].statusTarget=STATUS_TARGETS.includes(src.statusTarget)?src.statusTarget:'enemy';
  }
}
const statusValidateBase=validateBalanceConfig;
validateBalanceConfig=function(input){
  const out=statusValidateBase(input),defs=normalizeStatusList(input?.statusDefinitions),ids=new Set();
  for(const [i,d] of defs.entries()){const issues=validateStatusDefinition(d);if(issues.length)throw Error('自訂狀態 '+(i+1)+' 無效：'+issues.join('、'));if(ids.has(d.id))throw Error('自訂狀態 ID 重複：'+d.id);ids.add(d.id);}
  for(const [job,c] of (input?.classes||[]).entries())for(const [i,sk] of (c?.skills||[]).entries())if(sk?.effect==='applyStatus'){const def=defs.find(x=>x.id===String(sk.statusId||'')),target=sk.statusTarget||'enemy';if(!def)throw Error('技能 '+job+'-'+i+' 引用不存在的狀態');if(!STATUS_TARGETS.includes(target))throw Error('技能 '+job+'-'+i+' 的狀態目標無效');if(!statusAllowedTargetsForDefinition(def).includes(target))throw Error('技能 '+job+'-'+i+' 的狀態效果與套用目標方向不相容');}
  out.statusDefinitions=defs;return out;
};
const statusApplyBase=applyBalanceConfig;
applyBalanceConfig=function(input,{persist=true}={}){
  const raw=deepClone(input),out=statusApplyBase(raw,{persist:false});statusDefinitions=normalizeStatusList(raw.statusDefinitions);attachStatusSkillExtras(raw);activeStatuses=[];lastStatusTickClock=-1;
  if(persist)localStorage.setItem(BALANCE_KEY,JSON.stringify(exportableBalance()));if(state)render();return out;
};
const statusExportBase=exportableBalance;
exportableBalance=function(){const out=statusExportBase();out.statusDefinitions=deepClone(statusDefinitions);for(let job=0;job<(out.classes||[]).length;job++)for(let i=0;i<(out.classes[job]?.skills||[]).length;i++){const runtime=CLASSES[job]?.skills?.[i],sk=out.classes[job].skills[i];if(runtime?.[5]==='applyStatus'){sk.effect='applyStatus';sk.statusId=runtime[6]?.statusId||'';sk.statusTarget=STATUS_TARGETS.includes(runtime[6]?.statusTarget)?runtime[6].statusTarget:'enemy';}}out.notes=[...(out.notes||[]),'statusDefinitions 為自訂狀態製作器資料；技能 effect=applyStatus 時以 statusId 引用，statusTarget 決定套用目標。','自訂狀態最多 3 個傷害擴散效果，可加上事件觸發；duration 1～99。'];return out;};

const statusResetEncounterBase=resetEncounter;
resetEncounter=function(){activeStatuses=[];lastStatusTickClock=-1;return statusResetEncounterBase();};
const statusSpawnBase=spawnGroup;
spawnGroup=function(...args){if(!globalThis.EmberwildSecondsCombat?.continuing){activeStatuses=[];lastStatusTickClock=-1;if(party)refillParty();}return statusSpawnBase(...args);};
if(typeof resetBalanceJSON==='function'){
  const statusResetBalanceBase=resetBalanceJSON;
  resetBalanceJSON=function(){statusDefinitions=[];activeStatuses=[];lastStatusTickClock=-1;return statusResetBalanceBase();};
}

// A saved balance file may have been loaded by earlier compatibility layers before this extension installed.
try{const saved=JSON.parse(balanceSourceText()||'null');if(saved?.schema===BALANCE_SCHEMA){statusDefinitions=normalizeStatusList(saved.statusDefinitions);attachStatusSkillExtras(saved);}}catch(e){console.warn('自訂狀態資料還原失敗',e);}


/* ADVANCED_COUNTED_STATUS_EXTENSION */
for(const mode of ['rankedAllies','rankedEnemies'])if(!STATUS_TARGETS.includes(mode))STATUS_TARGETS.push(mode);
Object.assign(STATUS_TARGET_LABELS,{rankedAllies:'依能力排序的我方單位',rankedEnemies:'依能力排序的敵方單位'});
const ADVANCED_STATUS_TARGET_STATS=['attack','defense','maxHp','currentHp','missingHp','shield','level','crit'];
const ADVANCED_STATUS_TARGET_ORDERS=['highest','lowest'];
const PAIN_SPREAD_STATUS_ID='pain-spread';
const PAIN_SPREAD_DEFAULT={id:PAIN_SPREAD_STATUS_ID,name:'苦痛蔓延',polarity:'buff',tags:['modifier'],duration:99,uses:1,stackable:false,modifiers:[{kind:'damageSpread',value:.30,targets:2}]};

const advancedNormalizeStatusBase=normalizeStatusDefinition;
normalizeStatusDefinition=function(raw,index=0){
  const out=advancedNormalizeStatusBase(raw,index),source=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
  out.uses=statusInt(source.uses,0,0,99);out.stackable=source.stackable===true;
  if(source.triggers!==undefined){
    if(!Array.isArray(source.triggers)||source.triggers.length>8)throw Error('狀態事件觸發設定無效');
    out.triggers=source.triggers.map(t=>{
      if(!t||!['targetTurnEnd','targetDeath'].includes(t.event)||!['damage','heal','shield'].includes(t.effect)||!Number.isFinite(t.power)||t.power<0||t.power>100||!['enemies','allies','self','target'].includes(t.target)||!STATUS_ELEMENTS.includes(t.element)||typeof t.allowDeathChain!=='boolean'||!Number.isFinite(t.chainMultiplier)||t.chainMultiplier<0||t.chainMultiplier>100)throw Error('狀態事件積木參數無效');
      return {event:t.event,effect:t.effect,power:t.power,target:t.target,element:t.element,allowDeathChain:t.allowDeathChain,chainMultiplier:t.chainMultiplier};
    });
    if(new Set(out.triggers.map(t=>t.event)).size!==out.triggers.length)throw Error('同一狀態的觸發時機不可重複');
    out.removeOnTrigger=source.removeOnTrigger!==false;
    out.permanent=source.permanent===true;
    out.durationClock=source.durationClock??'target';
    if(!['target','caster','battle'].includes(out.durationClock))throw Error('狀態持續時間時計無效');
  }
  out.modifiers=out.modifiers.map((m,i)=>{if(m.kind==='damageSpread')m.targets=statusInt(source.modifiers?.[i]?.targets,2,1,99);return m;});
  return out;
};
const advancedValidateStatusBase=validateStatusDefinition;
validateStatusDefinition=function(raw){const issues=advancedValidateStatusBase(raw),s=normalizeStatusDefinition(raw);for(const m of s.modifiers)if(m.kind==='damageSpread'&&(!Number.isInteger(m.targets)||m.targets<1||m.targets>99))issues.push('傷害擴散目標數必須介於 1～99');return issues;};
const advancedAllowedTargetsBase=statusAllowedTargetsForDefinition;
statusAllowedTargetsForDefinition=function(def){const out=advancedAllowedTargetsBase(def);if(out.includes('allies')&&!out.includes('rankedAllies'))out.push('rankedAllies');if(out.includes('enemies')&&!out.includes('rankedEnemies'))out.push('rankedEnemies');return out;};
function advancedTargetValue(target,stat){
  if(stat==='attack')return statusAttack(target);if(stat==='defense')return statusDefense(target);if(stat==='maxHp')return statusMaxHp(target);
  if(stat==='currentHp')return Math.max(0,Number(target?.hp)||0);if(stat==='missingHp')return Math.max(0,statusMaxHp(target)-(Number(target?.hp)||0));
  if(stat==='shield')return Math.max(0,Number(target?.shield)||0);if(stat==='level')return Math.max(1,Number(target?.lv)||1);
  if(stat==='crit')return statusIsHero(target)?Math.max(0,Number(battleStats(target).crit)||0):Math.max(0,Number(target?.crit)||0);return 0;
}
const advancedStatusTargetsBase=statusTargetsForSkill;
statusTargetsForSkill=function(h,meta){
  const mode=meta?.statusTarget;if(!['rankedAllies','rankedEnemies'].includes(mode))return advancedStatusTargetsBase(h,meta);
  let pool=mode==='rankedAllies'?living():foes.filter(e=>e.hp>0);if(mode==='rankedAllies'&&meta?.statusTargetIncludeSelf!==true)pool=pool.filter(x=>x!==h);
  const stat=ADVANCED_STATUS_TARGET_STATS.includes(meta?.statusTargetStat)?meta.statusTargetStat:'attack',order=ADVANCED_STATUS_TARGET_ORDERS.includes(meta?.statusTargetOrder)?meta.statusTargetOrder:'highest';
  pool=[...pool].sort((a,b)=>{const av=advancedTargetValue(a,stat),bv=advancedTargetValue(b,stat),delta=order==='lowest'?av-bv:bv-av;if(delta)return delta;return String(statusTargetKey(a)).localeCompare(String(statusTargetKey(b)));});
  return pool.slice(0,1);
};
let advancedStatusSerial=0;
function applyCustomStatus(defOrId,source,target){
  const def=typeof defOrId==='string'?statusById(defOrId):normalizeStatusDefinition(defOrId);if(!def||!target||target.hp<=0)return false;
  const targetKey=statusTargetKey(target),sourceJob=Number.isInteger(source?.job)?source.job:null,sourceKey=sourceJob===null?(source?.id||null):memberKey(source);if(!targetKey)return false;
  if(!def.stackable)activeStatuses=activeStatuses.filter(x=>!(x.statusId===def.id&&x.targetKey===targetKey));
  const inst={id:def.id+'@'+targetKey+'@'+(++advancedStatusSerial),statusId:def.id,name:def.name,sourceJob,sourceKey,sourceName:source?(statusIsHero(source)?characterName(source):combatEnemyName(source)):'未知來源',targetKey,appliedClock:partyClock,duration:def.duration,expiresClock:def.triggers&&(def.permanent||def.durationClock!=='battle')?Number.MAX_SAFE_INTEGER:partyClock+def.duration,remainingTurns:def.duration,remainingUses:def.uses>0?def.uses:null,definition:deepClone(def)};
  activeStatuses.push(inst);
  note((source?(statusIsHero(source)?characterName(source):combatEnemyName(source))+' → ':'')+(statusIsHero(target)?characterName(target):combatEnemyName(target))+' 獲得狀態「'+def.name+'」· '+(def.permanent?'永久':def.duration+' 回合')+(inst.remainingUses===null?'':' · '+inst.remainingUses+' 次'));
  globalThis.EmberwildSecondsCombat?.statusApplied(inst);
  return true;
};
function consumeCustomStatusUse(instanceId,count=1){const inst=activeStatuses.find(x=>x.id===instanceId);if(!inst||inst.remainingUses===null)return false;inst.remainingUses=Math.max(0,inst.remainingUses-Math.max(1,Math.floor(Number(count)||1)));if(inst.remainingUses<=0)activeStatuses=activeStatuses.filter(x=>x.id!==instanceId);return true;}
function ensurePainSpreadDefinition(){if(!statusDefinitions.some(x=>x.id===PAIN_SPREAD_STATUS_ID))statusDefinitions.push(normalizeStatusDefinition(PAIN_SPREAD_DEFAULT,statusDefinitions.length));}
statusDefinitions=statusDefinitions.map((x,i)=>normalizeStatusDefinition(x,i));ensurePainSpreadDefinition();

const advancedSummaryBase=customStatusSummary;
customStatusSummary=function(def){const d=normalizeStatusDefinition(def),bits=[];for(const m of d.modifiers)if(m.kind==='damageSpread')bits.push('單體技能傷害擴散 '+Number((m.value*100).toFixed(2))+'% → 額外 '+m.targets+' 名');if(d.uses>0)bits.push('可觸發 '+d.uses+' 次');bits.push(d.stackable?'可疊加':'不可疊加');const base=advancedSummaryBase(d);return [base,...bits].filter(Boolean).join('；');};

function advancedStatusMetaFromSkill(sk){return {statusTarget:sk?.statusTarget||sk?.target||'enemy',statusTargetStat:sk?.statusTargetStat,statusTargetOrder:sk?.statusTargetOrder,statusTargetIncludeSelf:sk?.statusTargetIncludeSelf};}
const advancedCastSupportBase=castSupport;
castSupport=function(h,index){
  const sk=SUPPORT[h.job]?.[index];if(!sk||sk.kind!=='applyStatus')return advancedCastSupportBase(h,index);
  const def=statusById(sk.statusId);if(!def)return false;const targets=statusTargetsForSkill(h,advancedStatusMetaFromSkill(sk));if(!targets.length)return false;
  let success=false;for(const target of targets)success=applyCustomStatus(def,h,target)||success;if(success)note(characterName(h)+'施放 '+sk.name+' → '+targets.map(t=>statusIsHero(t)?characterName(t):combatEnemyName(t)).join('、'));return success;
};
const advancedSupportDetailBase=typeof supportSkillDetail==='function'?supportSkillDetail:null;
if(advancedSupportDetailBase)supportSkillDetail=function(job,index,h=state){const sk=SUPPORT[job]?.[index];if(!sk||sk.kind!=='applyStatus')return advancedSupportDetailBase(job,index,h);const def=statusById(sk.statusId),metric={attack:'攻擊',defense:'防禦',maxHp:'最大生命',currentHp:'目前生命',missingHp:'已損生命',shield:'護盾',level:'等級',crit:'暴擊率'}[sk.statusTargetStat]||'攻擊';return '套用狀態：'+(def?.name||sk.statusId||'未指定')+' · 目標 '+(sk.statusTarget==='rankedEnemies'?'敵方':'我方')+(sk.statusTargetOrder==='lowest'?'最低':'最高')+metric+(sk.statusTargetIncludeSelf?'（包含自己）':'（不含自己）')+' · '+(def?customStatusSummary(def):'狀態不存在');};

let advancedSpreadContext=null;
function spreadStatusEntries(h){const key=heroKey(h);return activeStatuses.filter(x=>x.targetKey===key&&partyClock<x.expiresClock&&(x.remainingUses===null||x.remainingUses>0)).map(inst=>({inst,mods:inst.definition.modifiers.filter(m=>m.kind==='damageSpread'&&m.value>0&&m.targets>0)})).filter(x=>x.mods.length);}
function isSingleTargetDamageSkill(h,i){const sk=CLASSES[h?.job]?.skills?.[i],meta=sk?.[6]||{};if(!sk||!['damage','drain'].includes(sk[5]))return false;const mode=meta.target||'enemy',max=Math.max(1,Math.floor(meta.maxTargets||1));return mode!=='enemies'&&max===1;}
function beginStatusSkillCast(h,i){if(advancedSpreadContext||!h||!isSingleTargetDamageSkill(h,i))return false;const entries=spreadStatusEntries(h);if(!entries.length)return false;advancedSpreadContext={caster:h,index:i,entries,primary:null,damage:0};return true;}
function recordSpreadDamage(target,h,dealt){if(!advancedSpreadContext||advancedSpreadContext.caster!==h||!(dealt>0)||!target)return;if(!advancedSpreadContext.primary)advancedSpreadContext.primary=target;if(advancedSpreadContext.primary===target)advancedSpreadContext.damage+=dealt;}
function trackedStatusDamage(target,amount,bypassShield=false){const dealt=statusApplyShieldAwareDamage(target,amount,bypassShield);if(advancedSpreadContext)recordSpreadDamage(target,advancedSpreadContext.caster,dealt);return dealt;}
const advancedResolveHitBase=resolveHit;
resolveHit=function(e,amount,h,element,crit,options={}){const dealt=advancedResolveHitBase(e,amount,h,element,crit,options);recordSpreadDamage(e,h,dealt);return dealt;};
function endStatusSkillCast(h,i,result){
  const ctx=advancedSpreadContext;if(!ctx||ctx.caster!==h||ctx.index!==i)return;advancedSpreadContext=null;if(result===false)return;
  for(const entry of ctx.entries){
    if(ctx.primary&&ctx.damage>0){for(const m of entry.mods){const amount=Math.max(0,Math.round(ctx.damage*Math.max(0,Number(m.value)||0))),targets=shuffleCopy(foes.filter(e=>e.hp>0&&e!==ctx.primary)).slice(0,Math.max(1,Math.floor(m.targets||1)));for(const target of targets){const dealt=statusApplyShieldAwareDamage(target,amount,false);if(dealt>0&&typeof recordCombatContribution==='function')recordCombatContribution(h,'damage',dealt);if(dealt>0)note(entry.inst.name+'・傷害擴散 → '+combatEnemyName(target)+' '+dealt+' 傷害','playerDamage');}}}
    consumeCustomStatusUse(entry.inst.id,1);
  }
}
const advancedCastPartyBase=castPartySkill;
castPartySkill=function(h,i,v){const tracking=beginStatusSkillCast(h,i);let result;try{result=advancedCastPartyBase(h,i,v);return result;}finally{if(tracking)endStatusSkillCast(h,i,result);}};

function copyAdvancedTargetMeta(raw){for(let job=0;job<(raw?.classes||[]).length;job++)for(let i=0;i<(raw.classes[job]?.skills||[]).length;i++){const src=raw.classes[job].skills[i],runtime=CLASSES[job]?.skills?.[i];if(!runtime||src?.effect!=='applyStatus')continue;runtime[6]??={};runtime[6].statusTargetStat=ADVANCED_STATUS_TARGET_STATS.includes(src.statusTargetStat)?src.statusTargetStat:'attack';runtime[6].statusTargetOrder=ADVANCED_STATUS_TARGET_ORDERS.includes(src.statusTargetOrder)?src.statusTargetOrder:'highest';runtime[6].statusTargetIncludeSelf=src.statusTargetIncludeSelf===true;}}
function validateAdvancedStatusTarget(sk,label,defs){if(sk?.effect!=='applyStatus'&&sk?.kind!=='applyStatus')return;const target=sk.statusTarget||sk.target||'enemy',def=defs.find(x=>x.id===String(sk.statusId||''));if(!def)throw Error(label+' 引用不存在的狀態');if(!STATUS_TARGETS.includes(target))throw Error(label+' 的狀態目標無效');if(!statusAllowedTargetsForDefinition(def).includes(target))throw Error(label+' 的狀態效果與套用目標方向不相容');if(['rankedAllies','rankedEnemies'].includes(target)){if(sk.statusTargetStat!==undefined&&!ADVANCED_STATUS_TARGET_STATS.includes(sk.statusTargetStat))throw Error(label+' 的排序能力無效');if(sk.statusTargetOrder!==undefined&&!ADVANCED_STATUS_TARGET_ORDERS.includes(sk.statusTargetOrder))throw Error(label+' 的排序方向無效');if(sk.statusTargetIncludeSelf!==undefined&&typeof sk.statusTargetIncludeSelf!=='boolean')throw Error(label+' 的包含自己設定無效');}}
const advancedValidateBalanceBase=validateBalanceConfig;
validateBalanceConfig=function(input){const defs=(input?.statusDefinitions||[]).map((x,i)=>normalizeStatusDefinition(x,i));if(!defs.some(x=>x.id===PAIN_SPREAD_STATUS_ID))defs.push(normalizeStatusDefinition(PAIN_SPREAD_DEFAULT,defs.length));for(const [job,c] of (input?.classes||[]).entries())for(const [i,sk] of (c.skills||[]).entries())validateAdvancedStatusTarget(sk,'技能 '+job+'-'+i,defs);for(const [job,list] of (input?.supportSkills||[]).entries())for(const [i,sk] of (list||[]).entries())validateAdvancedStatusTarget(sk,'輔助技能 '+job+'-'+i,defs);return advancedValidateBalanceBase(input);};
const advancedApplyBalanceBase=applyBalanceConfig;
applyBalanceConfig=function(input,{persist=true}={}){const raw=deepClone(input);raw.statusDefinitions=Array.isArray(raw.statusDefinitions)?raw.statusDefinitions:[];if(!raw.statusDefinitions.some(x=>x?.id===PAIN_SPREAD_STATUS_ID))raw.statusDefinitions.push(deepClone(PAIN_SPREAD_DEFAULT));const out=advancedApplyBalanceBase(raw,{persist:false});statusDefinitions=statusDefinitions.map((x,i)=>normalizeStatusDefinition(x,i));ensurePainSpreadDefinition();copyAdvancedTargetMeta(raw);if(persist)localStorage.setItem(BALANCE_KEY,JSON.stringify(exportableBalance()));if(state)render();return out;};
const advancedExportBalanceBase=exportableBalance;
exportableBalance=function(){const out=advancedExportBalanceBase();ensurePainSpreadDefinition();out.statusDefinitions=deepClone(statusDefinitions);for(let job=0;job<(out.classes||[]).length;job++)for(let i=0;i<(out.classes[job]?.skills||[]).length;i++){const runtime=CLASSES[job]?.skills?.[i],sk=out.classes[job].skills[i];if(runtime?.[5]==='applyStatus'){sk.statusTargetStat=runtime[6]?.statusTargetStat||'attack';sk.statusTargetOrder=runtime[6]?.statusTargetOrder||'highest';sk.statusTargetIncludeSelf=runtime[6]?.statusTargetIncludeSelf===true;}}out.notes=[...(out.notes||[]),'狀態 uses > 0 時代表可觸發次數；stackable 控制同一狀態能否在同一目標並存。damageSpread 於單體傷害技能成功施放時觸發並消耗 1 次。','statusTarget=rankedAllies/rankedEnemies 時，以 statusTargetStat 排序；statusTargetOrder 可選 highest/lowest；statusTargetIncludeSelf 控制我方排序是否包含施術者。'];return out;};
const advancedResetEncounterBase=resetEncounter;
resetEncounter=function(){advancedStatusSerial=0;advancedSpreadContext=null;return advancedResetEncounterBase();};

const visualStatusDamageBase=statusApplyShieldAwareDamage;
statusApplyShieldAwareDamage=function(...args){
  const visual=globalThis.EmberwildBattleEffects;
  if(!visual?.capturing)return visualStatusDamageBase(...args);
  return visual.scope({mode:'damage'},()=>visualStatusDamageBase(...args));
};
globalThis.EmberwildStatusCombatState={pack:()=>({active:activeStatuses,clock:lastStatusTickClock,serial:advancedStatusSerial}),restore:v=>{activeStatuses=v?.active||[];lastStatusTickClock=v?.clock??-1;advancedStatusSerial=v?.serial||0;advancedSpreadContext=null;},seconds:{instances:()=>activeStatuses,definitions:()=>statusDefinitions,replaceInstances:rows=>{activeStatuses=rows;}}};
function collectStatusTriggers(event,target,allowChain=true,chainScale=1,instanceId=null){
  const rows=[];
  for(const inst of [...activeStatuses]){
    if(instanceId&&inst.id!==instanceId)continue;
    if(inst.targetKey!==statusTargetKey(target)||partyClock>=inst.expiresClock||inst.remainingUses===0)continue;
    const trigger=inst.definition.triggers?.find(t=>t.event===event);if(!trigger)continue;
    // Even a suppressed chained death consumes/removes its dead target's mark.
    if(inst.remainingUses!==null)inst.remainingUses=Math.max(0,inst.remainingUses-1);
    if(inst.definition.removeOnTrigger||inst.remainingUses===0||event==='targetDeath')activeStatuses=activeStatuses.filter(x=>x.id!==inst.id);
    if(allowChain)rows.push({instance:deepClone(inst),trigger:{...trigger,power:trigger.power*chainScale}});
  }
  return rows;
}
function tickStatusActorTurns(actor){
  if(globalThis.EmberwildSecondsCombat?.active)return;
  for(const inst of [...activeStatuses]){
    const d=inst.definition;if(!d.triggers||d.permanent||d.durationClock==='battle')continue;
    const match=d.durationClock==='target'?inst.targetKey===statusTargetKey(actor):(inst.sourceKey=== (statusIsHero(actor)?memberKey(actor):actor?.id));
    if(match){inst.remainingTurns=Math.max(0,(inst.remainingTurns??d.duration)-1);if(inst.remainingTurns===0)activeStatuses=activeStatuses.filter(x=>x.id!==inst.id);}
  }
}
globalThis.__EMBERWILD_STATUS_TEST_API={addDefinition(raw){const def=normalizeStatusDefinition(raw);if(!statusById(def.id))statusDefinitions.push(def);},collectTriggers:collectStatusTriggers,tickActorTurns:tickStatusActorTurns,clearEvents(){activeStatuses=activeStatuses.filter(x=>!x.definition.triggers);},tooltip:customStatusTooltip,remainingTurns:customStatusRemainingTurns,schema:STATUS_SCHEMA_VERSION,normalize:normalizeStatusDefinition,validate:validateStatusDefinition,selfTest:statusPureSelfTest,get definitions(){return deepClone(statusDefinitions);},get active(){return deepClone(activeStatuses);},apply:applyCustomStatus,tick:tickCustomStatuses,polarity:statusPolarity,damage:trackedStatusDamage,maxHp:statusMaxHp,consume:consumeCustomStatusUse,beginSkillCast:beginStatusSkillCast,endSkillCast:endStatusSkillCast};
if(state)render();
})();
