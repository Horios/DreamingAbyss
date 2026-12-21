/* Shared token contract; loaded before save validation and embedded in the editor. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.EmberwildTokens=api;})(globalThis,function(){
  'use strict';
  const TYPE='companionToken',VERSION=2,copy=x=>JSON.parse(JSON.stringify(x));
  const stats=['hp','atk','def','crit','critDamage','speedPct','pierce','defenseIgnore','lifesteal','evasion','elementBonus','bossDamage'];
  const effectKeys=['flatAttack','flatHp','flatDefense','attackPct','hpPct','defensePct','crit','critDamage','pierce','defenseIgnore','lifesteal','evasion','elementBonus','bossDamagePct','speedPct','allCooldownReduction','dropRateBonus','basicElement','elementDamagePct','elementResistPct','raceDamagePct','skillEffectPct','skillCooldownReduction'];
  const events=['receivedHit','enemyDeath','healCast'],buffKinds=['guard','attack','speedPct'],kinds=['normal','elite','boss'];
  const elements=['physical','fire','ice','wind','light','shadow'],races=['beast','plant','undead','construct','demon','spirit'];
  const token=(id,name,effects,ability)=>({id,name,description:'',job:'all',quality:0,effects,ability,drop:{enabled:true,weight:1,minLevel:1,maxLevel:60,maps:[],monsters:[],kinds:['normal','elite','boss']}});
  const fx=(key,value)=>({key,value});
  // v2 (2026-12-18): quality changes only the special ability (one tier per quality); base stats scale with enhancement only.
  const guardTier=(value,shield)=>({buffs:[{kind:'guard',value}],durationSeconds:6,cooldownSeconds:8,...(shield?{shieldProc:{chance:shield[0],hpPct:shield[1],durationSeconds:5,cooldownSeconds:10}}:{})});
  const berserkTier=(atk,speed,cooldownSeconds)=>({buffs:[...(atk?[{kind:'attack',value:atk}]:[]),{kind:'speedPct',value:speed}],durationSeconds:5,cooldownSeconds});
  const defaults={schemaVersion:VERSION,drop:{enabled:true,qualityWeightsByKind:{normal:[70,30,0,0],elite:[0,70,30,0],boss:[0,0,80,20]},minLevel:1,maxLevel:60,maps:[],monsters:[],kinds:['normal','elite','boss']},catalog:[
    token('guardian','守護信物',[fx('flatHp',10),fx('flatDefense',2),{key:'elementResistPct',value:3,element:'physical'}],{event:'receivedHit',tiers:[guardTier(.10),guardTier(.13),guardTier(.18,[.10,.20]),guardTier(.20,[.20,.25])]}),
    token('berserk','狂戰信物',[fx('flatAttack',2),fx('critDamage',5),fx('flatHp',6)],{event:'enemyDeath',refreshDuringCooldown:true,permanentAfterSeconds:20,tiers:[berserkTier(0,5,5),berserkTier(0,8,4),berserkTier(.05,12,3),berserkTier(.10,15,2)]}),
    token('prayer','祈禱信物',[fx('flatAttack',2),fx('flatHp',8),fx('flatDefense',1)],{event:'healCast',tiers:[{healingBonus:.10},{healingBonus:.15},{healingBonus:.20},{healingBonus:.20,convertProc:{chance:.05,pct:.10}}]})
  ]};
  // Tokens removed in v2 become the remaining token with the same role; quality, enhancement and lock are kept.
  const LEGACY_MAP={revival:'guardian',pursuit:'berserk',arcane:'berserk',echo:'berserk',hunt:'berserk',plunder:'berserk',endurance:'berserk'};
  function assert(ok,message){if(!ok)throw Error(message);}
  // v0.196: the fixed speed effect became attack speed percent points (+1/+2/+3 -> +1%/+2%/+3%). Older catalogs and the
  // snapshots copied into owned tokens are renamed once; the value is kept. Running it again changes nothing.
  function migrateEffectList(list){if(Array.isArray(list))for(const e of list)if(e&&(e.key==='speed'||e.key==='attackSpeedPct'))e.key='speedPct';return list;}
  const number=(n,lo=0,hi=1e6)=>typeof n==='number'&&Number.isFinite(n)&&n>=lo&&n<=hi;
  const integer=(n,lo=0,hi=1e6)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
  const ident=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(s);
  function validateEffects(list){
    assert(Array.isArray(list)&&list.length<=32,'信物複合屬性無效');
    for(const e of list){assert(e&&effectKeys.includes(e.key)&&(e.key==='basicElement'?elements.includes(e.value):number(e.value)),'信物屬性無效');if(['elementDamagePct','elementResistPct'].includes(e.key))assert(elements.includes(e.element),'信物屬性元素無效');if(e.key==='raceDamagePct')assert(races.includes(e.race),'信物種族無效');if(['skillEffectPct','skillCooldownReduction'].includes(e.key))assert(integer(e.skill,0,63),'信物技能索引無效');}
    return copy(list);
  }
  function validateTier(t,event){
    assert(t&&typeof t==='object'&&!Array.isArray(t),'信物品質效果無效');
    const known=['buffs','durationSeconds','cooldownSeconds','healingBonus','shieldProc','convertProc'];
    assert(Object.keys(t).every(k=>known.includes(k)),'信物品質效果含未知欄位');
    const buffs=t.buffs??[];
    assert(Array.isArray(buffs)&&buffs.length<=4&&buffs.every(b=>b&&buffKinds.includes(b.kind)&&(b.kind==='speedPct'?number(b.value,0,1000):number(b.value,0,1))),'信物增益無效');
    assert(new Set(buffs.map(b=>b.kind)).size===buffs.length,'信物增益重複');
    assert(number(t.cooldownSeconds??0,0,3600),'信物冷卻秒數無效');
    if(buffs.length)assert(number(t.durationSeconds,.000001,3600),'信物增益需要持續秒數');else assert(t.durationSeconds===undefined,'沒有增益時不使用持續秒數');
    if(event==='healCast'){assert(number(t.healingBonus,0,10)&&!buffs.length&&t.shieldProc===undefined,'治療信物只使用治療加成與轉化效果');}
    else{assert(buffs.length>0&&t.healingBonus===undefined&&t.convertProc===undefined,'此信物事件需要增益');}
    if(t.shieldProc!==undefined){const p=t.shieldProc;assert(event==='receivedHit'&&p&&number(p.chance,0,1)&&number(p.hpPct,0,1)&&number(p.durationSeconds,.000001,3600)&&number(p.cooldownSeconds,0,3600),'信物護盾效果無效');}
    if(t.convertProc!==undefined){const p=t.convertProc;assert(p&&number(p.chance,0,1)&&number(p.pct,0,10),'信物轉化效果無效');}
    return copy(t);
  }
  function validateAbility(a){
    assert(a&&events.includes(a.event)&&Array.isArray(a.tiers)&&a.tiers.length===4,'信物特殊能力無效');
    assert(Object.keys(a).every(k=>['event','tiers','refreshDuringCooldown','permanentAfterSeconds'].includes(k)),'信物特殊能力含未知欄位');
    assert(a.refreshDuringCooldown===undefined||typeof a.refreshDuringCooldown==='boolean','信物刷新設定無效');
    assert(a.permanentAfterSeconds===undefined||number(a.permanentAfterSeconds,.000001,3600),'信物永久生效秒數無效');
    if(a.refreshDuringCooldown||a.permanentAfterSeconds!==undefined)assert(a.event!=='healCast','治療信物不使用增益刷新設定');
    return {...copy(a),tiers:a.tiers.map(t=>validateTier(t,a.event))};
  }
  const validWeights=w=>Array.isArray(w)&&w.length===4&&w.every(x=>number(x))&&w.some(x=>x>0);
  function validateDrop(d,global=false){
    assert(d&&typeof d.enabled==='boolean'&&integer(d.minLevel,1,60)&&integer(d.maxLevel,d.minLevel,60)&&Array.isArray(d.maps)&&d.maps.every(x=>integer(x,0,999))&&Array.isArray(d.monsters)&&d.monsters.every(ident)&&Array.isArray(d.kinds)&&d.kinds.every(x=>kinds.includes(x)),'信物掉落條件無效');
    if(global){assert(d.chanceByDifficulty===undefined&&d.qualityWeights===undefined&&d.qualityWeightsByKind&&kinds.every(k=>validWeights(d.qualityWeightsByKind[k]))&&Object.keys(d.qualityWeightsByKind).every(k=>kinds.includes(k)),'信物品質權重無效');}else assert(number(d.weight),'信物掉落權重無效');
    return copy(d);
  }
  function validateDefinition(d){assert(d&&ident(d.id)&&typeof d.name==='string'&&d.name.trim()&&d.name.length<=80&&!/[<>]/.test(d.name)&&(d.description===undefined||typeof d.description==='string'&&d.description.length<=2000)&&integer(d.quality,0,3)&&(d.qualityFixed===undefined||typeof d.qualityFixed==='boolean'),'信物定義無效');assert(d.job===undefined||['all','0','1','2','3'].includes(d.job),'信物職業無效');return {...copy(d),description:d.description??'',job:d.job??'all',effects:validateEffects(d.effects),ability:validateAbility(d.ability),drop:validateDrop(d.drop)};}
  // v1 catalogs (ten tokens, quality multipliers on base stats) are replaced by the v2 defaults.
  function normalize(raw){
    if(raw===undefined||raw?.schemaVersion===1)return copy(defaults);
    assert(raw&&raw.schemaVersion===VERSION&&Array.isArray(raw.catalog)&&raw.catalog.length<=512&&raw.qualityMultipliers===undefined,'信物設定無效');
    // The token drop chance follows the monster's equipment drop rules; the unused global chanceByDifficulty is dropped.
    const drop=copy(raw.drop);if(drop&&typeof drop==='object')delete drop.chanceByDifficulty;
    const out={...copy(raw),catalog:raw.catalog.map(d=>{const c=copy(d);migrateEffectList(c?.effects);return validateDefinition(c);}),drop:validateDrop(drop,true)};
    assert(new Set(out.catalog.map(x=>x.id)).size===out.catalog.length,'信物定義 ID 重複');return out;
  }
  const isToken=g=>g?.type===TYPE;
  const canEquip=(g,h)=>isToken(g)&&h?.companionId!==undefined&&(g.snapshot.job===undefined||g.snapshot.job==='all'||g.snapshot.job===String(h.job));
  // Each check names its field so a rejected save says what is wrong.
  function validateItem(g,maxPlus=10){
    assert(isToken(g),'存檔信物無效：type');
    const checks=[['id',ident(g.id)],['tokenId',ident(g.tokenId)],['slot',g.slot===4],['job',integer(g.job,0,0)],['tier',integer(g.tier,1,12)],['rar',integer(g.rar,0,3)],['plus',integer(g.plus,0,maxPlus)],
      ['name',typeof g.name==='string'&&g.name.length<=80&&!/[<>]/.test(g.name)],['affix',Array.isArray(g.affix)&&g.affix.length===0],['locked',g.locked===undefined||typeof g.locked==='boolean'],
      ['extractedSkillId',g.extractedSkillId===undefined||ident(g.extractedSkillId)],['extractedPrefix',g.extractedPrefix===undefined||typeof g.extractedPrefix==='string'&&g.extractedPrefix.length<=8&&!/[<>]/.test(g.extractedPrefix)],
      ['extractedSkillId/extractedPrefix',(g.extractedSkillId===undefined)===(g.extractedPrefix===undefined)],['qualityMultipliers',g.qualityMultipliers===undefined]];
    const bad=checks.filter(c=>!c[1]).map(c=>c[0]);
    assert(!bad.length,`存檔信物無效（${String(g.id).slice(0,40)}）：${bad.join('、')}=${bad.map(k=>JSON.stringify(k.includes('/')?[g.extractedSkillId,g.extractedPrefix]:g[k])?.slice(0,60)).join('、')}`);
    validateDefinition(g.snapshot);assert(g.snapshot.id===g.tokenId,'信物快照 ID 不符');return g;
  }
  // Base stats: enhancement only (+5% per level by default); quality no longer scales them.
  function effectsFor(g,enhance=.05){const factor=1+g.plus*enhance;return g.snapshot.effects.map(e=>({...e,value:['basicElement','allCooldownReduction','skillCooldownReduction'].includes(e.key)?e.value:Number((e.value*factor).toFixed(6)),source:'token'}));}
  // The special ability of the token's own quality.
  const tierOf=g=>g?.snapshot?.ability?.tiers?.[g.rar]??null;
  function qualityWeights(drop,kind){return drop.qualityWeightsByKind[kinds.includes(kind)?kind:'normal'];}
  function eligible(d,e){return d.enabled&&e.lv>=d.minLevel&&e.lv<=d.maxLevel&&(!d.maps.length||d.maps.includes(e.region))&&(!d.monsters.length||d.monsters.includes(e.monsterId))&&d.kinds.includes(e.kind);}
  function weighted(list,weights,rng=Math.random){const sum=weights.reduce((a,b)=>a+b,0);if(sum<=0)return null;let v=rng()*sum;for(let i=0;i<list.length;i++){v-=weights[i];if(v<0)return list[i];}return list.at(-1);}
  // A saved v1 token: removed tokens become their v2 replacement, the snapshot is the v2 default definition
  // (the live catalog replaces it on load) and the quality multiplier snapshot is dropped. Returns true when changed.
  function migrateItem(g,catalog=defaults.catalog){
    if(!isToken(g)||!g.snapshot||Array.isArray(g.snapshot.ability?.tiers)&&g.qualityMultipliers===undefined)return false;
    const id=LEGACY_MAP[g.tokenId]??g.tokenId,d=catalog.find(x=>x.id===id)??defaults.catalog.find(x=>x.id===id);
    if(d){g.tokenId=d.id;g.name=d.name;g.snapshot=copy(d);}
    delete g.qualityMultipliers;return true;
  }
  function migrateTokensIn(node,depth=0){
    if(!node||typeof node!=='object'||depth>12)return;
    if(isToken(node)){migrateItem(node);return;}
    for(const v of Array.isArray(node)?node:Object.values(node))migrateTokensIn(v,depth+1);
  }
  function prepareSave(raw,capacity){
    if(raw?.version!==3)return raw;
    const data=copy(raw);if(!Array.isArray(data.members))return data;
    for(const h of data.members)for(const g of [...(Array.isArray(h?.bag)?h.bag:[]),...(Array.isArray(h?.equipped)?h.equipped:[])])if(isToken(g))migrateEffectList(g.snapshot?.effects);
    migrateTokensIn(data);
    for(const h of data.members.slice(1))if(Array.isArray(h.equipped))h.equipped=h.equipped.map(()=>null);
    // Preserve excess legacy gear in the shared bag; exploration pauses until space is available.
    data.companionEquipmentVersion=VERSION;return data;
  }
  return {TYPE,VERSION,stats,effectKeys,migrateEffectList,events,buffKinds,LEGACY_MAP,defaults,copy,isToken,canEquip,normalize,validateEffects,validateAbility,validateItem,effectsFor,tierOf,qualityWeights,eligible,weighted,migrateItem,prepareSave};
});
