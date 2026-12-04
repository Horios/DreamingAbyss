(()=>{
const clone=v=>JSON.parse(JSON.stringify(v));
const WEAPON_TYPE_LABELS={sword:'劍',axe:'斧',hammer:'槌',bow:'弓',crossbow:'弩',staff:'法杖',grimoire:'法書',prayerBook:'祈禱書',holyStaff:'聖杖'};
const WEAPON_TYPES=new Set(Object.keys(WEAPON_TYPE_LABELS));
const SKILL_ICON_TYPES=new Set(['auto',...globalThis.__EMBERWILD_SKILL_ICONS.keys]);
let customSkillIcons=[];
const normalizeSkillIconType=(value,definitions=customSkillIcons)=>SKILL_ICON_TYPES.has(value)||globalThis.__EMBERWILD_SKILL_ICONS.isLucideReference(value)||typeof value==='string'&&value.startsWith('custom:')&&definitions.some(x=>x.id===value.slice(7))?value:'auto';
function validateSkillIconDefinitions(input){
  if(input===undefined)return [];
  if(!Array.isArray(input)||input.length>100)throw Error('自訂技能圖示數量無效');
  const ids=new Set(),tones=new Set(Object.keys(globalThis.__EMBERWILD_SKILL_ICONS.colors)),kinds=new Set(globalThis.__EMBERWILD_SKILL_ICONS.shapeKinds);
  for(const icon of input){
    if(!icon||typeof icon!=='object'||typeof icon.id!=='string'||!/^[-_a-z0-9]{1,40}$/.test(icon.id)||ids.has(icon.id)||typeof icon.name!=='string'||!icon.name.trim()||icon.name.length>40||!Array.isArray(icon.layers)||!icon.layers.length||icon.layers.length>8)throw Error('自訂技能圖示資料無效');
    ids.add(icon.id);
    if(icon.appearance!==undefined&&!globalThis.__EMBERWILD_SKILL_ICONS.validAppearance(icon.appearance))throw Error('自訂技能圖示外觀無效：'+icon.id);
    for(const layer of icon.layers){
      const kind=layer?.kind||'icon',range=(key,min,max,required=true)=>layer[key]===undefined&&!required||Number.isFinite(layer[key])&&layer[key]>=min&&layer[key]<=max;
      let ok=!!layer&&kinds.has(kind)&&range('x',-24,24)&&range('y',-24,24)&&range('rotation',-180,180,false)&&globalThis.__EMBERWILD_SKILL_ICONS.validEditing(layer);
      if(ok&&kind==='icon')ok=globalThis.__EMBERWILD_SKILL_ICONS.validReference(layer.icon)&&range('scale',.25,2.5);
      else if(ok){
        ok=range('strokeWidth',.4,10);
        if(kind==='line')ok=ok&&range('length',2,64);
        if(kind==='rect')ok=ok&&range('w',1,64)&&range('h',1,64)&&range('radius',0,24);
        if(kind==='ellipse')ok=ok&&range('rx',.5,32)&&range('ry',.5,32);
        if(kind==='arc')ok=ok&&range('r',.5,32)&&range('start',-360,360)&&range('end',-360,360);
        if(kind==='curve')ok=ok&&['x1','y1','cx','cy','x2','y2'].every(key=>range(key,-48,48));
        if(kind==='polygon')ok=ok&&range('scale',.2,4)&&typeof layer.points==='string'&&/^\s*-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?(?:\s+-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?){2,}\s*$/.test(layer.points);
        if(['rect','ellipse','polygon'].includes(kind))ok=ok&&typeof layer.filled==='boolean';
      }
      for(const key of ['tone','strokeTone','fillTone'])if(layer?.[key]!==undefined&&layer[key]!==''&&!tones.has(layer[key]))ok=false;
      if(!ok)throw Error('自訂技能圖示圖層無效：'+icon.id);
    }
  }
  return clone(input);
}
const DEFAULT_WEAPON_BY_JOB=['sword','staff','bow','holyStaff'];
const LEGACY_WEAPON_BY_NAME={
  '闊刃劍':'sword','穿甲槍':'sword','汲血斧':'axe',
  '狙擊長弓':'bow','穿雲弩':'crossbow','風羽短弓':'bow',
  '炎晶杖':'staff','霜紋杖':'staff','疾風法器':'grimoire',
  '晨光權杖':'holyStaff','淨化槌':'holyStaff','祈禱法杖':'holyStaff',
  // v0.215 weapon templates
  '長劍':'sword','巨斧':'axe','木杖':'staff','水晶球':'grimoire','長弓':'bow','手弩':'crossbow','權杖':'holyStaff'
};
// Default skill gates (character level, Lv.1 = no requirement) and the weapon types each class skill needs.
const CORE_PLAN=[
  [{level:1,weaponTypes:['sword']},{level:3,weaponTypes:['sword']},{level:5,weaponTypes:['sword']},{level:7,weaponTypes:['axe']},{level:15,weaponTypes:['sword']},{level:20,weaponTypes:['axe']}],
  [{level:1,weaponTypes:['staff','grimoire']},{level:3,weaponTypes:['staff','grimoire']},{level:5,weaponTypes:['staff','grimoire']},{level:7,weaponTypes:['staff','grimoire']},{level:15,weaponTypes:['staff','grimoire']},{level:20,weaponTypes:['staff','grimoire']}],
  [{level:1,weaponTypes:['bow']},{level:3,weaponTypes:['bow']},{level:5,weaponTypes:['bow']},{level:7,weaponTypes:['crossbow']},{level:15,weaponTypes:['bow']},{level:20,weaponTypes:['crossbow']}],
  [{level:1,weaponTypes:['prayerBook','holyStaff']},{level:3,weaponTypes:['prayerBook','holyStaff']},{level:5,weaponTypes:['prayerBook','holyStaff']},{level:7,weaponTypes:['prayerBook','holyStaff']},{level:15,weaponTypes:['prayerBook','holyStaff']},{level:20,weaponTypes:['prayerBook','holyStaff']}]
];
const SUPPORT_PLAN=[[{level:1},{level:4},{level:15}],[{level:1},{level:4},{level:15}],[{level:1},{level:4},{level:15}],[{level:1},{level:4},{level:15}]];
// Character level (balanceSettings.progression.characterLevel): XP from kills, a quadratic cost per level and a level cap.
// maxLevel counts from Lv.1. classBonus: stats each level above Lv.1 adds to a character of that class.
const LEVEL_DEFAULTS={xpBase:8,xpLinear:5,xpQuadratic:1,monsterKillXp:1,eliteKillXp:3,bossKillXp:10,maxLevel:10};
const CLASS_LEVEL_BONUS_DEFAULTS=[{hp:2,atk:.2,def:.6,crit:0},{hp:1,atk:.7,def:.1,crit:0},{hp:1.5,atk:.5,def:.3,crit:0},{hp:3.5,atk:.2,def:.2,crit:0}];
const LEVEL_KEYS=['xpBase','xpLinear','xpQuadratic','monsterKillXp','eliteKillXp','bossKillXp','maxLevel','classBonus'];

function ensureLevelSettings(settings){
  if(!settings||typeof settings!=='object')return settings;
  settings.progression??={};settings.progression.starting??={};delete settings.progression.levelRewards;
  delete settings.progression.starting.skillPoints;
  if(settings.quests?.tutorial)settings.quests.tutorial.skillLevelRequirement=1;
  // v0.258: the settings of v0.161–v0.257 lived in skills.mastery with a 0-based level cap.
  const legacy=settings.skills?.mastery;
  if(legacy&&typeof legacy==='object'){
    const next=settings.progression.characterLevel??={};
    for(const k of LEVEL_KEYS)if(next[k]===undefined&&legacy[k]!==undefined)next[k]=k==='maxLevel'?Math.floor(Number(legacy[k])||0)+1:legacy[k];
    delete settings.skills.mastery;
  }
  const c=settings.progression.characterLevel??={};
  for(const k of Object.keys(c))if(!LEVEL_KEYS.includes(k))delete c[k];
  for(const [k,v] of Object.entries(LEVEL_DEFAULTS))if(!Number.isFinite(Number(c[k])))c[k]=v;
  c.xpBase=Math.max(1,Number(c.xpBase));c.xpLinear=Math.max(0,Number(c.xpLinear));c.xpQuadratic=Math.max(0,Number(c.xpQuadratic));
  for(const k of ['monsterKillXp','eliteKillXp','bossKillXp'])c[k]=Math.max(0,Math.floor(Number(c[k])));
  c.maxLevel=Math.max(1,Math.floor(Number(c.maxLevel)));
  const bonus=Array.isArray(c.classBonus)?c.classBonus:[];
  c.classBonus=CLASS_LEVEL_BONUS_DEFAULTS.map((d,j)=>Object.fromEntries(Object.keys(d).map(k=>{const n=Number(bonus[j]?.[k]);return [k,Number.isFinite(n)&&n>=0&&n<=1000?n:d[k]];})));
  delete settings.progression.advance;
  return settings;
}
ensureLevelSettings(GAMEPLAY_SETTINGS_DEFAULTS);
ensureLevelSettings(GAMEPLAY_SETTINGS);

function levelSettings(){
  // Simulation batches cannot edit design data; normalize once per batch.
  const cache=globalThis.__EMBERWILD_OFFLINE_RULE_CACHE;
  if(cache?.levelOwner===GAMEPLAY_SETTINGS)return cache.level;
  ensureLevelSettings(GAMEPLAY_SETTINGS);
  if(cache){cache.levelOwner=GAMEPLAY_SETTINGS;cache.level=GAMEPLAY_SETTINGS.progression.characterLevel;}
  return GAMEPLAY_SETTINGS.progression.characterLevel;
}
// XP needed to go from `level` to the next one (level counts from 1).
function levelStepCost(level){
  const s=levelSettings(),l=Math.max(0,Math.floor(Number(level)||1)-1);
  return Math.max(1,Math.round(s.xpBase+l*s.xpLinear+l*l*s.xpQuadratic));
}
function levelFromXp(xp){
  const s=levelSettings(),value=Math.max(0,Math.floor(Number(xp)||0)),cache=globalThis.__EMBERWILD_OFFLINE_RULE_CACHE;
  const levels=cache?(cache.levelByXp??=new Map()):null;if(levels?.has(value))return levels.get(value);
  let level=1,spent=0;
  while(level<s.maxLevel){const cost=levelStepCost(level);if(value<spent+cost)break;spent+=cost;level++;}
  levels?.set(value,level);return level;
}
function levelProgress(xp){
  const value=Math.max(0,Math.floor(Number(xp)||0)),level=levelFromXp(value),max=levelSettings().maxLevel;
  let spent=0;for(let l=1;l<level;l++)spent+=levelStepCost(l);
  return {level,xp:value,current:Math.max(0,value-spent),next:level>=max?0:levelStepCost(level),max,capped:level>=max};
}
// Total XP that reaches the level cap; XP beyond it is not kept.
function maxCharacterXp(){const s=levelSettings();let total=0;for(let l=1;l<s.maxLevel;l++)total+=levelStepCost(l);return total;}
// Protagonist: the permanent class record of the current class (team builds). Companions: their own record.
function characterXp(h){
  if(!h)return 0;
  if(isCompanionHero(h))return Math.max(0,Math.floor(Number(h.companionLevel?.xp)||0));
  // Any protagonist projection (including temporary copies for other team plans) reads the permanent class record;
  // while a save is being restored that record is the incoming save's, not the party on screen.
  const restoring=globalThis.__EMBERWILD_SKILLS?.restoringBuild?.(),c=(restoring||globalThis.__EMBERWILD_TEAMS?.build?.())?.permanent?.classes?.[h.job];
  if(c&&(restoring||h===party?.members?.[0]||h.playerId!==undefined&&h.playerId===party?.members?.[0]?.playerId))return Math.max(0,Math.floor(Number(c.xp)||0));
  return 0;
}
function characterLevel(h){return levelFromXp(characterXp(h));}
globalThis.characterLevel=characterLevel;globalThis.characterXp=characterXp;

function runtimeCoreMeta(job,i){const sk=CLASSES[job]?.skills?.[i];if(!sk)return {};sk[6]??={};return sk[6];}
const DROPPED_SKILL_FIELDS=['mastery','requiredMastery','requiredMasteryLevel'];
function dropRemovedFields(row){if(row&&typeof row==='object')for(const k of DROPPED_SKILL_FIELDS)delete row[k];return row;}
function applyDefaultSkillPlan(){
  for(let job=0;job<CLASSES.length;job++){
    for(let i=0;i<CLASSES[job].skills.length;i++){
      const sk=CLASSES[job].skills[i],plan=CORE_PLAN[job]?.[i]||{},meta=runtimeCoreMeta(job,i);
      if(job===3&&[2,3].includes(i)&&SKILL_ELEMENTS[job]?.[i]==='light')SKILL_ELEMENTS[job][i]='shadow';
      if(Number.isInteger(plan.level))sk[2]=plan.level;
      dropRemovedFields(meta);
      meta.weaponTypes=Array.isArray(plan.weaponTypes)?[...plan.weaponTypes]:(Array.isArray(meta.weaponTypes)?meta.weaponTypes.filter(x=>WEAPON_TYPES.has(x)):[]);
      delete meta.prerequisites;delete meta.prerequisiteSkill;delete meta.prerequisiteLevel;
      meta.powerPerLevel=0;
      if(sk[1]==='proc'){ensureProcSkillMeta(job,i);meta.procChancePerLevel=0;}
    }
    for(let i=0;i<(SUPPORT[job]?.length||0);i++){
      const sk=SUPPORT[job][i],plan=SUPPORT_PLAN[job]?.[i]||{};
      if(Number.isInteger(plan.level))sk.level=plan.level;
      dropRemovedFields(sk);
      sk.weaponTypes=Array.isArray(sk.weaponTypes)?sk.weaponTypes.filter(x=>WEAPON_TYPES.has(x)):[];
      delete sk.prerequisites;delete sk.prerequisiteSkill;delete sk.prerequisiteLevel;
      sk.effectPerLevel=0;
    }
  }
}
applyDefaultSkillPlan();
function applyDefaultAchievementSkillConditions(){
  const empty=()=>({characterLevel:0,quests:[],materials:[],bossKills:[],eliteKills:[],bossEquipment:[]});
  for(let job=0;job<CLASSES.length;job++){
    const second=runtimeCoreMeta(job,4);second.unlockConditions=empty();second.unlockConditions.bossKills=[{mapIndex:2,count:1}];
    if(SUPPORT[job]?.[2]){SUPPORT[job][2].unlockConditions=empty();SUPPORT[job][2].unlockConditions.eliteKills=[{mapIndex:2,count:10}];}
    const late=runtimeCoreMeta(job,5);late.unlockConditions=empty();late.unlockConditions.bossEquipment=[{mapIndex:3,quantity:1}];
  }
}
applyDefaultAchievementSkillConditions();

function migrateWeaponCatalog(forms=ITEM_FORMS){
  if(!Array.isArray(forms))return forms;
  forms.forEach((slots,job)=>{
    const weapons=slots?.[0];if(!Array.isArray(weapons))return;
    for(const form of weapons){
      if(!form||typeof form!=='object')continue;
      if(!WEAPON_TYPES.has(form.weaponType)){
        const mapped=LEGACY_WEAPON_BY_NAME[form.name];
        if(mapped)form.weaponType=mapped;
        else if(job<CLASSES.length)form.weaponType=DEFAULT_WEAPON_BY_JOB[job];
      }
    }
  });
  return forms;
}
migrateWeaponCatalog();

function ensureGearWeaponType(g){
  if(!g||Number(g.slot)!==0)return g;
  const form=typeof itemForm==='function'?itemForm(g):null;
  // The equipment form is authoritative. Starter gear is created through gear() first
  // and then its form is replaced, so an already-valid weaponType can otherwise be
  // left pointing at the randomly-created form (for example 闊刃劍 carrying "axe").
  if(WEAPON_TYPES.has(form?.weaponType)){
    g.weaponType=form.weaponType;
    return g;
  }
  if(WEAPON_TYPES.has(g.weaponType))return g;
  const mapped=LEGACY_WEAPON_BY_NAME[g.name];
  if(mapped)g.weaponType=mapped;
  else if(Number.isInteger(Number(g.job))&&DEFAULT_WEAPON_BY_JOB[Number(g.job)])g.weaponType=DEFAULT_WEAPON_BY_JOB[Number(g.job)];
  return g;
}
function migrateGearList(list){
  if(!Array.isArray(list))return;
  // Replay blocks inventory edits: only the appended tail can need migration.
  const cache=globalThis.__EMBERWILD_OFFLINE_RULE_CACHE;
  const lengths=cache?(cache.migratedGear??=new WeakMap()):null;
  const start=lengths&&lengths.get(list)<=list.length?lengths.get(list):0;
  for(let i=start;i<list.length;i++)ensureGearWeaponType(list[i]);
  lengths?.set(list,list.length);
}
function migrateAllKnownWeapons(){
  for(const h of party?.members||[]){migrateGearList(h.bag);if(h.equipped)for(const id of h.equipped){if(!id)continue;ensureGearWeaponType(h.bag?.find(g=>g.id===id));}}
  migrateGearList(party?.sharedGear?.items);migrateGearList(state?.bag);
}
const levelGearBase=gear;
gear=function(...args){return ensureGearWeaponType(levelGearBase(...args));};

function isCompanionHero(h){return !!h&&(h.companionId!==undefined||!!party?.members?.slice(1).includes(h));}
function ensureHero(h){
  if(!h||!Number.isInteger(Number(h.job)))return h;
  if(Array.isArray(h.skills))h.skills=h.skills.map(v=>Number(v)>0?1:0);
  if(Array.isArray(h.supportLevels))h.supportLevels=h.supportLevels.map(v=>Number(v)>0?1:0);
  delete h.mastery;
  migrateGearList(h.bag);
  return h;
}
const levelInitHeroBase=initHero;
initHero=function(h){return ensureHero(levelInitHeroBase(h));};
const levelInitialBase=initial;
initial=function(job){const h=levelInitialBase(job);delete h.sp;return ensureHero(h);};

function currentWeapon(h){
  if(!h)return null;
  const list=typeof equipment==='function'?equipment(h):[];
  return list.find(g=>Number(g?.slot)===0)||null;
}
function currentWeaponType(h){if(h?.companionId!==undefined)return globalThis.__EMBERWILD_COMPANION_TEST_API?.companionPlan(h)?.weapon||EmberwildCompanions.defaultPlans.find(p=>p.id===h.companionId)?.weapon||null;return ensureGearWeaponType(currentWeapon(h))?.weaponType||null;}
function skillWeaponAllowed(h,meta){
  const types=Array.isArray(meta?.weaponTypes)?meta.weaponTypes.filter(x=>WEAPON_TYPES.has(x)):[];
  return !types.length||types.includes(currentWeaponType(h));
}
function coreMissingRequirements(h,i,forUse=false){
  const sk=CLASSES[h.job]?.skills?.[i];if(!sk)return ['技能不存在'];
  const meta=runtimeCoreMeta(h.job,i),reasons=[];
  // v0.172: a skill extracted onto the companion's worn token is usable by that companion (no protagonist/partner restriction).
  const tokenSkill=isCompanionHero(h)&&globalThis.__EMBERWILD_TOKEN_SKILL?.(h),viaToken=!!tokenSkill&&globalThis.__EMBERWILD_SKILLS?.byPosition?.(h.job,'core',i)?.id===tokenSkill;
  if(!viaToken&&typeof skillAllowedForPartner==='function'&&!skillAllowedForPartner(h,meta))reasons.push(meta?.partnerId==null?'主角專屬':'指定夥伴專屬');
  if(forUse&&globalThis.companionSkillDisabled?.(h,'core',i))reasons.push('技能已禁用');
  if((isCompanionHero(h)||!forUse)&&!levelRequirementMet(h,sk[2]))reasons.push(`人物等級 Lv.${Number(sk[2])}`);
  if(!skillWeaponAllowed(h,meta))reasons.push(`武器 ${meta.weaponTypes.map(x=>WEAPON_TYPE_LABELS[x]||x).join('／')}`);
  return reasons;
}
function supportMissingRequirements(h,i,forUse=false){
  const sk=SUPPORT[h.job]?.[i];if(!sk)return ['技能不存在'];const reasons=[];if(typeof skillAllowedForPartner==='function'&&!skillAllowedForPartner(h,sk))reasons.push(sk.partnerId==null?'主角專屬':'指定夥伴專屬');
  if(forUse&&globalThis.companionSkillDisabled?.(h,'support',i))reasons.push('技能已禁用');
  if((isCompanionHero(h)||!forUse)&&!levelRequirementMet(h,sk.level))reasons.push(`人物等級 Lv.${Number(sk.level)}`);
  if(!skillWeaponAllowed(h,sk))reasons.push(`武器 ${(sk.weaponTypes||[]).map(x=>WEAPON_TYPE_LABELS[x]||x).join('／')}`);
  return reasons;
}
learn=function(i){
  ensureHero(state);if(!Number.isInteger(i)||!CLASSES[state.job]?.skills?.[i])return;
  if(state.skills[i])return toast('此技能已學會');
  const missing=coreMissingRequirements(state,i,false);if(missing.length)return toast('尚未達成：'+missing.join('、'));
  state.skills[i]=1;save();render();toast('已學會 '+CLASSES[state.job].skills[i][0]);
};
learnSupport=function(i){
  ensureHero(state);if(!Number.isInteger(i)||!SUPPORT[state.job]?.[i])return;
  if(state.supportLevels[i])return toast('此技能已學會');
  const missing=supportMissingRequirements(state,i,false);if(missing.length)return toast('尚未達成：'+missing.join('、'));
  state.supportLevels[i]=1;save();render();toast('已學會 '+SUPPORT[state.job][i].name);
};

const levelSkillPowerBase=skillPower;
skillPower=function(i,h=state){
  if(!h||!Array.isArray(h.skills))return levelSkillPowerBase(i,h);
  const old=h.skills[i];h.skills[i]=1;
  try{return levelSkillPowerBase(i,h);}finally{h.skills[i]=old;}
};
const levelProcChanceBase=procChance;
procChance=function(i,h=state){
  if(!h||!Array.isArray(h.skills))return levelProcChanceBase(i,h);
  const old=h.skills[i];h.skills[i]=1;
  try{return levelProcChanceBase(i,h);}finally{h.skills[i]=old;}
};
supportAmount=function(job,index){const sk=SUPPORT[job]?.[index];return sk?Number(sk.value)||0:0;};

// The timed experience boost (boostType exp) scales character XP; fractions carry over per character while the page is open.
const xpBoostCarry=new WeakMap();
function boostedXp(h,amount){const bonus=globalThis.EmberwildTimedBoosts&&party?EmberwildTimedBoosts.bonus(party,'exp'):0;if(!bonus)return amount;const total=amount*(1+bonus/100)+(xpBoostCarry.get(h)||0),whole=Math.floor(total+1e-9);xpBoostCarry.set(h,total-whole);return whole;}
/* Experience gained in the current encounter, per member, for the battle log (filter 「獲得經驗」).
   One line per member is written when the encounter ends (EmberwildBattleSummary.finish → __EMBERWILD_LEVEL_BATTLE_NOTE). */
let battleXpLog=new Map();
function logXpGain(h,amount){
  if(!h||!(amount>0))return;const k=memberKey(h);let row=battleXpLog.get(k);
  if(!row){row={hero:h,xp:0};battleXpLog.set(k,row);}
  row.xp+=amount;
}
globalThis.__EMBERWILD_LEVEL_BATTLE_NOTE=function(){
  const rows=[...battleXpLog.values()];battleXpLog=new Map();
  for(const r of rows)if(r.xp>0)note(`${characterName(r.hero)}・獲得經驗 +${r.xp}`,'exp');
  return rows.length;
};
function gainCharacterXp(h,amount){
  const raw=Math.max(0,Math.floor(Number(amount)||0));
  if(!h||!raw)return 0;
  if(isCompanionHero(h)){delete h.mastery;const got=globalThis.__EMBERWILD_COMPANION_XP_GAIN?.(h,boostedXp(h,raw))||0;logXpGain(h,got);return got;}
  ensureHero(h);const requested=boostedXp(h,raw);if(!requested)return 0;
  const before=characterLevel(h),gain=Math.min(requested,Math.max(0,maxCharacterXp()-characterXp(h)));
  globalThis.__EMBERWILD_TEAM_GAIN?.(h,gain);
  if(gain>0)logXpGain(h,gain);
  const after=characterLevel(h);
  if(gain>0)for(const fn of globalThis.__EMBERWILD_LEVEL_LISTENERS||[])fn(h,gain,before,after);
  if(after>before){note(`${characterName(h)}・人物等級提升至 Lv.${after}`);globalThis.__EMBERWILD_SKILL_REFRESH?.();}
  return gain;
}
if(typeof rewardGroupKill==='function'){
  const levelRewardGroupKillBase=rewardGroupKill;
  rewardGroupKill=function(e){
    const eligible=!!e&&!e.rewarded;
    const out=levelRewardGroupKillBase(e);
    if(eligible&&e.rewarded&&party){
      const cfg=levelSettings();
      const raw=e.kind==='boss'||e.kind==='final'?cfg.bossKillXp:e.kind==='elite'?cfg.eliteKillXp:cfg.monsterKillXp;
      const killXp=Math.max(0,Math.floor(Number(raw)||0));
      if(killXp>0)for(const h of heroes())gainCharacterXp(h,killXp);
    }
    return out;
  };
}

const levelCastBase=castPartySkill;
castPartySkill=function(h,i,v){
  ensureHero(h);const sk=CLASSES[h.job]?.skills?.[i];
  if(!sk||!h.skills?.[i]||coreMissingRequirements(h,i,true).length)return false;
  return levelCastBase(h,i,v);
};
const levelSupportBase=castSupport;
castSupport=function(h,i){
  ensureHero(h);const sk=SUPPORT[h.job]?.[i];
  if(!sk||!h.supportLevels?.[i]||supportMissingRequirements(h,i,true).length)return false;
  const out=levelSupportBase(h,i);
  return out===undefined?true:out;
};

function prepSaveForLegacyValidator(input){
  const out=clone(input),rows=out?.version===3?out.members:[out];
  for(const h of rows||[]){
    if(!h||typeof h!=='object')continue;
    // v0.258: weapon and element masteries were removed; an old save's per-weapon XP is dropped.
    delete h.mastery;
    if(Array.isArray(h.skills))h.skills=h.skills.map(v=>Number(v)>0?1:0);
    if(Array.isArray(h.supportLevels))h.supportLevels=h.supportLevels.map(v=>Number(v)>0?1:0);
  }
  return out;
}
const levelValidatePartyBase=validateParty;
validateParty=function(input){
  const raw=clone(input),prepared=prepSaveForLegacyValidator(input),p=levelValidatePartyBase(prepared);
  const rawRows=raw?.version===3?raw.members:[raw];
  for(const [memberIndex,h] of (p.members||[]).entries()){
    const source=rawRows?.find(x=>memberKey(x)===memberKey(h));
    for(const g of source?.bag||[])if(Number(g?.slot)===0&&g.weaponType!==undefined&&!WEAPON_TYPES.has(g.weaponType))throw Error('裝備類型資料無效');
    delete h.mastery;
    if(memberIndex===0)ensureHero(h);
  }
  migrateWeaponCatalog();migrateGearList(p.sharedGear?.items);for(const h of p.members||[])migrateGearList(h.bag);
  return p;
};

function normalizeLevelDocument(input){
  const doc=clone(input||{});doc.balanceSettings??=clone(GAMEPLAY_SETTINGS);ensureLevelSettings(doc.balanceSettings);
  doc.skillIcons=validateSkillIconDefinitions(doc.skillIcons);
  doc.balanceSettings.meta??={};
  // Documents from before v0.150 still carry the old default skill levels; they convert once.
  const legacyLevels=!doc.balanceSettings.meta.characterLevelVersion&&Number(doc.balanceSettings.meta.masteryOverhaulVersion||0)<1;
  if(legacyLevels)migrateLegacyRequiredLevelsDocument(doc);
  if(legacyLevels&&doc.classes?.[3]?.skills?.[2]?.element==='light'&&doc.classes?.[3]?.skills?.[3]?.element==='light'){doc.classes[3].skills[2].element='shadow';doc.classes[3].skills[3].element='shadow';}
  // v0.161–v0.257 documents (masteryOverhaulVersion 1) stored 0-based gates; character levels count from 1.
  const zeroBased=!doc.balanceSettings.meta.characterLevelVersion&&Number(doc.balanceSettings.meta.masteryOverhaulVersion||0)>=1;
  const up=v=>Math.max(0,Math.floor(Number(v)||0))+1;
  const unlock=u=>{if(!u||typeof u!=='object'||u.classMasteryLevel===undefined)return;const m=Math.max(0,Math.floor(Number(u.classMasteryLevel)||0));if(u.characterLevel===undefined)u.characterLevel=m>0?m+1:0;delete u.classMasteryLevel;};
  if(zeroBased){
    for(const cls of doc.classes||[])for(const sk of cls?.skills||[])if(sk&&sk.requiredLevel!==undefined)sk.requiredLevel=up(sk.requiredLevel);
    for(const list of doc.supportSkills||[])for(const sk of list||[])if(sk&&sk.level!==undefined)sk.level=up(sk.level);
    for(const d of doc.passiveDefinitions||[])if(d&&d.requiredLevel!==undefined)d.requiredLevel=up(d.requiredLevel);
  }
  for(const cls of doc.classes||[])for(const sk of cls?.skills||[])unlock(sk?.unlockConditions);
  for(const list of doc.supportSkills||[])for(const sk of list||[])unlock(sk?.unlockConditions);
  for(const d of doc.passiveDefinitions||[])unlock(d?.unlockConditions);
  delete doc.balanceSettings.meta.masteryOverhaulVersion;doc.balanceSettings.meta.characterLevelVersion=1;
  delete doc.masteryTypes;
  for(let job=0;job<(doc.classes||[]).length;job++)for(let i=0;i<(doc.classes[job]?.skills||[]).length;i++){
    const sk=doc.classes[job].skills[i],fallback=CORE_PLAN[job]?.[i]||{},live=runtimeCoreMeta(job,i);
    dropRemovedFields(sk);
    sk.weaponTypes=Array.isArray(sk.weaponTypes)?sk.weaponTypes.filter(x=>WEAPON_TYPES.has(x)):clone(live.weaponTypes??fallback.weaponTypes??[]);
    sk.iconType=normalizeSkillIconType(sk.iconType??live.iconType,doc.skillIcons);
    delete sk.prerequisites;delete sk.prerequisiteSkill;delete sk.prerequisiteLevel;
    sk.powerPerLevel=0;
    if(sk.activation==='proc'){if(!Number.isFinite(sk.procBaseChance))sk.procBaseChance=legacyProcRates(doc.balanceSettings).base;sk.procChancePerLevel=0;}
  }
  for(let job=0;job<(doc.supportSkills||[]).length;job++)for(let i=0;i<(doc.supportSkills[job]||[]).length;i++){
    const sk=doc.supportSkills[job][i],live=SUPPORT[job]?.[i]||{};
    dropRemovedFields(sk);
    sk.weaponTypes=Array.isArray(sk.weaponTypes)?sk.weaponTypes.filter(x=>WEAPON_TYPES.has(x)):clone(live.weaponTypes||[]);
    sk.iconType=normalizeSkillIconType(sk.iconType??live.iconType,doc.skillIcons);
    delete sk.prerequisites;delete sk.prerequisiteSkill;delete sk.prerequisiteLevel;
    sk.effectPerLevel=0;
  }
  for(const d of doc.passiveDefinitions||[])dropRemovedFields(d);
  if(Array.isArray(doc.equipmentForms)){
    normalizeEquipmentFormsArray(doc.equipmentForms);
    doc.equipmentForms.forEach((slots,job)=>{
      for(const form of slots?.[0]||[]){
        if(!WEAPON_TYPES.has(form.weaponType)){
          const mapped=LEGACY_WEAPON_BY_NAME[form.name];
          if(mapped)form.weaponType=mapped;
          else if(job<CLASSES.length)form.weaponType=DEFAULT_WEAPON_BY_JOB[job];
        }
      }
    });
  }
  return doc;
}
function validateLevelFields(doc){
  const fail=msg=>{throw Error(msg);};
  for(let job=0;job<(doc.classes||[]).length;job++)for(let i=0;i<(doc.classes[job]?.skills||[]).length;i++){
    const sk=doc.classes[job].skills[i];
    if(!Array.isArray(sk.weaponTypes)||sk.weaponTypes.some(x=>!WEAPON_TYPES.has(x)))fail(`技能武器類型無效：${job}-${i}`);
    if(normalizeSkillIconType(sk.iconType,doc.skillIcons)!==sk.iconType)fail(`技能圖示類型無效：${job}-${i}`);
  }
  for(let job=0;job<(doc.supportSkills||[]).length;job++)for(let i=0;i<(doc.supportSkills[job]||[]).length;i++){
    const sk=doc.supportSkills[job][i];
    if(!Array.isArray(sk.weaponTypes)||sk.weaponTypes.some(x=>!WEAPON_TYPES.has(x)))fail(`輔助技能武器類型無效：${job}-${i}`);
    if(normalizeSkillIconType(sk.iconType,doc.skillIcons)!==sk.iconType)fail(`輔助技能圖示類型無效：${job}-${i}`);
  }
  for(let job=0;job<(doc.equipmentForms||[]).length;job++)for(const form of doc.equipmentForms[job]?.[0]||[])if(form.weaponType!=null&&!WEAPON_TYPES.has(form.weaponType))fail(`武器 weaponType 無效：${job}-${form.name}`);
}

const EMPTY_UNLOCK=()=>({characterLevel:0,quests:[],materials:[],bossKills:[],eliteKills:[],bossEquipment:[]});
const levelValidateBalanceBase=validateBalanceConfig;
validateBalanceConfig=function(input){
  const full=normalizeLevelDocument(input);validateLevelFields(full);const clean=clone(full);
  for(const cls of clean.classes||[])for(const sk of cls.skills||[]){delete sk.prerequisites;delete sk.prerequisiteSkill;delete sk.prerequisiteLevel;sk.powerPerLevel=0;if(sk.activation==='proc')sk.procChancePerLevel=0;}
  for(const list of clean.supportSkills||[])for(const sk of list||[]){delete sk.prerequisites;delete sk.prerequisiteSkill;delete sk.prerequisiteLevel;sk.effectPerLevel=0;}
  for(const slots of clean.equipmentForms||[])for(const form of slots?.[0]||[])delete form.weaponType;
  const out=levelValidateBalanceBase(clean);
  out.balanceSettings=clone(full.balanceSettings);out.skillIcons=clone(full.skillIcons);delete out.masteryTypes;
  for(let job=0;job<(out.classes||[]).length;job++)for(let i=0;i<(out.classes[job]?.skills||[]).length;i++){
    const src=full.classes[job].skills[i],dst=out.classes[job].skills[i];
    for(const key of ['weaponTypes','iconType'])dst[key]=clone(src[key]);dst.unlockConditions=clone(src.unlockConditions||EMPTY_UNLOCK());dropRemovedFields(dst);
    delete dst.prerequisites;delete dst.prerequisiteSkill;delete dst.prerequisiteLevel;dst.powerPerLevel=0;if(dst.activation==='proc')dst.procChancePerLevel=0;
  }
  for(let job=0;job<(out.supportSkills||[]).length;job++)for(let i=0;i<(out.supportSkills[job]||[]).length;i++){
    const src=full.supportSkills[job][i],dst=out.supportSkills[job][i];
    for(const key of ['weaponTypes','iconType'])dst[key]=clone(src[key]);dst.unlockConditions=clone(src.unlockConditions||EMPTY_UNLOCK());dropRemovedFields(dst);
    delete dst.prerequisites;delete dst.prerequisiteSkill;delete dst.prerequisiteLevel;dst.effectPerLevel=0;
  }
  for(let job=0;job<(out.equipmentForms||[]).length;job++)for(let i=0;i<(out.equipmentForms[job]?.[0]||[]).length;i++)out.equipmentForms[job][0][i].weaponType=full.equipmentForms[job][0][i].weaponType;
  return out;
};

function applyLevelMeta(doc){
  ensureLevelSettings(GAMEPLAY_SETTINGS);
  for(let job=0;job<CLASSES.length;job++)for(let i=0;i<CLASSES[job].skills.length;i++){
    const src=doc.classes?.[job]?.skills?.[i];if(!src)continue;const meta=runtimeCoreMeta(job,i);
    dropRemovedFields(meta);Object.assign(meta,{weaponTypes:clone(src.weaponTypes||[]),iconType:normalizeSkillIconType(src.iconType),powerPerLevel:0,unlockConditions:clone(src.unlockConditions||EMPTY_UNLOCK())});
    if(CLASSES[job].skills[i][1]==='proc')meta.procChancePerLevel=0;
  }
  for(let job=0;job<SUPPORT.length;job++)for(let i=0;i<SUPPORT[job].length;i++){
    const src=doc.supportSkills?.[job]?.[i];if(!src)continue;
    dropRemovedFields(SUPPORT[job][i]);Object.assign(SUPPORT[job][i],{weaponTypes:clone(src.weaponTypes||[]),iconType:normalizeSkillIconType(src.iconType),effectPerLevel:0,unlockConditions:clone(src.unlockConditions||EMPTY_UNLOCK())});
  }
  migrateWeaponCatalog();migrateAllKnownWeapons();
  for(const h of party?.members||[])ensureHero(h);if(state)ensureHero(state);
}
const levelApplyBalanceBase=applyBalanceConfig;
applyBalanceConfig=function(input,{persist=true}={}){
  const full=validateBalanceConfig(input),out=levelApplyBalanceBase(full,{persist:false});
  customSkillIcons=clone(full.skillIcons);
  ensureLevelSettings(GAMEPLAY_SETTINGS);applyLevelMeta(full);
  if(persist)localStorage.setItem(BALANCE_KEY,JSON.stringify(exportableBalance()));
  if(state)render();
  return out;
};

const levelExportBalanceBase=exportableBalance;
exportableBalance=function(){
  const out=normalizeLevelDocument({...levelExportBalanceBase(),skillIcons:customSkillIcons});ensureLevelSettings(out.balanceSettings);
  for(let job=0;job<(out.classes||[]).length;job++)for(let i=0;i<(out.classes[job]?.skills||[]).length;i++){
    const sk=out.classes[job].skills[i],meta=runtimeCoreMeta(job,i);
    dropRemovedFields(sk);sk.weaponTypes=clone(meta.weaponTypes||[]);sk.iconType=normalizeSkillIconType(meta.iconType);delete sk.prerequisites;delete sk.prerequisiteSkill;delete sk.prerequisiteLevel;
    delete sk.powerPerLevel;if(sk.activation==='proc')delete sk.procChancePerLevel;
  }
  for(let job=0;job<(out.supportSkills||[]).length;job++)for(let i=0;i<(out.supportSkills[job]||[]).length;i++){
    const sk=out.supportSkills[job][i],live=SUPPORT[job][i];
    dropRemovedFields(sk);sk.weaponTypes=clone(live.weaponTypes||[]);sk.iconType=normalizeSkillIconType(live.iconType);delete sk.prerequisites;delete sk.prerequisiteSkill;delete sk.prerequisiteLevel;delete sk.effectPerLevel;
  }
  migrateWeaponCatalog(out.equipmentForms);
  out.notes=(out.notes||[]).filter(x=>!/技能等級|每級|skill level|powerPerLevel|procChancePerLevel|effectPerLevel|前置|prerequisite|精通|mastery/i.test(String(x)));
  out.notes.push('技能只有未學／已學；沒有技能點成本，達成永久解鎖條件後可直接學習。','人物等級由 balanceSettings.progression.characterLevel 的經驗曲線計算，從 Lv.1 起算；技能的 requiredLevel、輔助技能的 level 與 unlockConditions.characterLevel 都是人物等級。','weaponTypes 描述技能需要的武器類型。');
  return out;
};

const levelResetBalanceBase=resetBalanceJSON;
resetBalanceJSON=function(){customSkillIcons=[];const out=levelResetBalanceBase();ensureLevelSettings(GAMEPLAY_SETTINGS);applyDefaultSkillPlan();migrateWeaponCatalog();migrateAllKnownWeapons();if(state)render();return out;};

try{
  const saved=balanceSourceText();
  if(saved)applyBalanceConfig(JSON.parse(saved),{persist:false});
}catch(e){console.warn('人物等級設定載入失敗，沿用內建設定',e);}
migrateWeaponCatalog();migrateAllKnownWeapons();
for(const h of party?.members||[])ensureHero(h);if(state)ensureHero(state);
if(state){save();render();}

globalThis.__EMBERWILD_CHARACTER_LEVEL={
  weaponTypes:clone(WEAPON_TYPE_LABELS),iconDefinitions:()=>clone(customSkillIcons),
  levelSettings,levelStepCost,levelFromXp,levelProgress,maxCharacterXp,characterXp,characterLevel,currentWeaponType,
  coreMeta:runtimeCoreMeta,coreMissingRequirements,supportMissingRequirements,gainCharacterXp,ensureHero,normalizeDocument:normalizeLevelDocument
};
})();
