
/* Equipment identity v3 (v0.266).
   Normal gear: a fixed white base per slot plus the template's fixed effects. There is no equipment tier and no
   strength grade (T1～T10); the former 強度重鑄石 is removed. Enhancement adds fixed values (enhancement-rules.js).
   Boss gear: one exclusive profile supplies three fixed effects alongside rerollable affixes.
*/
(()=>{
  const clone=v=>JSON.parse(JSON.stringify(v));
  // v0.266: the strength-grade reroll item (強度重鑄石) is gone; old saves and documents drop it.
  const LEGACY_REROLL_TYPE='gearTierReroll',LEGACY_REROLL_ID='power_tier_reroll';
  const legacyReroll=x=>x?.id===LEGACY_REROLL_ID||x?.type===LEGACY_REROLL_TYPE||x?.key===LEGACY_REROLL_ID;
  const VALID_ELEMENTS=new Set(['physical','fire','ice','wind','light','shadow']);
  const REGULAR_EFFECT_KEYS=new Set(['basicElement','basicAttackSpeedStack','speedPct','flatHp','gearHpPct','hpPct','flatDefense','gearDefPct','defensePct','attackPct','crit','restHp','restMp','critDamage','pierce','defenseIgnore','lifesteal','evasion','elementBonus','allCooldownReduction','dropRateBonus']);
  const BOSS_EFFECT_KEYS=new Set([...REGULAR_EFFECT_KEYS,'gearAtkPct','gearHpPct','gearDefPct','bossDamagePct']);
  const EFFECT_LABELS={
    flatAttack:'此裝備攻擊力',flatHp:'此裝備最大生命',flatDefense:'此裝備防禦',basicElement:'此武器攻擊屬性',basicAttackSpeedStack:'普攻後疾行',gearAtkPct:'此裝備基底攻擊力',gearHpPct:'此裝備基底生命',gearDefPct:'此裝備基底防禦',hpPct:'角色最大生命',defensePct:'角色總防禦',
    attackPct:'角色總攻擊力',restHp:'戰鬥外回血',restMp:'戰鬥外回魔',crit:'暴擊率',critDamage:'暴擊傷害',pierce:'防禦穿透',defenseIgnore:'防禦無視',lifesteal:'生命竊取',evasion:'閃避率',elementBonus:'全屬性增傷',bossDamagePct:'對 BOSS 傷害',speedPct:'速度',
    allCooldownReduction:'全主動技能冷卻',dropRateBonus:'掉寶率',elementDamagePct:'屬性傷害',elementResistPct:'屬性抗性',raceDamagePct:'種族增傷',skillEffectPct:'核心技能效果',skillCooldownReduction:'核心技能冷卻／觸發',skillDamagePct:'技能傷害',cooldownPct:'技能冷卻'
  };
  // v0.239: only the first map ships, and its BOSS gear (region 0, family 0, low tier) reads legacy_low_0.
  const DEFAULT_BOSS_AFFIXES=[
    {id:'legacy_low_0',group:'legacy',family:0,high:false,name:'古木誓約',effects:[{key:'gearAtkPct',value:10},{key:'lifesteal',value:4},{key:'bossDamagePct',value:8}]},
    {id:'legacy_low_2',group:'legacy',family:2,high:false,name:'遺跡魔石',effects:[{key:'gearHpPct',value:15},{key:'flatDefense',value:4},{key:'bossDamagePct',value:10}]}
  ];
  const DEFAULT_POWER={schemaVersion:5,bossAffixes:DEFAULT_BOSS_AFFIXES};

  function finite(v,d,min=-Infinity,max=Infinity){v=Number(v);return Number.isFinite(v)?Math.max(min,Math.min(max,v)):d;}
  function normalizeEffect(src,allowed,def){
    const fallback=clone(def);
    // v0.196: 旅人 used to advance the next action one step; it is now 疾行 (+3% attack speed per stack).
    if(src?.key==='basicAdvanceNextRound'&&allowed.has('basicAttackSpeedStack'))return {key:'basicAttackSpeedStack',value:3};
    // v0.264: the old attack speed effect (attackSpeedPct, 普攻速度) is now speed (speedPct, 速度) with the same value.
    if(src?.key==='attackSpeedPct')src={...src,key:'speedPct'};
    if(!src||typeof src!=='object'||Array.isArray(src)||!allowed.has(src.key))return fallback;
    const key=src.key;
    if(key==='basicElement'){
      const value=VALID_ELEMENTS.has(src.value)&&src.value!=='physical'?src.value:fallback.value;
      return {key,value};
    }
    let min=-100,max=500;
    if(key==='basicAttackSpeedStack'){min=0;max=100;}
    if(key==='speedPct'){min=-90;max=100;}
    if(key==='allCooldownReduction'){min=0;max=5;}
    if(key==='dropRateBonus'||key==='bossDamagePct'){min=0;max=500;}
    return {key,value:finite(src.value,fallback.value,min,max)};
  }
  function normalizeBossAffixes(rows,legacySeries){
    const byId=new Map((Array.isArray(rows)?rows:[]).filter(Boolean).map(x=>[x.id,x]));
    const legacyById=new Map((Array.isArray(legacySeries)?legacySeries:[]).filter(Boolean).map(x=>[x.id,x]));
    return DEFAULT_BOSS_AFFIXES.map(def=>{
      const x=byId.get(def.id)||{};
      const legacy=legacyById.get(def.id)||{};
      const name=typeof x.name==='string'&&x.name.trim()?x.name.trim():typeof legacy.name==='string'&&legacy.name.trim()?legacy.name.trim():def.name;
      const src=Array.isArray(x.effects)?x.effects:[];
      const effects=Array.from({length:3},(_,i)=>normalizeEffect(src[i],BOSS_EFFECT_KEYS,def.effects[i]));
      const used=new Set();
      for(let i=0;i<effects.length;i++){
        if(used.has(effects[i].key)){
          const replacement=def.effects.find(d=>!used.has(d.key))||DEFAULT_BOSS_AFFIXES[0].effects.find(d=>!used.has(d.key));
          if(replacement)effects[i]=clone(replacement);
        }
        used.add(effects[i].key);
      }
      return {...def,name,effects,textStyleId:typeof x.textStyleId==='string'?x.textStyleId:''};
    });
  }
  function normalizePower(src){
    src=src&&typeof src==='object'&&!Array.isArray(src)?src:{};
    const out=clone(DEFAULT_POWER);
    out.schemaVersion=5;
    // v0.215: prefixes / suffixes of older documents are dropped; v0.266: so are strength grades and the reroll item.
    out.bossAffixes=normalizeBossAffixes(src.bossAffixes,src.seriesPrefixes);
    return out;
  }

  let EQUIPMENT_POWER=normalizePower((()=>{try{return JSON.parse(balanceSourceText()||'null')?.equipmentPowerSystem;}catch{return null;}})());
  globalThis.__EMBERWILD_EQUIPMENT_POWER=EQUIPMENT_POWER;

  function normalizeBaseFormsV2(){
    for(let job=0;job<ITEM_FORMS.length;job++)for(let slot=0;slot<ITEM_FORMS[job].length;slot++)for(let i=0;i<ITEM_FORMS[job][slot].length;i++)normalizeEquipmentFormObject(ITEM_FORMS[job][slot][i]);
    const broad=ITEM_FORMS?.[0]?.[0]?.[0];
    if(broad){const hit=broad.fixedEffects?.find(e=>e.key==='gearAtkPct');if(hit&&Math.abs(Number(hit.value)-20)<.001)hit.value=5;}
  }
  normalizeBaseFormsV2();

  // Remove the retired strength-grade reroll item from the shop list, the stock and a balance document.
  function dropLegacyRerollItem(){
    for(let i=SHOP.length-1;i>=0;i--)if(legacyReroll(SHOP[i]))SHOP.splice(i,1);
    for(const h of [state,...(party?.members||[])])if(h?.consumables)delete h.consumables[LEGACY_REROLL_ID];
  }
  function stripLegacyReroll(doc){
    if(!doc||typeof doc!=='object')return doc;
    if(Array.isArray(doc.items))doc.items=doc.items.filter(x=>!legacyReroll(x));
    const drops=doc.balanceSettings?.drops;if(Array.isArray(drops?.entries))drops.entries=drops.entries.filter(x=>!legacyReroll(x));
    const strip=v=>{if(Array.isArray(v))return v.filter(x=>!legacyReroll(x)).map(strip);if(v&&typeof v==='object')for(const k of Object.keys(v))v[k]=strip(v[k]);return v;};
    if(doc.shopSettings)doc.shopSettings=strip(doc.shopSettings);
    for(const stage of doc.shopSettings?.equipmentStages||[])delete stage.powerTier;
    if(Array.isArray(doc.inventoryIcons))doc.inventoryIcons=doc.inventoryIcons.filter(x=>!legacyReroll(x));
    return doc;
  }
  dropLegacyRerollItem();

  function validatePowerInput(raw){
    const p=normalizePower(raw);
    if(p.bossAffixes.length!==DEFAULT_BOSS_AFFIXES.length)throw Error('BOSS 專屬詞綴資料不完整');
    for(const x of p.bossAffixes){
      if(!Array.isArray(x.effects)||x.effects.length!==3)throw Error('BOSS 專屬詞綴必須正好 3 條：'+x.id);
      const keys=x.effects.map(e=>e.key);
      if(new Set(keys).size!==3||keys.some(k=>!BOSS_EFFECT_KEYS.has(k)))throw Error('BOSS 專屬詞綴三條屬性必須有效且互不重複：'+x.id);
    }
    return p;
  }

  if(typeof exportableBalance==='function'){
    const identityExportBase=exportableBalance;
    exportableBalance=function(){
      normalizeBaseFormsV2();
      const out=stripLegacyReroll(identityExportBase());
      out.equipmentPowerSystem=clone(EQUIPMENT_POWER);
      out._reference??={};out._reference.equipmentIdentity={
        naming:'一般裝備名稱 = 基底名稱；BOSS 裝備只使用 BOSS 專屬名稱。v0.215 起沒有前綴／後綴。',
        stats:'一般裝備 ATK/HP/DEF 由各部位固定白值、基底固定效果與 +N 強化的固定白值計算，沒有裝備階級。',
        boss:'BOSS 裝備保留三條專屬效果及兩個可洗鍊隨機詞綴。',
        effects:[...BOSS_EFFECT_KEYS]
      };
      out.notes=[...(out.notes||[]),'equipmentPowerSystem schemaVersion=4：v0.215 起沒有 prefixes / suffixes（前後綴系統已移除，舊文件的這兩個欄位會被忽略）。']; 
      return out;
    };
  }
  if(typeof applyBalanceConfig==='function'){
    const identityApplyBase=applyBalanceConfig;
    applyBalanceConfig=function(input,{persist=true}={}){
      const copy=stripLegacyReroll(clone(input));
      const nextPower=validatePowerInput(copy.equipmentPowerSystem);
      copy.equipmentPowerSystem=clone(nextPower);
      // Validate the complete candidate before changing the live equipment rules.
      validateDescriptionItems(normalizeDescriptionBalance(copy).items);validateBalanceConfig(copy);
      for(const g of allKnownGear())if(!EmberwildTokens.isToken(g)&&!g.starterPack)gearStatBreakdown(g);
      EQUIPMENT_POWER=nextPower;globalThis.__EMBERWILD_EQUIPMENT_POWER=EQUIPMENT_POWER;
      copy.equipmentPowerSystem=clone(EQUIPMENT_POWER);
      const out=identityApplyBase(copy,{persist:false});
      normalizeBaseFormsV2();dropLegacyRerollItem();normalizeAllGearIdentity();
      if(persist)localStorage.setItem(BALANCE_KEY,JSON.stringify(exportableBalance()));
      if(state){for(const h of party?.members||[state])withHero(h,clampVitals);render();}
      return out;
    };
  }
  if(typeof validateBalanceConfig==='function'){
    const identityValidateBalanceBase=validateBalanceConfig;
    validateBalanceConfig=function(input){const copy=stripLegacyReroll(clone(input));copy.equipmentPowerSystem=validatePowerInput(copy.equipmentPowerSystem);return identityValidateBalanceBase(copy);};
  }

  function rollWeighted(rows){const total=rows.reduce((n,x)=>n+Math.max(0,Number(x.weight)||0),0);if(total<=0)return rows[0]||null;let r=Math.random()*total;for(const x of rows){r-=Math.max(0,Number(x.weight)||0);if(r<=0)return x;}return rows.at(-1)||null;}
  function bossProfileId(g){const group=MAPS[g?.region]?.parallel?'parallel':'legacy',family=Math.max(0,Math.min(5,Number(g?.boss)||0));return group+'_low_'+family;}
  function bossProfileForGear(g){if(!g||g.boss===undefined)return null;const id=bossProfileId(g);return EQUIPMENT_POWER.bossAffixes.find(x=>x.id===id)||DEFAULT_BOSS_AFFIXES.find(x=>x.id===id)||null;}
  function ensureGearIdentityMeta(g){
    if(EmberwildTokens.isToken(g))return g;
    if(!g||typeof g!=='object'||g.slot===undefined)return g;
    // v0.266: no equipment tier and no strength grade; the base is recomputed from the current fixed rules.
    delete g.tier;delete g.powerTier;delete g.baseSnapshot;delete g.baseRuleVersion;
    // Gear enhanced past its cap in an old save is lowered to the cap.
    const cap=globalThis.__EMBERWILD_ENHANCE?.itemMax?.(g);if(Number.isInteger(cap)&&(g.plus||0)>cap)g.plus=cap;
    // v0.215: the prefix/suffix system was removed; owned gear drops its old names and effects.
    delete g.prefixId;delete g.suffixId;
    if(g.boss!==undefined){
      if(!Array.isArray(g.affix))g.affix=[];
      g.bossQualityRank=Math.max(2,Math.min(3,Number(GS('equipment.boss.affixRankByDifficulty',[2,2,3])[g.difficulty||0])||2));
    }
    return g;
  }
  function allKnownGear(){const out=[];for(const h of party?.members||[])for(const g of h?.bag||[])out.push(g);if(state&&!party?.members?.includes(state))for(const g of state.bag||[])out.push(g);return [...new Map(out.filter(Boolean).map(g=>[g.id,g])).values()];}
  function normalizeAllGearIdentity(){for(const g of allKnownGear()){ensureGearIdentityMeta(g);g.name=gearName(g);}}

  function baseFormForGear(g){return g&&g.boss===undefined&&Number.isInteger(g.form)?itemForm(g):null;}
  function baseEffectEntries(g){
    const form=baseFormForGear(g);if(!form)return [];
    normalizeEquipmentFormObject(form);
    return (form.fixedEffects||[]).map(e=>({...e,source:'base'}));
  }
  function identityEffectEntriesForGear(g){
    if(EmberwildTokens.isToken(g))return EmberwildTokens.effectsFor(g);
    ensureGearIdentityMeta(g);
    // BOSS exclusive percent effects apply once to the fixed base, never to enhancement gains.
    const acc=g.boss===undefined?EmberwildProgression.accessoryStats?.(baseFormForGear(g)?.id,g.plus):null;
    const list=g.boss!==undefined?(bossProfileForGear(g)?.effects||[]).map(e=>({...e,source:'boss'})):[...baseEffectEntries(g).filter(e=>!(acc&&e.key==='flatAttack'&&!e.value)),...(acc?.effects||[]).map(e=>({...e,source:'base'}))];
    // 天賦樹 怪物裝備強化: numeric effects of monster gear worn by the protagonist are scaled.
    const scale=Number(globalThis.__EMBERWILD_TALENT_GEAR_EFFECT_SCALE?.(g))||1;
    return scale===1?list:list.map(e=>typeof e.value==='number'?{...e,value:e.value*scale}:e);
  }
  globalThis.restRecoveryBonus=h=>({hp:effectNumberForHero(h,'restHp'),mp:effectNumberForHero(h,'restMp')});
  function identityEffectsForHero(h){return equipment(h).flatMap(identityEffectEntriesForGear);}
  function effectNumberForHero(h,key){return identityEffectsForHero(h).filter(e=>e.key===key).reduce((n,e)=>n+(Number(e.value)||0),0);}

  function effectText(effect){
    if(!effect)return '無效果';if(effect.ruleEffect)return effectText(effect.ruleEffect);
    const key=effect.key,value=effect.value,label=EFFECT_LABELS[key]||key;
    if(key==='basicElement')return '此武器攻擊屬性：'+(ELEMENTS[value]||value);
    if(key==='basicAttackSpeedStack'){const r=basicStackRule();return '普攻後獲得「疾行」，每層速度 +'+Number(value)+'%，持續 '+r.durationSeconds+' 秒，最多 '+r.maxStacks+' 層';}
    if(key==='allCooldownReduction'||key==='skillCooldownReduction')return (key==='skillCooldownReduction'?'核心技能 '+((effect.skill??0)+1)+' ':'')+label+' '+cdText(key==='skillCooldownReduction'?'fixedSkill':'fixedAll',Number(value));
    if(key==='restHp'||key==='restMp')return label+' +'+Number(value);
    if(['flatAttack','flatHp','flatDefense','pierce'].includes(key))return label+' '+(Number(value)>=0?'+':'')+Number(value);
    if(key==='elementDamagePct')return (ELEMENTS[effect.element]||effect.element)+' '+label+' '+(Number(value)>=0?'+':'')+Number(value)+'%';
    if(key==='elementResistPct')return (ELEMENTS[effect.element]||effect.element)+' '+label+' '+(Number(value)>=0?'+':'')+Number(value)+'%';
    if(key==='raceDamagePct')return '對'+(RACES[effect.race]||effect.race)+' '+label+' '+(Number(value)>=0?'+':'')+Number(value)+'%';
    // v0.215 weapon base effects use the weapon wording: 技能傷害＋5%、技能冷卻－5%、防禦力＋5%.
    if(key==='skillDamagePct')return '技能傷害'+(Number(value)>=0?'＋':'－')+Math.abs(Number(value))+'%';
    if(key==='cooldownPct')return '技能冷卻'+(Number(value)>=0?'－':'＋')+Math.abs(Number(value))+'%';
    if(key==='defensePct'&&effect.source==='base')return '防禦力'+(Number(value)>=0?'＋':'－')+Math.abs(Number(value))+'%';
    if(key==='skillEffectPct')return '核心技能 '+((effect.skill??0)+1)+' '+label+' '+(Number(value)>=0?'+':'')+Number(value)+'%';
    return label+' '+(Number(value)>=0?'+':'')+Number(value)+'%';
  }
  globalThis.equipmentIdentityEffectText=effectText;
  // Seconds combat reads the fixed equipment/token cooldown reduction points per hero (and per core skill).
  globalThis.equipmentIdentityEffectNumber=(h,key,skill)=>skill===undefined?effectNumberForHero(h,key):fixedSkillEffectNumber(h,key,skill);
  const cdText=(source,n)=>globalThis.DreamingAbyssSecondsCombat?.cooldownReductionText?.(source,n)??'−'+n+' 回合';
  // Fixed and random-affix cooldown points may follow different rules (percent or seconds); convert each, then combine.
  const cdSummary=(points,total)=>globalThis.DreamingAbyssSecondsCombat?.cooldownReductionSummary?.(points)??'−'+total+' 回合';
  const identityAffixLabelBase=affixLabel;
  affixLabel=function(a,g){return a.type===15?'角色總攻擊力 +'+a.value+'%':identityAffixLabelBase(a,g);};

  const identityGearNameBase=gearName;
  const identityEquipmentDisplayBase=equipmentDisplayName;
  gearName=function(g){
    if(EmberwildTokens.isToken(g))return g.snapshot.name;
    if(!g||g.slot===undefined)return identityGearNameBase(g);
    ensureGearIdentityMeta(g);
    const body=g.boss===undefined?(baseFormForGear(g)?.name||CLASS_GEAR[g.job??state?.job??0]?.[g.slot]||'裝備'):(CLASS_GEAR[g.job??state?.job??0]?.[g.slot]||'裝備');
    if(g.boss!==undefined)return (bossProfileForGear(g)?.name||'BOSS專屬')+body;
    return body;
  };
  equipmentDisplayName=function(g){if(!g||g.slot===undefined)return identityEquipmentDisplayBase(g);ensureGearIdentityMeta(g);return '+'+(g.plus||0)+' '+gearName(g);};
  const identityNameHTMLBase=equipmentNameHTML;
  equipmentNameHTML=function(g){return identityNameHTMLBase(g);};

  const identityGearFactoryBase=gear;
  gear=function(slot=rand(4),rar=0,job=null){const g=identityGearFactoryBase(slot,rar,job);ensureGearIdentityMeta(g);g.name=gearName(g);return g;};
  const identityModeAffixesBase=modeAffixes;
  modeAffixes=function(g,mode){const out=identityModeAffixesBase(g,mode);if(g){g.difficulty=Math.max(0,Math.min(2,Number(mode)||0));ensureGearIdentityMeta(g);g.name=gearName(g);}return out;};
  const identityBossGearBase=bossGear;
  bossGear=function(mi,job=state.job,mode=state.difficulty||0){const g=identityBossGearBase(mi,job,mode);if(mi>=1&&typeof mapRecommendedGearLevel==='function')g.equipmentLevel=mapRecommendedGearLevel(mi);ensureGearIdentityMeta(g);g.affix=rollAffixes(g);delete g.affixLock;g.name=gearName(g);gearStatBreakdown(g);return g;};

  const identityQualityBase=gearQualityRank;
  gearQualityRank=function(g){if(g?.boss!==undefined)return Math.max(2,Math.min(3,Number(g.bossQualityRank??GS('equipment.boss.affixRankByDifficulty',[2,2,3])[g.difficulty||0])||2));return identityQualityBase(g);};
  const tokenQualityBase=gearQualityRank;
  gearQualityRank=function(g){return EmberwildTokens.isToken(g)?g.rar:tokenQualityBase(g);};

  const WILDERNESS_BLESSING={
    id:'wilderness',
    name:'女神恩賜－荒野',
    targetLevel:10,
    upgradeGold:50000,
    upgradeMaterialQty:1,
    recipe:[
      {material:'毒蛇之牙',qty:200},
      {material:'劫匪銅幣',qty:200},
      {material:'裹沙之羽',qty:200},
      {material:'魔力石塊',qty:3}
    ]
  };
  const MAP0_EXCLUSIVE_FORM_IDS=new Set(['vine-staff','gel-armor','living-core-talisman','ancient-heart-bracer','wolf-fang-pendant','gel-charm']);
  const MAP0_FALLBACK_NORMAL_FORM_KEYS=new Set(['form:0:0:0','form:0:1:0','form:1:0:1','form:1:1:0','form:2:0:0','form:2:1:0','form:3:0:0','form:3:3:0']);
  function map0NormalDropFormKeys(){
    const keys=new Set(MAP0_FALLBACK_NORMAL_FORM_KEYS);
    const drops=GAMEPLAY_SETTINGS?.drops?.entries;
    if(Array.isArray(drops)){
      for(const d of drops){
        if(d?.type==='monsterGear'&&Array.isArray(d.sources)&&d.sources.some(s=>/^map0_/.test(String(s)))){
          for(const p of d.pool||[])if(typeof p?.key==='string')keys.add(p.key);
        }
      }
    }
    return keys;
  }
  function isMap0BlessingEligibleBase(g){
    if(!g||g.unidentified||EmberwildTokens.isToken(g))return false;
    if(g.starterPack||g.storyRewardKey||g.equipmentSource==='shop')return false;
    ensureGearIdentityMeta(g);
    if(g.boss!==undefined){
      const region=g.region;
      return region===0||(region===undefined&&g.boss===0);
    }
    const fj=equipmentFormGroup(g),form=baseFormForGear(g);
    if(!form||form.id==='job4-slot3-form0')return false;
    if(fj===4)return MAP0_EXCLUSIVE_FORM_IDS.has(form.id);
    return map0NormalDropFormKeys().has(`form:${fj}:${g.slot}:${g.form}`);
  }
  function wildernessSlotBonus(g){
    if(g.slot===0)return {atk:4,hp:0,def:0};
    if(g.slot===1)return {atk:0,hp:14,def:3};
    if(g.slot===2){
      if(g.boss===undefined&&baseFormForGear(g)?.baseStat==='defense')return {atk:0,hp:6,def:3};
      return {atk:3,hp:6,def:0};
    }
    return {atk:2,hp:8,def:1};
  }
  function canSelectForWildernessBlessing(g){
    if(!isMap0BlessingEligibleBase(g))return false;
    if(g.goddessBlessing==='wilderness')return true;
    const lv=typeof gearRequiredLevel==='function'?gearRequiredLevel(g):(g.equipmentLevel||1);
    return lv<WILDERNESS_BLESSING.targetLevel;
  }
  function canApplyWildernessBlessing(g){
    if(!isMap0BlessingEligibleBase(g))return false;
    if(g.goddessBlessing==='wilderness')return false;
    const lv=typeof gearRequiredLevel==='function'?gearRequiredLevel(g):(g.equipmentLevel||1);
    return lv<WILDERNESS_BLESSING.targetLevel;
  }

  // v0.266: every piece of gear has the same fixed white base for its slot. A defense off-hand template (皮盾) has
  // defense only. Starter pack weapons keep their configured attack.
  function rawTierStats(g){
    const B=k=>Math.max(0,Number(GS('equipment.baseStats.'+k,0))||0);
    let out;
    if(g.slot===0)out={atk:Number.isFinite(g.starterPack?.baseAttack)?g.starterPack.baseAttack:B('weaponAttack'),hp:0,def:0};
    else if(g.slot===1)out={atk:0,hp:B('armorHp'),def:B('armorDefense')};
    else if(g.slot===2&&g.boss===undefined&&baseFormForGear(g)?.baseStat==='defense')out={atk:0,hp:0,def:B('offhandDefense')};
    else if(g.slot===2)out={atk:B('offhandAttack'),hp:B('offhandHp'),def:0};
    else out={atk:B('accessoryAttack'),hp:B('accessoryHp'),def:0};
    if(g.goddessBlessing==='wilderness'){
      const add=wildernessSlotBonus(g);
      out.atk+=add.atk;out.hp+=add.hp;out.def+=add.def;
    }
    return out;
  }
  function baseStatPct(g,key){
    const effects=identityEffectEntriesForGear(g);
    return effects.filter(e=>e.key===key).reduce((n,e)=>n+(Number(e.value)||0),0);
  }
  function gearStatBreakdown(g){
    const cache=globalThis.__EMBERWILD_OFFLINE_RULE_CACHE,rows=cache?(cache.gearStats??=new WeakMap()):null,hit=rows?.get(g);
    const blessing=g?.goddessBlessing||'';
    if(hit&&hit.plus===g.plus&&hit.blessing===blessing)return hit.value;
    if(EmberwildTokens.isToken(g)){const zero={atk:0,hp:0,def:0};return {raw:{...zero},body:{...zero},enhance:{...zero},total:{...zero},bossProfile:null};}
    ensureGearIdentityMeta(g);
    const acc=g.boss===undefined?EmberwildProgression.accessoryStats?.(baseFormForGear(g)?.id,g.plus):null;
    if(acc){
      let raw={...acc.raw},body={...acc.body},total={...acc.total};
      if(blessing==='wilderness'){
        const add=wildernessSlotBonus(g);
        raw={atk:raw.atk+add.atk,hp:raw.hp+add.hp,def:raw.def+add.def};
        body={atk:body.atk+add.atk,hp:body.hp+add.hp,def:body.def+add.def};
        total={atk:total.atk+add.atk,hp:total.hp+add.hp,def:total.def+add.def};
      }
      const value={raw,body,enhance:acc.enhance,total,bossProfile:null};
      rows?.set(g,{plus:g.plus,blessing,value});return value;
    }
    const raw=rawTierStats(g),pct={atk:baseStatPct(g,'gearAtkPct'),hp:baseStatPct(g,'gearHpPct'),def:baseStatPct(g,'gearDefPct')};
    const P=EmberwildProgression;
    const s=P.gearStats(raw,pct,g.plus||0,P.enhanceProfile(g.slot,raw),GAMEPLAY_SETTINGS.equipment.enhance.levels);
    const value={...s,bossProfile:bossProfileForGear(g)};
    rows?.set(g,{plus:g.plus,blessing,value});return value;
  }
  globalThis.gearStatBreakdown=gearStatBreakdown;
  gearBaseStats=function(g){return gearStatBreakdown(g).total;};

  function previewWildernessBlessing(g){
    const h=typeof playerHero==='function'?playerHero():state;
    const haveMat=typeof materialCount==='function'?materialCount(WILDERNESS_BLESSING.name):Number(h?.materials?.[WILDERNESS_BLESSING.name])||0;
    const haveGold=Number(h?.gold)||0;
    const beforeLevel=g?(typeof gearRequiredLevel==='function'?gearRequiredLevel(g):(g.equipmentLevel||1)):1;
    const alreadyBlessed=!!g&&g.goddessBlessing==='wilderness';
    const eligible=!!g&&canApplyWildernessBlessing(g);
    const labels={atk:'攻擊',hp:'生命',def:'防禦'};
    let delta=[];
    if(g&&eligible){
      const cur=gearStatBreakdown(g).total;
      const next=gearStatBreakdown({...g,equipmentLevel:WILDERNESS_BLESSING.targetLevel,goddessBlessing:'wilderness'}).total;
      delta=['atk','hp','def'].filter(k=>(next[k]||0)!==(cur[k]||0)).map(k=>({key:k,label:labels[k],before:cur[k]||0,after:next[k]||0,diff:(next[k]||0)-(cur[k]||0)}));
    }
    const ready=eligible&&haveMat>=WILDERNESS_BLESSING.upgradeMaterialQty&&haveGold>=WILDERNESS_BLESSING.upgradeGold;
    return {
      recipe:WILDERNESS_BLESSING,
      eligible,
      alreadyBlessed,
      beforeLevel,
      afterLevel:WILDERNESS_BLESSING.targetLevel,
      delta,
      haveMaterial:haveMat,
      needMaterial:WILDERNESS_BLESSING.upgradeMaterialQty,
      haveGold,
      needGold:WILDERNESS_BLESSING.upgradeGold,
      ready
    };
  }
  function applyWildernessBlessing(gearId){
    if(!party||!state)return false;
    const g=typeof findGear==='function'?findGear(gearId):null;
    if(!g){toast('找不到指定裝備');return false;}
    if(g.goddessBlessing==='wilderness'){toast('這件裝備已經受過女神恩賜－荒野');return false;}
    if(!canApplyWildernessBlessing(g)){toast('僅限無名密林（第一張地圖）的怪物掉落裝備與 BOSS 製作裝備');return false;}
    const h=typeof playerHero==='function'?playerHero():state;
    const haveMat=typeof materialCount==='function'?materialCount(WILDERNESS_BLESSING.name):Number(h?.materials?.[WILDERNESS_BLESSING.name])||0;
    const haveGold=Number(h?.gold)||0;
    if(haveMat<WILDERNESS_BLESSING.upgradeMaterialQty){toast(`需要 ${WILDERNESS_BLESSING.name} ×${WILDERNESS_BLESSING.upgradeMaterialQty}`);return false;}
    if(haveGold<WILDERNESS_BLESSING.upgradeGold){toast(`金幣不足，需要 ${WILDERNESS_BLESSING.upgradeGold.toLocaleString()} 金幣`);return false;}
    const prev={
      gold:h.gold,
      materials:{...h.materials},
      inventory:globalThis.EmberwildItems?.snapshot?.(),
      equipmentLevel:g.equipmentLevel,
      goddessBlessing:g.goddessBlessing
    };
    try{
      h.materials[WILDERNESS_BLESSING.name]=Math.max(0,(h.materials[WILDERNESS_BLESSING.name]||0)-WILDERNESS_BLESSING.upgradeMaterialQty);
      h.gold-=WILDERNESS_BLESSING.upgradeGold;
      g.equipmentLevel=WILDERNESS_BLESSING.targetLevel;
      g.goddessBlessing='wilderness';
      gearStatBreakdown(g);
      for(const m of party.members||[state])if(typeof withHero==='function'&&typeof clampVitals==='function')withHero(m,clampVitals);
      if(typeof save==='function'&&save()===false)throw Error('無法儲存，女神恩賜已還原');
    }catch(e){
      if(prev.inventory&&globalThis.EmberwildItems)EmberwildItems.restore(prev.inventory);
      h.gold=prev.gold;
      for(const k of Object.keys(h.materials))delete h.materials[k];
      Object.assign(h.materials,prev.materials);
      if(prev.equipmentLevel===undefined)delete g.equipmentLevel;else g.equipmentLevel=prev.equipmentLevel;
      if(prev.goddessBlessing===undefined)delete g.goddessBlessing;else g.goddessBlessing=prev.goddessBlessing;
      gearStatBreakdown(g);
      toast(e.message||'施予女神恩賜失敗');
      return false;
    }
    note(`對 ${equipmentDisplayName(g)} 施予「${WILDERNESS_BLESSING.name}」，裝備數值升至 Lv.${WILDERNESS_BLESSING.targetLevel}（消耗 ${WILDERNESS_BLESSING.upgradeGold.toLocaleString()} 金幣）`,'item');
    globalThis.__EMBERWILD_TUTORIAL?.notify?.('blessingApplied');
    if(typeof render==='function')render();
    toast(`${equipmentDisplayName(g)} 已獲得女神恩賜，數值升至 Lv.${WILDERNESS_BLESSING.targetLevel}！`);
    return true;
  }
  globalThis.applyGoddessBlessingWilderness=applyWildernessBlessing;
  globalThis.__EMBERWILD_GODDESS_BLESSING=Object.freeze({
    WILDERNESS:WILDERNESS_BLESSING,
    isMap0EligibleBase:isMap0BlessingEligibleBase,
    canSelectInWorkshop:canSelectForWildernessBlessing,
    canApplyWilderness:canApplyWildernessBlessing,
    slotBonus:wildernessSlotBonus,
    previewWilderness:previewWildernessBlessing,
    applyWilderness:applyWildernessBlessing
  });

  function applyIdentityStatEffect(v,e,attackBox){
    const n=Number(e.value)||0;
    if(e.key==='flatAttack')v.atk+=n;
    else if(e.key==='flatHp')v.hp+=n;
    else if(e.key==='flatDefense')v.def+=n;
    else if(e.key==='speedPct')attackBox.speedPct=(attackBox.speedPct||0)+n;
    else if(e.key==='elementDamagePct'&&e.element)v.elementDamage[e.element]=(v.elementDamage[e.element]||0)+n/100;
    else if(e.key==='elementResistPct'&&e.element)v.resist[e.element]=(v.resist[e.element]||0)+n/100;
    else if(e.key==='raceDamagePct'&&e.race)v.raceDamage[e.race]=(v.raceDamage[e.race]||0)+n/100;
    else if(e.key==='attackPct')attackBox.value+=n;
    else if(e.key==='hpPct')attackBox.hp+=n;
    else if(e.key==='defensePct')attackBox.defense+=n;
    else if(e.key==='crit')v.crit+=n/100;
    else if(e.key==='critDamage')v.critDamage+=n/100;
    else if(e.key==='pierce')v.pierce+=n;
    else if(e.key==='defenseIgnore')v.defenseIgnore+=n/100;
    else if(e.key==='lifesteal')v.lifesteal+=n/100;
    else if(e.key==='evasion')v.evasion+=n/100;
    else if(e.key==='elementBonus')v.elementBonus+=n/100;
    else if(e.key==='bossDamagePct')v.bossDamage+=n/100;
  }
  stats=function(h=state){
    const cls=typeof heroGrowthDefinition==='function'?heroGrowthDefinition(h):CLASSES[h.job],initial=typeof globalThis.classInitialStats==='function'?classInitialStats(cls,h.job):{hp:cls.hp,atk:cls.atk,def:cls.def,crit:h.job===2?GS('progression.baseCrit.archer',.17):GS('progression.baseCrit.default',.07),critDamage:GS('combat.baseCritDamage',1.5)},natural=EmberwildProgression.naturalStats({initialStats:initial}),mb=typeof globalThis.characterLevelBonus==='function'?characterLevelBonus(h):{hp:0,atk:0,def:0,crit:0},v={hp:natural.hp+mb.hp,atk:natural.atk+mb.atk,def:natural.def+mb.def,crit:initial.crit+mb.crit,critDamage:initial.critDamage,pierce:0,defenseIgnore:0,lifesteal:0,evasion:0,elementBonus:0,bossDamage:0,elementDamage:{},raceDamage:{},resist:{}};
    if(h.companionId!==undefined)for(const key of ['pierce','defenseIgnore','lifesteal','evasion','elementBonus','bossDamage'])v[key]=cls.initialStats?.[key]||0;
    const attackBox={value:0,hp:0,defense:0};let speedPct=0;
    for(const g of equipment(h)){
      const base=gearBaseStats(g);v.atk+=base.atk;v.hp+=base.hp;v.def+=base.def;
      for(const e of identityEffectEntriesForGear(g)){
        const n=Number(e.value)||0;
        if(e.key==='flatAttack')v.atk+=n;
        else if(e.key==='flatHp')v.hp+=n;
        else if(e.key==='flatDefense')v.def+=n;
        else if(e.key==='speedPct')speedPct+=n;
        else if(e.key==='elementDamagePct'&&e.element)v.elementDamage[e.element]=(v.elementDamage[e.element]||0)+n/100;
        else if(e.key==='elementResistPct'&&e.element)v.resist[e.element]=(v.resist[e.element]||0)+n/100;
        else if(e.key==='raceDamagePct'&&e.race)v.raceDamage[e.race]=(v.raceDamage[e.race]||0)+n/100;
        else if(!['gearAtkPct','gearHpPct','gearDefPct','basicElement','basicAttackSpeedStack','allCooldownReduction','dropRateBonus','skillEffectPct','skillCooldownReduction','skillDamagePct','cooldownPct'].includes(e.key))applyIdentityStatEffect(v,e,attackBox);
      }
      for(const a0 of g.affix||[]){
        const a=convertLegacyManaAffix(a0,g);
        if(a.type<=3){const key=['atk','hp','def','crit'][a.type];v[key]+=a.value/(key==='crit'?100:1);}
        else if(a.type===6)v.critDamage+=a.value/100;
        else if(a.type===7)v.pierce+=a.value;
        else if(a.type===8)v.lifesteal+=a.value/100;
        else if(a.type===9)v.evasion+=a.value/100;
        else if(a.type===12)v.elementDamage[a.element]=(v.elementDamage[a.element]||0)+a.value/100;
        else if(a.type===13)v.raceDamage[a.race]=(v.raceDamage[a.race]||0)+a.value/100;
        else if(a.type===14)v.resist[a.element]=(v.resist[a.element]||0)+a.value/100;
        else if(a.type===15)attackBox.value+=a.value;
        else if(a.type===18)v.defenseIgnore+=a.value/100;
      }
    }
    const passives=globalThis.companionPassiveStatEffects?.(h)||[];
    for(const e of passives)applyIdentityStatEffect(v,e,attackBox);
    speedPct+=attackBox.speedPct||0;
    if(attackBox.value)v.atk*=1+attackBox.value/100;
    if(attackBox.hp)v.hp*=1+attackBox.hp/100;
    if(attackBox.defense)v.def*=1+attackBox.defense/100;
    v.crit=Math.min(GAME_BALANCE.combat.statCaps.crit,v.crit);v.pierce=Math.min(GAME_BALANCE.combat.statCaps.pierce,v.pierce);v.defenseIgnore=Math.min(GAME_BALANCE.combat.statCaps.defenseIgnore??.75,v.defenseIgnore);v.evasion=Math.min(GAME_BALANCE.combat.statCaps.evasion,v.evasion);v.lifesteal=Math.min(GAME_BALANCE.combat.statCaps.lifesteal,v.lifesteal);
    // v0.196: no speed points; equipment fixed effects and companion passives add attack speed percent points.
    v.speedPct=speedPct;
    for(const k of ['hp','atk','def'])v[k]=Math.round(v[k]);
    if(passives.length){v.hp=Math.max(1,v.hp);v.atk=Math.max(0,v.atk);v.def=Math.max(0,v.def);v.critDamage=Math.max(1,v.critDamage);}
    return v;
  };
  solo.stats=stats;

  weaponElement=function(h){
    const imbue=activeSupply(h,'imbue');if(imbue&&VALID_ELEMENTS.has(imbue.element))return imbue.element;
    const ordered=[...equipment(h)].sort((a,b)=>a.slot-b.slot);
    for(const g of ordered){const hit=identityEffectEntriesForGear(g).find(e=>e.key==='basicElement'&&VALID_ELEMENTS.has(e.value));if(hit)return hit.value;}
    return 'physical';
  };
  // v0.196 疾行: each hero basic attack adds one stack (attack speed +value% per stack) for durationSeconds, up to maxStacks;
  // another basic attack refreshes the duration. Several items with the effect do not add up: the largest value is used.
  function basicStackRule(){return {durationSeconds:5,maxStacks:3,...(globalThis.DreamingAbyssSecondsCombat?.config?.().speedRule?.basicStack||{})};}
  function basicStackPct(h){return Math.max(0,...identityEffectsForHero(h).filter(e=>e.key==='basicAttackSpeedStack').map(e=>Number(e.value)||0));}
  const BASIC_STACK_SKILL='traveler-basic-stack',BASIC_STACK_NAME='疾行';
  const identityPerformHeroBasicBase=performHeroBasic;
  performHeroBasic=function(h){
    const out=identityPerformHeroBasicBase(h),pct=basicStackPct(h);
    if(pct>0&&party&&h.hp>0){
      const key=heroKey(h),r=basicStackRule(),old=effects.find(e=>e.target===key&&e.skill===BASIC_STACK_SKILL&&e.until>partyClock),stacks=Math.min(r.maxStacks,(old?.stacks||0)+1);
      effects=effects.filter(e=>!(e.target===key&&e.skill===BASIC_STACK_SKILL));
      effects.push({source:memberKey(h),skill:BASIC_STACK_SKILL,target:key,kind:'speedPct',value:stacks*pct,stacks,until:partyClock+r.durationSeconds,name:BASIC_STACK_NAME});
    }
    return out;
  };

  function fixedSkillEffectNumber(h,key,i){return identityEffectsForHero(h).filter(e=>e.key===key&&Number(e.skill)===Number(i)).reduce((n,e)=>n+(Number(e.value)||0),0);}
  const identitySkillPowerBase=skillPower;
  skillPower=function(i,h=state){return identitySkillPowerBase(i,h)*(1+fixedSkillEffectNumber(h,'skillEffectPct',i)/100);};
  const identityProcChanceBase=procChance;
  procChance=function(i,h=state){const base=identityProcChanceBase(i,h),sk=CLASSES[h.job]?.skills?.[i],n=Math.max(0,fixedSkillEffectNumber(h,'skillCooldownReduction',i));return sk?.[1]==='proc'?Math.min(GAME_BALANCE.combat.statCaps.crit,base+n*(GAME_BALANCE.affixes.procChancePerPointPercent/100)):base;};

  heroDropRateBonus=function(h){const random=(equipment(h).flatMap(g=>g.affix||[]).filter(a=>a.type===17).reduce((n,a)=>n+(Number(a.value)||0),0))/100;return random+Math.max(0,effectNumberForHero(h,'dropRateBonus'))/100;};
  partyDropRateBonus=function(){const hs=party?heroes():(state?[state]:[]);return hs.reduce((n,h)=>n+heroDropRateBonus(h),0);};


  function sourceDifficulty(g){return MODES[Math.max(0,Math.min(2,Number(g?.difficulty)||0))]?.name||'普通';}
  const PANEL_KEYS=['atk','hp','def'];
  const FLAT_PANEL_KEYS={flatAttack:'atk',flatHp:'hp',flatDefense:'def'};
  const PCT_PANEL_KEYS={gearAtkPct:'atk',gearHpPct:'hp',gearDefPct:'def'};
  const emptyPanel=()=>({atk:0,hp:0,def:0});
  // Attack speed percent is summed like the other effect totals, under its own plain numeric key (shared with gems).
  const numericKey=e=>e.key==='speedPct'?'speedPct':[e.key,e.element||'',e.race||'',e.skill??''].join(':');
  function statText(v){
    const labels={atk:'攻擊',hp:'生命',def:'防禦'},parts=[];
    for(const k of PANEL_KEYS){const n=Math.round(Number(v?.[k])||0);if(n)parts.push(labels[k]+' '+(n>=0?'+':'')+n);}
    return parts.join(' / ')||'—';
  }
  // A display ledger, not a second character-stat calculator. Percentages are
  // applied to the same raw base as gearStatBreakdown; flat effects retain their
  // existing position after power/enhancement. Character/combat rules stay rules.
  globalThis.equipmentStatContributions=function(g){
    const b=gearStatBreakdown(g),rows=[],effectRows=[],growth=globalThis.equipmentStarterGrowthSources?.(g);
    const add=(label,rule='',effect=null,affix=null)=>{
      const row={label,rule,stats:emptyPanel(),effect,affix};rows.push(row);
      if(effect)effectRows.push(row);
      return row;
    };
    Object.assign(add(g.goddessBlessing==='wilderness'?'基底數值（女神恩賜・Lv.10）':'基底數值').stats,b.raw);
    const effects=g.boss===undefined?baseEffectEntries(g):identityEffectEntriesForGear(g);
    const baseCount=growth?growth.baseCount:effects.length;
    if(!baseCount)add('基底效果');
    effects.slice(0,baseCount).forEach((e,i)=>add((g.boss===undefined?'基底效果 ':'BOSS 專屬加成 ')+(i+1),effectText(e),e));
    if(growth){
      if(!growth.effects.length)add('每級成長');
      growth.effects.forEach((e,i)=>{
        const active=effects[baseCount+i]||null;
        add('成長加成 '+(i+1),effectText(e)+'／級 · '+growth.range+' · 已成長 '+growth.levels+' 級',active);
      });
    }
    const affixes=Array.isArray(g.affix)?g.affix:[];
    const affixCount=Math.max(1,affixes.length);
    for(let i=0;i<affixCount;i++){
      const a=affixes[i]?convertLegacyManaAffix(affixes[i],g):null;
      add(affixCount===1?'附加能力':'詞綴 '+(i+1)+' 加成',a?'['+(AFFIX_RANK[a.rank??0]||'普通')+'] '+affixLabel(a,g):'',null,a);
    }
    Object.assign(add('強化加成（+'+(g.plus||0)+'）').stats,b.enhance);

    // Allocate integer rounding in source order. The displayed contribution is
    // the change at this step, so rows sum exactly even for small/negative rules.
    const raw=b.raw,pct={atk:0,hp:0,def:0},body={...b.raw},current={...emptyPanel(),...b.total};
    for(const row of effectRows){
      const e=row.effect,n=Number(e.value)||0,k=PCT_PANEL_KEYS[e.key];
      if(k){
        pct[k]+=n;
        const next=Math.max(0,Math.round(raw[k]*(1+pct[k]/100)));
        row.stats[k]+=next-body[k];body[k]=next;
      }
      const flat=FLAT_PANEL_KEYS[e.key];
      if(flat){const before=Math.round(current[flat]);current[flat]+=n;row.stats[flat]+=Math.round(current[flat])-before;}
    }
    for(const row of rows){
      const a=row.affix,k=a&&['atk','hp','def'][a.type];
      if(k){const before=Math.round(current[k]);current[k]+=Number(a.value)||0;row.stats[k]+=Math.round(current[k])-before;}
    }
    const total=Object.fromEntries(PANEL_KEYS.map(k=>[k,Math.round(current[k])]));
    return {total,rows};
  };
  const CHARACTER_EFFECT_KEYS=new Set(['attackPct','hpPct','defensePct']);
  const AFFIX_EFFECT_KEYS={3:'crit',6:'critDamage',7:'pierce',8:'lifesteal',9:'evasion',12:'elementDamagePct',13:'raceDamagePct',14:'elementResistPct',16:'allCooldownReduction',17:'dropRateBonus',18:'defenseIgnore'};
  // Compare random affixes by effect and target, independently of learned skills
  // and character stat caps. Duplicate affixes contribute to the same total.
  globalThis.equipmentAffixComparison=function(current,next){
    const collect=g=>{
      const effects=new Map();
      for(const raw of g.affix||[]){
        const a=convertLegacyManaAffix(raw,g),skill=CLASSES[g.job??0]?.skills?.[a.skill??0];
        let key=AFFIX_EFFECT_KEYS[a.type]||({0:'flatAttack',1:'flatHp',2:'flatDefense',4:'skillEffectPct',5:'skillCooldownReduction',15:'attackPct'})[a.type];
        if(!key)continue;
        let value=Number(a.value)||0,label=({flatAttack:'攻擊',flatHp:'生命',flatDefense:'防禦'})[key]||EFFECT_LABELS[key];
        if([4,5].includes(a.type)){
          if(a.type===5&&skill?.[1]==='proc'){key='skillProcChance';value*=GAME_BALANCE.affixes.procChancePerPointPercent;}
          label=CLASSES[g.job??0].name+' · '+(skill?.[0]||'核心技能 '+((a.skill??0)+1))+' '+(a.type===4?'效果':key==='skillProcChance'?'觸發率':'冷卻縮短');
        }else if(a.type===16)label='全主動技能冷卻縮短';
        if(a.element)label=(ELEMENTS[a.element]||a.element)+' '+label;
        if(a.race)label='對'+(RACES[a.race]||a.race)+' '+label;
        const id=[key,a.element||'',a.race||'',[4,5].includes(a.type)?g.job+':'+(a.skill??0):''].join(':');
        if(!effects.has(id))effects.set(id,{label,value:0,percent:!['flatAttack','flatHp','flatDefense','pierce','allCooldownReduction','skillCooldownReduction'].includes(key),unit:['allCooldownReduction','skillCooldownReduction'].includes(key)?' 回合':''});
        effects.get(id).value+=value;
      }
      return effects;
    };
    const before=collect(current),after=collect(next),rows=[];
    for(const id of new Set([...before.keys(),...after.keys()])){
      const effect=after.get(id)||before.get(id),a=Number((before.get(id)?.value||0).toFixed(2)),b=Number((after.get(id)?.value||0).toFixed(2)),delta=Number((b-a).toFixed(2));
      if(delta)rows.push({...effect,before:a,after:b,delta,good:delta>0});
    }
    return rows;
  };
  // Equipment-owned bonuses are totals in their own units, never an estimate of
  // character attack or combat power. Keep random-affix rules available above.
  /* v0.215 weapon base: every general weapon template states its base in one block, in this order and wording:
     攻擊力：<this item's attack> / 速度：<actions per second of the wearing class with this weapon's base speed> 次／秒
     / 技能傷害＋X% / 技能冷卻－X% / 防禦力＋X% (only the ones the template has). */
  const WEAPON_BASE_TEXT_KEYS=['skillDamagePct','cooldownPct','defensePct'];
  const WEAPON_BASE_SUMMARY_KEYS=new Set(['speedPct','skillDamagePct','cooldownPct']);
  function weaponBaseForm(g){
    if(!g||g.boss!==undefined||EmberwildTokens.isToken(g)||Number(g.slot)!==0)return null;
    const form=baseFormForGear(g);return form&&equipmentFormGroup(g)<CLASSES.length?form:null;
  }
  globalThis.weaponBaseLines=function(g){
    const form=weaponBaseForm(g);if(!form)return [];
    const effects=baseEffectEntries(g),sum=key=>effects.filter(e=>e.key===key).reduce((n,e)=>n+(Number(e.value)||0),0);
    const job=(form.wearableJobs||[])[0]??Number(g.job)??0;
    const sec=globalThis.DreamingAbyssSecondsCombat?.config?.()||GAMEPLAY_SETTINGS.combat?.seconds;
    const row=sec?.classes?.find(c=>c.job===job),base=row?.baseIntervalSeconds??EmberwildActionSpeed.CLASS_INTERVALS[job]??2;
    const rate=EmberwildActionSpeed.actionsPerSecond(base,sum('speedPct'),row?.minIntervalSeconds,sec?.speedRule);
    const lines=['攻擊力：'+globalThis.equipmentStatContributions(g).total.atk,'速度：'+Number(rate.toFixed(3))+' 次／秒'];
    for(const key of WEAPON_BASE_TEXT_KEYS){const n=sum(key);if(n)lines.push(effectText({key,value:n,source:'base'}));}
    return lines;
  };
  globalThis.equipmentAbilitySummary=function(g){
    const ledger=globalThis.equipmentStatContributions(g),effects=new Map(),weapon=!!weaponBaseForm(g);
    const addEffect=(effect,random=false,base=false)=>{
      if(!effect||CHARACTER_EFFECT_KEYS.has(effect.key)||PCT_PANEL_KEYS[effect.key]||FLAT_PANEL_KEYS[effect.key])return;
      const e={...effect};
      if(e.key==='skillCooldownReduction'&&CLASSES[g.job??0]?.skills?.[e.skill??0]?.[1]==='proc'){
        e.key='skillProcChance';e.value=(Number(e.value)||0)*GAME_BALANCE.affixes.procChancePerPointPercent;
      }
      const id=[e.key,e.element||'',e.race||'',e.skill??''].join(':');
      if(e.key==='basicElement'){
        // weaponElement uses the first declared element; conflicting rules do not add.
        if(!effects.has('basicElement'))effects.set('basicElement',e);
        return;
      }
      if(!effects.has(id))effects.set(id,{...e,value:0,fixedValue:0,affixValue:0,baseValue:0});
      const total=effects.get(id),n=Number(e.value)||0;
      total.value+=n;total[random?'affixValue':'fixedValue']+=n;if(base)total.baseValue+=n;
    };
    for(const row of ledger.rows)if(row.effect)addEffect(row.effect,false,weapon&&row.label.startsWith('基底效果'));
    for(const row of ledger.rows){
      const a=row.affix;if(!a)continue;
      const key=AFFIX_EFFECT_KEYS[a.type]||(a.type===4?'skillEffectPct':a.type===5?'skillCooldownReduction':'');
      if(key)addEffect({key,value:a.value,...(a.element?{element:a.element}:{}),...(a.race?{race:a.race}:{}),...([4,5].includes(a.type)?{skill:a.skill??0}:{})},true);
    }
    const numeric={...ledger.total};
    for(const row of ledger.rows){const e=row.effect||(row.affix?.type===15?{key:'attackPct',value:row.affix.value}:null);if(e&&CHARACTER_EFFECT_KEYS.has(e.key))numeric[e.key]=(numeric[e.key]||0)+(Number(e.value)||0);}
    // A weapon states its attack in the weapon base block (攻擊力：N), so the panel attack is not listed again.
    const values=(statText(ledger.total)==='—'?[]:statText(ledger.total).split(' / ')).filter(v=>!(weapon&&/^攻擊 /.test(v)));
    for(const e of effects.values()){
      // The existing skill formula multiplies its fixed and random bonus groups.
      if(e.key==='skillEffectPct')e.value=((1+e.fixedValue/100)*(1+e.affixValue/100)-1)*100;
      if(['allCooldownReduction','skillCooldownReduction'].includes(e.key))e.value=Math.max(0,Math.round(e.fixedValue))+e.affixValue;
      if(e.key!=='basicElement'){
        e.value=Number(e.value.toFixed(2));
        if(!e.value)continue;
      }
      if(e.key!=='basicElement')numeric[numericKey(e)]=e.value;
      // The weapon base block already states these base values; list only what other sources add.
      if(weapon&&WEAPON_BASE_SUMMARY_KEYS.has(e.key)&&e.baseValue){const rest=Number((e.value-e.baseValue).toFixed(2));if(!rest)continue;values.push(effectText({...e,value:rest}));continue;}
      values.push(e.key==='skillProcChance'?'核心技能 '+((e.skill??0)+1)+' 觸發率 '+(e.value>=0?'+':'')+e.value+'%':e.key==='skillCooldownReduction'?'核心技能 '+((e.skill??0)+1)+' 冷卻 '+cdSummary({fixedSkill:Math.max(0,Math.round(e.fixedValue)),affixSkill:e.affixValue},e.value):e.key==='allCooldownReduction'?'全主動／輔助技能冷卻 '+cdSummary({fixedAll:Math.max(0,Math.round(e.fixedValue)),affixAll:e.affixValue},e.value):effectText(e));
    }
    const affixes=ledger.rows.filter(row=>row.affix).map(row=>({label:row.label.replace(' 加成',''),rule:row.rule,rank:row.affix.rank??0}));
    return {total:ledger.total,values,affixes,numeric};
  };
  globalThis.equipmentNumericFields=function(){
    const fields=[{key:'atk',label:'攻擊'},{key:'def',label:'防禦'},{key:'hp',label:'生命'},{key:'speedPct',label:'速度（%）'}];
    for(const [key,label] of Object.entries(EFFECT_LABELS)){
      if(key==='basicElement'||key==='speedPct'||FLAT_PANEL_KEYS[key]||PCT_PANEL_KEYS[key])continue;
      if(CHARACTER_EFFECT_KEYS.has(key)){fields.push({key,label:label+'加成（%）'});continue;}
      if(['elementDamagePct','elementResistPct'].includes(key)){for(const [target,name] of Object.entries(ELEMENTS))fields.push({key:[key,target,'',''].join(':'),label:name+' · '+label+'（%）'});}
      else if(key==='raceDamagePct'){for(const [target,name] of Object.entries(RACES))fields.push({key:[key,'',target,''].join(':'),label:name+' · '+label+'（%）'});}
      else if(['skillEffectPct','skillCooldownReduction'].includes(key)){
        const count=Math.max(...CLASSES.map(c=>c.skills.length));
        for(let i=0;i<count;i++)fields.push({key:[key,'','',i].join(':'),label:'核心技能 '+(i+1)+' · '+label});
        if(key==='skillCooldownReduction')for(let i=0;i<count;i++)fields.push({key:['skillProcChance','','',i].join(':'),label:'核心技能 '+(i+1)+' · 觸發率（%）'});
      }else fields.push({key:[key,'','',''].join(':'),label});
    }
    return fields;
  };
  globalThis.equipmentTotalSummaryText=function(g){return [...globalThis.weaponBaseLines(g),...globalThis.equipmentAbilitySummary(g).values].join(' / ')||'—';};
  globalThis.equipmentTotalSummaryHTML=function(g){
    const summary=globalThis.equipmentAbilitySummary(g),base=globalThis.weaponBaseLines(g);
    const weaponBase=base.length?'<span class="equipment-weapon-base">'+base.map(line=>'<span>'+esc(line)+'</span>').join('')+'</span>':'';
    const values=weaponBase&&!summary.values.length?'':'<span class="equipment-summary-values">'+(summary.values.length?summary.values.map(value=>'<span>'+esc(value)+'</span>').join(''):'—')+'</span>';
    const affixes=summary.affixes.length?'<span class="equipment-summary-affixes">'+summary.affixes.map(a=>'<span class="equipment-summary-affix effect-quality-'+a.rank+'"><b>'+esc(a.label)+'</b> '+esc(a.rule)+'</span>').join('')+'</span>':'';
    return weaponBase+values+affixes;
  };
  globalThis.equipmentAttributeDetailsHTML=function(g,options={}){
    if(!g)return '';
    const ledger=globalThis.equipmentStatContributions(g);
    const lines=ledger.rows.map(row=>{
      const stats=statText(row.stats);
      let value=stats,extra='';
      if(!row.affix&&row.rule){
        if(row.effect){
          value=row.rule;
          const flat=FLAT_PANEL_KEYS[row.effect.key];
          if(stats!=='—'&&(PCT_PANEL_KEYS[row.effect.key]||row.label.startsWith('成長加成')||flat&&Number(row.effect.value)!==row.stats[flat]))extra='裝備能力增加量：'+stats;
        }else if(stats==='—')value=row.rule;
        else extra=row.rule;
      }
      // Random-affix rules appear once in the summary. Their detailed rows only
      // show an equipment-panel increment, or a dash when there is none.
      return '<div class="equipment-attribute-line"><b>'+esc(row.label)+'</b><span><span class="equipment-source-value">'+esc(value)+'</span>'+(extra?'<small class="equipment-attribute-rule">'+esc(extra)+'</small>':'')+'</span></div>';
    });
    const note='※ 可加總的裝備能力已列於上方，詳細數值無須再次相加；詞綴加成的「—」表示不直接增加裝備自身能力，效果仍正常生效。';
    return '<details class="equipment-attribute-details"><summary>'+esc(options.summary||'詳細數值來源')+'</summary><div class="equipment-attribute-list">'+lines.join('')+'<p class="equipment-source-note">'+esc(note)+'</p></div></details>';
  };
  gearDesc=function(g){return globalThis.equipmentTotalSummaryText(g);};

  const identityRerollBase=reroll;
  reroll=function(id){const g=findGear(id);if(g?.equipmentSource==='shop'&&g.canReroll===false)return toast('此裝備不可洗鍊');return identityRerollBase(id);};
  const identityAutoRerollBase=autoReroll;
  autoReroll=function(id,targetRank){const g=findGear(id);if(g?.canReroll===false)return toast('此裝備不可洗鍊');return identityAutoRerollBase(id,targetRank);};

  if(typeof update12BossMemberView==='function'){
    update12BossMemberView=function(job=state.job){
      const mode=state.difficulty||0,b=GAMEPLAY_SETTINGS.equipment.boss,needMat=Math.max(0,Math.round(b.craftMaterialCount));
      return heading('BOSS WORKSHOP / 首領製作',MODES[mode].name+'模式專屬裝備')+modePicker()+'<section class="panel">'+resourceLine()+uiHelp('製作說明','BOSS 裝備保留三條專屬效果，另有可洗鍊詞綴；基底與一般裝備相同為固定白值，強化與詞綴另外計算。')+'</section><div class="cards boss-recipes">'+MAPS.map((m,i)=>{if(typeof worldIsFinalMap==='function'?worldIsFinalMap(i):i===6)return '';const family=regionFamily(i),g={job,slot:bossEquipmentSlot(family),boss:family,region:i,difficulty:mode,equipmentLevel:i>=1&&typeof mapRecommendedGearLevel==='function'?mapRecommendedGearLevel(i):1,rar:0,plus:0,affix:[]},mat=bossMaterial(i,mode),n=state.materials[mat]||0,cost=Math.round(b.craftGold*(mode+1)),ready=canVisit(i)&&state.gold>=cost&&n>=needMat;return '<article class="card boss-recipe">'+'<span class="tag">'+esc(m.name)+'</span>'+gearSlotHTML(g,{preview:g})+'<p class="small">'+esc(CLASSES[job].name)+' · 推薦等級 '+mapRecommendedGearLevel(i)+'</p>'+'<div class="recipe-cost"><span>'+itemSlotHTML('material',mat,{count:needMat,detailLabel:'所需數量'})+' 持有 '+n+'</span><span>◈ '+cost+'</span></div><button class="primary" onclick="craftBoss('+i+','+job+')" '+(ready?'':'disabled')+'>'+(!canVisit(i)?'尚未解鎖':ready?'製作裝備':'材料或金幣不足')+'</button></article>';}).join('')+'</div>';
    };
  }

  try{
    const raw=balanceSourceText();
    if(raw){const saved=JSON.parse(raw);if(saved?.equipmentPowerSystem)applyBalanceConfig(saved,{persist:false});}
  }catch(e){console.warn('裝備強度設定載入失敗，使用內建設定',e);}

  dropLegacyRerollItem();normalizeAllGearIdentity();
  // Rehydrate the original bytes once all save validators and migrations exist.
  // Earlier passes must never overwrite the only complete copy of late fields.
  const candidates=[];
  try{const primary=globalThis.__EMBERWILD_BOOT_SAVE_RAW??localStorage.getItem(KEY);if(primary)candidates.push({raw:primary,label:'主要存檔'});}catch{}
  try{const backup=localStorage.getItem(BACKUP_KEY);if(backup&&!candidates.some(x=>x.raw===backup))candidates.push({raw:backup,label:'備份存檔'});}catch{}
  // Published builds install later skill and save validators before one final hydration.
  // Provisional validation here can reject a valid save or recover a backup too early.
  if(candidates.length&&(!globalThis.__EMBERWILD_BALANCE_SOURCE||globalThis.__EMBERWILD_BALANCE_READY)){
    state=null;party=null;
    // A custom form may be unavailable until its test JSON is imported; keep the primary save intact.
    for(const candidate of candidates){try{loadParty(migrateWorldSave(JSON.parse(candidate.raw)));normalizeAllGearIdentity();normalizeEquippedWearability();globalThis.__EMBERWILD_PRE_CONTROL_SAVE_RAW=candidate.raw;if(candidate.label==='備份存檔'){globalThis.__EMBERWILD_RECOVERED_BACKUP_SESSION=true;if(candidates[0]?.label==='主要存檔')globalThis.__EMBERWILD_UNREADABLE_PRIMARY_RAW=candidates[0].raw;}if(candidate.label==='備份存檔'&&(!globalThis.__EMBERWILD_BALANCE_SOURCE||globalThis.__EMBERWILD_BALANCE_READY))toast('主要存檔無法載入，已自動恢復上一份備份');break;}catch(e){state=null;party=null;console.warn(candidate.label+'最終載入失敗',e);if(candidate.label==='主要存檔'&&String(e?.message||e).startsWith('裝備類型無效：'))break;}}
  }
  saveReady=true;
  window.__EMBERWILD_EQUIPMENT_IDENTITY={schemaVersion:2,effectKeys:[...BOSS_EFFECT_KEYS],bossAffixes:()=>clone(EQUIPMENT_POWER.bossAffixes),effectText};
  if(state){save();render();}
})();
