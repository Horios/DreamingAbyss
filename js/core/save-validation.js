'use strict';
// Extracted from core-game.js without changing exported globals or validation rules.
// v0.215 general equipment slimming: saved gear refers to its form by index. Old weapons/armors whose form was removed,
// and weapons whose index moved, are pointed at the kept template of the same class, slot and weapon type. Index 1 of
// the warrior and mage weapons is ambiguous (old 穿甲槍／霜紋杖 or the new axe／grimoire), so it is told apart by the
// stored weaponType. Armor follows its class group (the priest group uses 布袍); armor a member is wearing moves to the
// armor of that member's class when the group's armor no longer fits it. Repeated runs leave migrated gear unchanged.
// Runs only when the loaded catalogue is the slim one; target indexes are looked up by form id.
const REMOVED_CRAFT_MATERIALS=new Set(['紅色草','藍色草','紅色草泥','小蟲','清水','藥水瓶']);
const SLIM_REMOVED_FORM_IDS=new Set(['job0-slot0-form1','job0-slot1-form1','job1-slot0-form1','job1-slot1-form1','job2-slot0-form2','job2-slot1-form1','job3-slot0-form1','job3-slot0-form2','job3-slot1-form0','job3-slot1-form1']);
const SLIM_ARMOR_BY_CLASS=['job0-slot1-form0','job1-slot1-form0','job2-slot1-form0','job1-slot1-form0'];
function slimFormRef(id){if(typeof ITEM_FORMS==='undefined')return null;for(let group=0;group<ITEM_FORMS.length;group++)for(let slot=0;slot<(ITEM_FORMS[group]||[]).length;slot++){const index=(ITEM_FORMS[group][slot]||[]).findIndex(f=>f?.id===id);if(index>=0)return {group,slot,index,form:ITEM_FORMS[group][slot][index]};}return null;}
function slimEquipmentTarget(g,wearerJob){
 if(!g||typeof g!=='object'||g.boss!==undefined||g.tokenId!==undefined||g.devWeaponTypeOverride||!Number.isInteger(g.form)||!Number.isInteger(g.slot))return null;
 const group=Number.isInteger(g.formJob)?g.formJob:Number(g.job);
 // v0.323: 凝膠護甲 (shared group 4, armor slot) was removed; old copies become the wearer's class armor.
 if(group===4&&g.slot===1&&g.form===0&&!(typeof ITEM_FORMS!=='undefined'&&ITEM_FORMS[4]?.[1]?.[0]))return SLIM_ARMOR_BY_CLASS[Number.isInteger(wearerJob)?wearerJob:Number(g.job)]||SLIM_ARMOR_BY_CLASS[0];
 if(!Number.isInteger(group)||group<0||group>3)return null;
 // Only gear whose stored index no longer names a template (or names a different template than the one it was made from)
 // is moved; templates added later at new indexes are left alone.
 const current=typeof ITEM_FORMS!=='undefined'?ITEM_FORMS[group]?.[g.slot]?.[g.form]:null;
 if(g.slot===1){
  if(!current)return SLIM_ARMOR_BY_CLASS[group];
  const jobs=Array.isArray(current.wearableJobs)?current.wearableJobs:null;
  return Number.isInteger(wearerJob)&&jobs&&!jobs.includes(wearerJob)?SLIM_ARMOR_BY_CLASS[wearerJob]||null:null;
 }
 if(g.slot!==0)return null;
 if(current){
  // Index 1 of the warrior and mage weapons was 穿甲槍／霜紋杖 before v0.215 and is the axe／水晶球 now.
  if((group===0||group===1)&&g.form===1&&g.weaponType!==current.weaponType)return group===0?'job0-slot0-form0':'job1-slot0-form0';
  return null;
 }
 if(group===0)return g.form===2?'job0-slot0-form2':'job0-slot0-form0';
 if(group===1)return g.form===2?'job1-slot0-form2':'job1-slot0-form0';
 if(group===2)return 'job2-slot0-form0';
 return 'job3-slot0-form0';
}
function migrateSlimEquipmentForms(list,{wearerJob=null,worn=null}={}){
 if(!Array.isArray(list)||typeof ITEM_FORMS==='undefined')return list;
 const forms=ITEM_FORMS.flat(2);if(forms.some(f=>SLIM_REMOVED_FORM_IDS.has(f?.id))||!forms.some(f=>f?.id==='job0-slot0-form2'))return list;
 const wornIds=new Set(Array.isArray(worn)?worn.filter(Boolean):[]);
 for(const g of list){
  const id=slimEquipmentTarget(g,wornIds.has(g?.id)?wearerJob:null);if(!id)continue;
  const ref=slimFormRef(id);if(!ref)continue;
  if(g.formJob===ref.group&&g.form===ref.index)continue;
  g.formJob=ref.group;g.form=ref.index;
  if(ref.slot===0&&ref.form.weaponType)g.weaponType=ref.form.weaponType;
 }
 return list;
}
globalThis.migrateSlimEquipmentForms=migrateSlimEquipmentForms;
// The armor template a class wears in the slim catalogue ({group,index}), or null when another catalogue is loaded.
globalThis.slimArmorFor=function(job){
 if(typeof ITEM_FORMS==='undefined')return null;const forms=ITEM_FORMS.flat(2);if(forms.some(f=>SLIM_REMOVED_FORM_IDS.has(f?.id)))return null;
 const ref=slimFormRef(SLIM_ARMOR_BY_CLASS[job]);return ref?{group:ref.group,index:ref.index}:null;
};
function migrateLegacyEquipmentSlotsInSave(s){
 if(!s||!Array.isArray(s.bag))return s;
 migrateSlimEquipmentForms(s.bag,{wearerJob:Number.isInteger(s.job)?s.job:null,worn:s.equipped});
 const movedToAccessory=new Set();
 for(const g of s.bag){
  if(g?.boss!==undefined){
    // BOSS equipment has its own fixed identity/profile and must not retain the
    // random base-form metadata produced by gear() before it becomes boss gear.
    const expectedSlot=bossEquipmentSlot(g.boss);
    if(Number.isInteger(expectedSlot)&&g.slot!==expectedSlot){g.slot=expectedSlot;movedToAccessory.add(g.id);}
    delete g.form;
    delete g.formJob;
    delete g.weaponType;
    continue;
  }
  if(g?.slot!==2||!Number.isInteger(g.form)||g.form<1)continue;
  // Older saves used one mixed third equipment slot. After it was split into
  // off-hand + accessories, form 0 stayed in slot 2 and form 1+ moved to slot 3.
  // Some transitional saves already had formJob, so the old migration's
  // "formJob is undefined" check missed them.
  if(itemForm(g))continue;
  const candidate={...g,slot:3,form:g.form-1};
  if(itemForm(candidate)){g.slot=3;g.form=candidate.form;movedToAccessory.add(g.id);}
 }
 if(!Array.isArray(s.equipped))return s;
 if(s.equipped.length===3){
  const oldEquipped=[...s.equipped];
  s.equipped=[oldEquipped[0]??null,oldEquipped[1]??null,null,null,null];
  const oldThird=oldEquipped[2];
  if(oldThird!==null&&oldThird!==undefined){
   const gear=s.bag.find(g=>g.id===oldThird),positions=gearEquipPositions(gear);
   if(positions.length)s.equipped[positions[0]]=oldThird;
  }
  return s;
 }
 if(s.equipped.length===5&&movedToAccessory.size){
  for(let position=0;position<s.equipped.length;position++){
   const id=s.equipped[position];
   if(!movedToAccessory.has(id))continue;
   const gear=s.bag.find(g=>g.id===id),positions=gearEquipPositions(gear);
   if(positions.includes(position))continue;
   s.equipped[position]=null;
   const target=positions.find(p=>s.equipped[p]===null||s.equipped[p]===undefined);
   if(target!==undefined)s.equipped[target]=id;
  }
 }
 return s;
}
// Validate a private copy; migrations never modify an untrusted caller object.
function validateSave(input,{companion=false}={}) {
  const fail=message=>{throw Error(message);};
  const int=(v,min=0,max=1e12)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
  const num=(v,min=0,max=1e12)=>Number.isFinite(v)&&v>=min&&v<=max;
  const array=(v,n)=>Array.isArray(v)&&v.length===n;
  const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  if(!object(input)||![1,2].includes(input.version))fail('存檔版本不符');
  const s=migrateLegacyEquipmentSlotsInSave(JSON.parse(JSON.stringify(input))),legacy=s.version===1;
  if(s.materials&&typeof s.materials==='object')for(const key of REMOVED_CRAFT_MATERIALS)delete s.materials[key];
  if(Array.isArray(s.gems)&&s.gems.length===3){s.gems=[...s.gems,...Array(GEMS.length-3).fill(0)];if(Array.isArray(s.sockets))s.sockets=s.sockets.map((v,i)=>v===1&&CLASSES[s.job]?.skills?.[i]?.[1]==='proc'?2:v===2&&CLASSES[s.job]?.skills?.[i]?.[1]==='active'?3:v);}
  delete s.sp;delete s.ap;delete s.stats;
  // v0.161 removed character levels. A save that still has one keeps the maps that level could enter (mapAccess);
  // the old level and XP themselves are dropped.
  if(s.lv!==undefined||s.xp!==undefined||s.xpFraction!==undefined){if(Number.isInteger(s.lv)&&s.lv>=1){if(s.mapAccess===undefined)s.mapAccess=legacyLevelMapAccess(s.lv,!!s.won);s.legacyLevel=Math.min(999,s.lv);}delete s.lv;delete s.xp;delete s.xpFraction;}
  // legacyLevel only lives until the party loader turns it into party.legacySkillLevel (level-removal.js).
  if(s.legacyLevel!==undefined&&!int(s.legacyLevel,1,999))delete s.legacyLevel;
  if(s.mapAccess!==undefined&&(!Array.isArray(s.mapAccess)||s.mapAccess.length>MAPS.length||s.mapAccess.some(i=>!int(i,0,MAPS.length-1))||new Set(s.mapAccess).size!==s.mapAccess.length))fail('地圖開放紀錄無效');
  if(!int(s.job,0,3)||!int(s.map,0,MAPS.length-1))fail('角色或地圖無效');
  if(s.companionMastery!==undefined){if(s.companionLevel===undefined)s.companionLevel=s.companionMastery;delete s.companionMastery;}
  delete s.mastery;
  if(s.companionLevel!==undefined&&(!object(s.companionLevel)||!int(s.companionLevel.xp,0,1e12)||Object.keys(s.companionLevel).some(k=>k!=='xp')))fail('夥伴人物經驗資料無效');
  if(s.avatarId!==undefined&&s.avatarId!==null&&s.avatarId!==''&&!['guardian','mage','ranger','healer','wanderer','phoenix','guardian-f','mage-f','ranger-f','healer-f','veteran','erin'].includes(s.avatarId))fail('角色圖示無效');
  for(const k of ['gold','ore','dust','totalKills','repeat','potions'])if(!int(s[k]))fail('資源數值無效');
  for(const k of ['hp','shield'])if(!num(s[k]))fail('生命資料無效');
  const skillCount=CLASSES[s.job].skills.length,MAX_SAVE_SKILLS=64;
  // Boot-time validation runs before some late modules append their built-in skills.
  // Preserve a bounded trailing skill/socket segment here and validate it again after
  // those modules are installed; otherwise a save written by the same build cannot reload.
  if(Array.isArray(s.skills)&&s.skills.length<skillCount)while(s.skills.length<skillCount)s.skills.push(0);
  if(Array.isArray(s.sockets)&&s.sockets.length<skillCount)while(s.sockets.length<skillCount)s.sockets.push(null);
  if(!Array.isArray(s.skills)||s.skills.length<skillCount||s.skills.length>MAX_SAVE_SKILLS||!s.skills.every(v=>int(v,0,RULES.skillMax)))fail('技能陣列無效');
  if(!array(s.gems,GEMS.length)||!s.gems.every(v=>int(v,0,1e9)))fail('寶石陣列無效');
  for(const k of ['advanced','won','autoPotion'])if(typeof s[k]!=='boolean')fail('角色狀態無效');
  if(!int(s.tutorial,0,3))fail('角色進度無效');
  for(let i=0;i<skillCount;i++)if(!companion&&s.skills[i]>0&&skillRequiresAdvanced(CLASSES[s.job].skills[i],i)&&!s.advanced)fail('尚未解鎖的技能');
  if(!array(s.active,(s.skillLoadout||companion)?globalThis.__EMBERWILD_SKILLS?.slotCounts(s).active??2:2)||!s.active.every(i=>i===null||int(i,0,s.skills.length-1)&&(i>=skillCount||s.skills[i]>0&&CLASSES[s.job].skills[i][1]==='active'))||new Set(s.active.filter(i=>i!==null)).size!==s.active.filter(i=>i!==null).length)fail('主動槽無效');
  // Unknown trailing active slots belong to late-installed skills. Do not expose them
  // to early renderers; the original boot bytes are rehydrated after those skills exist.
  if(s.active.some(i=>i!==null&&i>=skillCount))s.active=s.active.map(i=>i!==null&&i>=skillCount?null:i);
  if(!Array.isArray(s.sockets)||s.sockets.length!==s.skills.length||s.sockets.length>MAX_SAVE_SKILLS||!s.sockets.every((v,i)=>v===null||int(v,0,GEMS.length-1)&&s.skills[i]>0))fail('寶石插槽無效');
  if(!Array.isArray(s.bag)||s.bag.length>EmberwildGearInventory.SAVE_LIMIT)fail('背包無效');
  for(const g of s.bag)if(g?.acquiredAt!==undefined&&(!Number.isSafeInteger(g.acquiredAt)||g.acquiredAt<0))fail('裝備取得時間無效');
  const ids=new Set();
  for(const g of s.bag) {
    // v0.266: equipment has no tier, strength grade or stored base; gear past the +N cap is lowered to it.
    if(object(g)&&g.slot!==4){delete g.tier;delete g.powerTier;delete g.baseSnapshot;delete g.baseRuleVersion;}
    if(object(g)&&Number.isInteger(g.plus)&&g.plus>RULES.enhanceMax)g.plus=RULES.enhanceMax;
    if(EmberwildTokens.isToken(g)){EmberwildTokens.validateItem(g,RULES.enhanceMax);if(ids.has(g.id))fail('信物 ID 重複');ids.add(g.id);continue;}
    // Types 16/17/18 are persisted by later gameplay modules, so boot-time validation must accept them before those modules execute.
    if(!object(g)||typeof g.id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(g.id)||ids.has(g.id)||typeof g.name!=='string'||g.name.length>80||/[<>]/.test(g.name)||!int(g.slot,0,3)||!int(g.rar,0,3)||!int(g.plus,0,RULES.enhanceMax)||!Array.isArray(g.affix)||g.affix.length>2)fail('裝備資料無效');
    ids.add(g.id);
    if(g.equipmentLevel!==undefined&&!int(g.equipmentLevel,1,RULES.maxLevel))fail('裝備等級無效');
    if(g.goddessBlessing!==undefined&&g.goddessBlessing!=='wilderness')fail('裝備女神恩賜資料無效');
    for(const key of ['canEnhance','canReroll'])if(g[key]!==undefined&&typeof g[key]!=='boolean')fail('裝備培養設定無效');
    if(g.equipmentSource!==undefined&&g.equipmentSource!=='shop')fail('裝備取得來源無效');
    if(g.rerolled!==undefined&&typeof g.rerolled!=='boolean')fail('洗鍊紀錄無效');
    if(g.affixLock!==undefined&&(!int(g.affixLock,0,1)||g.affixLock>=g.affix.length))fail('潛能鎖定資料無效');
    if(!legacy&&!int(g.job,0,3))fail('裝備職業無效');
    if(g.boss!==undefined&&!int(g.boss,0,5))fail('首領裝備無效');
    if(g.difficulty!==undefined&&!int(g.difficulty,0,2))fail('裝備難度無效');
    if(g.region!==undefined&&(!int(g.region,0,MAPS.length-1)||g.region===6||g.boss===undefined||regionFamily(g.region)!==g.boss||(g.tier!==undefined&&regionTier(g.region)!==g.tier)))fail('裝備來源無效');
    for(const a of g.affix)if(!object(a)||!int(a.type,0,legacy?3:18)||!num(a.value,0,RULES.affixMax)||!legacy&&!int(a.rank,0,3)||[4,5].includes(a.type)&&!int(a.skill,0,MAX_SAVE_SKILLS-1)||[12,14].includes(a.type)&&!['fire','ice','wind','light','shadow'].includes(a.element)||a.type===13&&!['beast','plant','undead','construct','demon','spirit'].includes(a.race))fail('詞條資料無效');
  }
  if(!array(s.equipped,5)||new Set(s.equipped.filter(Boolean)).size!==s.equipped.filter(Boolean).length||!s.equipped.every((id,i)=>id===null||s.bag.some(g=>g.id===id&&gearEquipPositions(g).includes(i)&&(legacy||gearWearableJobs(g).includes(s.job)))))fail('穿戴資料無效');
  for(const k of ['materials','kills'])if(!object(s[k])||Object.entries(s[k]).some(([key,n])=>key.length>80||/[<>]/.test(key)||['__proto__','constructor','prototype'].includes(key)||!int(n,0,1e9)))fail('素材資料無效');
  for(const k of ['claimed','discovered'])if(!Array.isArray(s[k])||s[k].length>200||!s[k].every(v=>typeof v==='string'&&v.length<100))fail('圖鑑資料無效');
  // A v1 save has no commission board; ignore unknown extension fields.
  if(legacy)delete s.board;
  migrate(s);
  const b=s.board,questIds=new Set();
  if(b?.dailyVersion===1&&Array.isArray(b.tasks)){const kept=b.tasks.filter(q=>!REMOVED_CRAFT_MATERIALS.has(q?.mat));if(kept.length!==b.tasks.length){b.tasks=kept;if(!kept.length)b.designVersion=1;}}
  if(!object(b)||!int(b.next,0,8.64e15)||!int(b.serial)||!Array.isArray(b.tasks)||b.tasks.length>12||!EmberwildCommissions.validBoard(b))fail('委託看板無效');
  for(const q of b.tasks) {
    if(q.designVersion===1){
      if(!object(q)||typeof q.id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(q.id)||questIds.has(q.id)||!int(q.map,0,MAPS.length-1)||q.map===6||!EmberwildQuestDesign.validSnapshot(q))fail('委託設計內容無效');
      questIds.add(q.id);continue;
    }
    if(!object(q)||typeof q.id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(q.id)||questIds.has(q.id)||!int(q.map,0,MAPS.length-1)||q.map===6||!EmberwildCommissions.validSource(q,MAPS)||!int(q.n,1,100)||!['gear','gem'].includes(q.kind)||!int(q.gem,0,GEM_KINDS-1)||!int(q.slot,0,3)||![2,3].includes(q.rar)||typeof q.done!=='boolean')fail('委託內容無效');
    questIds.add(q.id);
  }
  if(!int(s.difficulty,0,2)||!array(s.modeClears,3)||!s.modeClears.every(v=>int(v)))fail('難度資料無效');
  if(!solo.canVisit(s.map,s))fail('尚未解鎖此區域');
  return s;
}
