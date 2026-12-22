/* Shared document preflight. Runtime/editor validators remain the domain authorities. */
(function(root){
 const VERSION=1,SCHEMA='emberwild-balance-v1';
 const REQUIRED=['balance','classes','supportSkills','equipmentForms','items','balanceSettings','equipmentPowerSystem','statusDefinitions','companions','passiveDefinitions','companionSettings','shopSettings','companionTokens','teamSettings','crafting'];
 const copy=x=>structuredClone(x),array=x=>Array.isArray(x)?x:[];
 function issue(path,reason,object){path=path.replace(/^\$\./,'');if(path.includes('.quests.'))reason='委託／支線：'+reason;return {system:({textStyles:'文字稀有度',skillIcons:'技能圖示',classes:'職業',companions:'夥伴',companionSettings:'夥伴',teamSettings:'隊伍',statusDefinitions:'自訂狀態',passiveDefinitions:'被動',items:'道具',equipmentPowerSystem:'裝備',equipmentForms:'裝備',balanceSettings:'平衡設定',crafting:'製作',tutorials:'教學'})[path.split('.')[0]]||(path.includes('.quests.')?'委託／支線':path.split('.')[0]),object:object?.name||object?.title||object?.id||'',field:path,reason};}
 // Each block declares the data it reads. inspect(d,{scope}) runs only the blocks a change can affect and walks only
 // the changed records; without a scope every block runs, exactly as before. The rules themselves are unchanged.
 const READS={
  preflight:[{path:'schema',shallow:true},{path:'schemaVersion',shallow:true},...REQUIRED.map(k=>({path:k,shallow:true}))],
  arrays:['classes','supportSkills','equipmentForms','items','statusDefinitions','companions','passiveDefinitions'].map(k=>({path:k,shallow:true})),
  healing:[{path:'items'},{path:'balanceSettings.drops.entries'}],
  seconds:[{path:'balanceSettings.meta'},{path:'balanceSettings.combat'},{path:'balanceSettings.rewards'},{path:'balanceSettings.monsters.catalog',fields:['id','kind','timing']},{path:'skillSystem.definitions'},{path:'statusDefinitions'},{path:'items'},{path:'companionTokens'},{path:'equipmentForms'},{path:'timeUnits'}],
  skillSystem:[{path:'skillSystem'}],
  statuses:[{path:'statusDefinitions'}],
  power:[{path:'equipmentPowerSystem.bossAffixes'}],
  drops:[{path:'balanceSettings.drops.entries'},{path:'balanceSettings.drops.pacing'},{path:'items',keys:true},{path:'balanceSettings.monsters.catalog',keys:true}],
  unlocks:[{path:'classes'},{path:'balanceSettings.quests.design.side',keys:true},{path:'balanceSettings.quests.side',keys:true},{path:'balanceSettings.quests.design',shallow:true},{path:'balanceSettings.maps.catalog',shallow:true}],
  wishingLake:[{path:'wishingLake'},{path:'items',keys:true},{path:'inventoryIcons'},{path:'companions',keys:true},{path:'balanceSettings.equipment'},{path:'balanceSettings.monsters.catalog',keys:true},{path:'balanceSettings.progression'},{path:'balanceSettings.maps.catalog',keys:true}],
  builtinItems:[{path:'items'}],
  monsterSkills:[{path:'classes'},{path:'balanceSettings.monsters.catalog',fields:['id','kind','skillAssignments']}],
  crafting:[{path:'crafting'}],
  quests:[{path:'balanceSettings.quests.design'},{path:'balanceSettings.maps.catalog',keys:true},{path:'items'}],
  tutorials:[{path:'tutorials'},{path:'story.quests',keys:true},{path:'items',keys:true}],
  story:[{path:'story'},{path:'balanceSettings.maps.catalog',keys:true},{path:'balanceSettings.monsters.catalog',keys:true},{path:'items',keys:true},{path:'skillSystem.definitions',keys:true},{path:'equipmentForms'}],
  catalogue:[{path:'inventoryIcons'},{path:'items'},{path:'shopSettings'},{path:'crafting'},{path:'companionTokens'},{path:'equipmentPowerSystem'},{path:'companions',keys:true},{path:'classes'},{path:'equipmentForms'},{path:'supportSkills'},{path:'starterPacks'},{path:'starterPackItems'},{path:'skillIcons'},{path:'balanceSettings.drops.entries'},{path:'balanceSettings.economy'},{path:'balanceSettings.equipment'},{path:'balanceSettings.maps.catalog',keys:true},{path:'balanceSettings.monsters.catalog',keys:true},{path:'balanceSettings.progression'},{path:'balanceSettings.quests'},{path:'balanceSettings.skills'}]
 };
 function inspect(d,{complete=true,scope=null,report=null}={}){
  const errors=[],add=(p,r,o)=>errors.push(issue(p,r,o));
  if(!d||typeof d!=='object'||Array.isArray(d))return [issue('$','必須為 JSON 物件')];
  // 資料以職業 id 引用職業；各系統驗證檢查的是遊戲載入後的內容（職業位置）。
  {const R=root.EmberwildClassRefs||(typeof require==='function'?require('../character/class-refs.js'):null);if(R)d=R.toRuntime(structuredClone(d));}
  const ran=[],run=(name,fn)=>{if(scope&&!scope.touches(READS[name]))return;ran.push(name);fn();};
  run('preflight',()=>{
  if(d.schema!==SCHEMA)add('schema','不支援的 schema');
  if(d.schemaVersion!==undefined&&d.schemaVersion!==VERSION)add('schemaVersion','不支援此版本；禁止自動降版');
  if(complete)for(const k of REQUIRED)if(d[k]===undefined)add(k,'缺少必要設定');
  });
  run('arrays',()=>{
  const arrays=['classes','supportSkills','equipmentForms','items','statusDefinitions','companions','passiveDefinitions'];
  for(const k of arrays)if(d[k]!==undefined&&!Array.isArray(d[k]))add(k,'必須為陣列');
  });
  run('healing',()=>{
  if(root.EmberwildHealingPotions){for(const [i,item] of array(d.items).entries())if(item.type==='healPotion'&&item.healFraction===undefined)for(const reason of root.EmberwildHealingPotions.issues(item))add('items.'+i,reason,item);for(const [i,rule] of array(d.balanceSettings?.drops?.entries).entries())for(const reason of root.EmberwildHealingPotions.dropIssues(rule))add('balanceSettings.drops.entries.'+i,reason,rule);}
  });
  const chanceKey=/^(?:chance|.*Chance|.*ChancePerLevel|healFraction|critChance)$/;
  const nonnegative=/^(?:hp|atk|def|cost|sellPrice|unitPrice|cooldown|duration|durationMinutes|periodMs|requiredLevel|power|powerPerLevel|quantity|quantityMin|quantityMax|minLevel|maxLevel|weight|hitCount|delayTurns|intervalTurns)$/;
  const enums={activation:['active','proc'],availability:['visible','locked','hidden'],kind:null};
  function entry(k,v,p,owner){
    const field=p?p+'.'+k:k;
    if(['accessToken','personalAccessToken','githubToken','privateKey','clientSecret','password'].includes(k))add(field,'認證資料不得存入平衡 JSON',owner);
    if(['__proto__','constructor','prototype'].includes(k))add(field,'禁止的物件鍵',owner);
    if(typeof v==='number'&&nonnegative.test(k)&&v<0)add(field,'不得為負值',owner);
    const chanceMax=field.startsWith('balance.affixes.poolBySlotRank.')&&k==='chance'?100:1;
    if(chanceKey.test(k)&&typeof v==='number'&&(v<0||v>chanceMax))add(field,'機率必須介於 0～'+chanceMax,owner);
    if(k==='chanceByDifficulty'&&(!Array.isArray(v)||v.length!==3||v.some(n=>!Number.isFinite(n)||n<0||n>1)))add(field,'三個難度機率必須介於 0～1',owner);
    if(k==='chanceByTier'&&(!Array.isArray(v)||v.length!==10||v.some(n=>!Number.isFinite(n)||n<0||n>100)))add(field,'十階機率必須介於 0～100',owner);
    if(enums[k]&&!enums[k].includes(v))add(field,(k==='availability'?'顯示狀態無效；':'')+'未知 enum：'+v,owner);
    walk(v,field,owner);
  }
  function ids(x,p){const seen=new Set();for(let i=0;i<x.length;i++){const row=x[i];if(row&&typeof row==='object'&&!Array.isArray(row)&&row.id!==undefined){if(!['string','number'].includes(typeof row.id)||seen.has(row.id))add(p+'.'+i+'.id','ID 無效或重複',row);seen.add(row.id);}}}
  function walk(x,p='',owner=null){
   if(typeof x==='number'){if(!Number.isFinite(x))add(p,'必須為有限數值',owner);return;}
   if(x===undefined||typeof x==='function'||typeof x==='bigint'){add(p,'不是合法 JSON 值',owner);return;}
   if(!x||typeof x!=='object')return;
   if(Array.isArray(x)){
    const seen=new Set();for(let i=0;i<x.length;i++){const row=x[i];if(row&&typeof row==='object'&&!Array.isArray(row)&&row.id!==undefined){if(!['string','number'].includes(typeof row.id)||seen.has(row.id))add(p+'.'+i+'.id','ID 無效或重複',row);seen.add(row.id);}walk(row,p+'.'+i,row?.id!==undefined?row:owner);}return;
   }
   for(const [k,v] of Object.entries(x))entry(k,v,p,owner);
  }
  // Field rules for one changed path: the nearest property entry, or the whole record for record rows.
  function walkChange(change){
   let owner=null,x=d;const rows=[];
   for(let i=0;i<change.length;i++){if(Array.isArray(x)&&x[change[i]]&&typeof x[change[i]]==='object'&&x[change[i]].id!==undefined)rows.push(i);x=x==null?undefined:x[change[i]];}
   for(let j=change.length;j>=1;j--){
    const parent=j===1?d:change.slice(0,j-1).reduce((o,k)=>o==null?undefined:o[k],d),key=change[j-1],pp=change.slice(0,j-1).join('.');
    if(parent===undefined||parent===null)continue;
    if(Array.isArray(parent)){const row=parent[key];if(row&&typeof row==='object'&&!Array.isArray(row)&&row.id!==undefined){if(j===change.length||change[j]==='id')ids(parent,pp);walk(row,change.slice(0,j).join('.'),row);return;}continue;}
    if(typeof parent==='object'){for(const i of rows)if(i<j-1){const r=change.slice(0,i+1).reduce((o,k)=>o?.[k],d);owner=r;}if(Object.prototype.hasOwnProperty.call(parent,key))entry(key,parent[key],pp,owner);return;}
   }
  }
  if(scope){const seen=new Set();for(const c of scope.changes){const k=c.join('.');if(seen.has(k))continue;seen.add(k);walkChange(c);}ran.push('field-rules('+seen.size+')');}
  else{walk(d);ran.push('field-rules');}
  run('seconds',()=>{
  if(d.balanceSettings?.meta?.combatTimingVersion&&root.EmberwildSecondsSchema){try{root.EmberwildSecondsSchema.validateImport(d);}catch(e){add('balanceSettings.combat.seconds',e.message);}}
  });
  run('skillSystem',()=>{
  if(d.skillSystem&&root.EmberwildSkillSystem){try{const sys=JSON.parse(JSON.stringify(d.skillSystem));root.EmberwildSkillSystem.validate(root.EmberwildSkillSystem.migrateLevelGates?root.EmberwildSkillSystem.migrateLevelGates(sys):sys);}catch(e){add('skillSystem',e.message);}}
  });
  // Detect destructive sanitization using the existing final status normalizer.
  // Its allowed enums are maintained by the status module, including late extensions.
  run('statuses',()=>{
  if(typeof normalizeStatusDefinition==='function')for(const [i,row] of (Array.isArray(d.statusDefinitions)?d.statusDefinitions:[]).entries()){
   const normalized=normalizeStatusDefinition(row,i);
   function unchanged(raw,value,p){if(Array.isArray(raw)&&Array.isArray(value)){if(raw.length!==value.length)add(p,'超出允許數量或含有未知 enum',row);for(let n=0;n<Math.min(raw.length,value.length);n++)unchanged(raw[n],value[n],p+'.'+n);}else if(raw&&value&&typeof raw==='object'&&typeof value==='object'){for(const k of Object.keys(raw))if(value[k]!==undefined)unchanged(raw[k],value[k],p+'.'+k);}else if(raw!==value)add(p,'非法值會被正規化改寫；請修正後再發布',row);}
   unchanged(row,normalized,'statusDefinitions.'+i);
  }
  });
  run('power',()=>{
  const livePowerKeys=root.__EMBERWILD_EQUIPMENT_IDENTITY?.effectKeys;
  if(livePowerKeys)for(const kind of ['bossAffixes'])for(const [i,row] of array(d.equipmentPowerSystem?.[kind]).entries()){
   const allowed=kind==='bossAffixes'?livePowerKeys:livePowerKeys.filter(k=>!['gearAtkPct','bossDamagePct'].includes(k));
   for(const effect of kind==='bossAffixes'?row.effects||[]:[row.effect])if(!effect||!allowed.includes(effect.key)||(effect.key==='basicElement'?!['physical','fire','ice','wind','light','shadow'].includes(effect.value):!Number.isFinite(effect.value)))add('equipmentPowerSystem.'+kind+'.'+i+'.effect','未知裝備效果或效果值型別錯誤',row);
  }
  });
  run('drops',()=>{
  const pacing=d.balanceSettings?.drops?.pacing;if(pacing!==undefined&&root.EmberwildDropPacing)for(const reason of root.EmberwildDropPacing.issues(pacing))add('balanceSettings.drops.pacing',reason);
  const monsterIds=new Set(array(d.balanceSettings?.monsters?.catalog).map(x=>x.id)),itemIds=new Set(array(d.items).map(x=>x.id));
  for(const [i,row] of array(d.balanceSettings?.drops?.entries).entries()){
   if(row.type==='item'&&!itemIds.has(row.key))add('balanceSettings.drops.entries.'+i+'.key','引用不存在的道具',row);
   if(Array.isArray(row.sources)&&row.sources.some(id=>!monsterIds.has(id)))add('balanceSettings.drops.entries.'+i+'.sources','引用不存在的怪物',row);
  }
  });
  // 套用時才會被拒絕的兩項規則：內建元素道具須保留原識別碼；怪物只能使用存在且用途相符的核心技能。
  run('builtinItems',()=>{
  if(!complete||!Array.isArray(d.items))return;
  for(const element of ['fire','ice','wind','light','shadow'])for(const type of ['imbue','ward','elementTonic']){
   const id=type+'_'+element,row=d.items.find(x=>x?.id===id);
   if(!row)add('items','缺少內建元素道具：'+id+'（遊戲程式依識別碼使用，不可刪除或改名）');
   else if(row.type!==type||row.element!==element)add('items','內建元素道具的類型與屬性不可更改：'+id,row);
  }
  });
  run('monsterSkills',()=>{
  const skills=new Map();for(const c of array(d.classes))for(const sk of array(c?.skills))if(sk?.id)skills.set(sk.id,sk);
  const allowed={normal:['shared','elite','monster'],elite:['shared','elite'],boss:['shared','boss']};
  for(const [i,row] of array(d.balanceSettings?.monsters?.catalog).entries()){
   const seen=new Set();
   for(const raw of array(row?.skillAssignments)){
    const id=typeof raw==='string'?raw:raw?.skillId,sk=skills.get(id),field='balanceSettings.monsters.catalog.'+i+'.skillAssignments';
    if(!sk)add(field,'引用不存在的核心技能：'+id,row);
    else if(seen.has(id))add(field,'技能重複：'+id,row);
    else if(!(allowed[row.kind]||[]).includes(sk.usageScope||'character'))add(field,'技能用途與怪物種類不相容：'+(sk.name||id),row);
    seen.add(id);
   }
  }
  });
  run('unlocks',()=>{
  const mapCount=d.balanceSettings?.maps?.catalog?.length;
  const side=array(d.balanceSettings?.quests?.design?.side||d.balanceSettings?.quests?.side),questIds=new Set(['tutorial',...side.map(x=>x.id)]);
  for(const [job,c] of array(d.classes).entries())for(const [i,skill] of array(c?.skills).entries()){
   const u=skill.unlockConditions;if(!u)continue;
   for(const id of array(u.quests))if(!questIds.has(id))add('classes.'+job+'.skills.'+i+'.unlockConditions.quests','引用不存在的任務：'+id,skill);
   for(const key of ['bossKills','eliteKills','bossEquipment'])for(const row of array(u[key]))if(row?.mapId!=null&&!array(d.balanceSettings?.maps?.catalog).some(m=>m?.id===row.mapId))add('classes.'+job+'.skills.'+i+'.unlockConditions.'+key,'引用不存在的地圖',skill);
  }
  });
  run('wishingLake',()=>{if(d.wishingLake!==undefined&&root.EmberwildWishingLake)for(const reason of root.EmberwildWishingLake.issues(d.wishingLake,d))errors.push(issue('wishingLake',reason));});
  run('crafting',()=>{if(d.crafting===undefined&&!complete)return;const r=d.crafting?.etherIron;if(!r||['dust','ore','quantity'].some(k=>!Number.isSafeInteger(r[k])||r[k]<1||r[k]>1e9)||Object.keys(r).some(k=>!['dust','ore','quantity'].includes(k)))add('crafting.etherIron','配方僅接受正整數的粉塵、鍛鐵及產出數量');});
  run('story',()=>{if(d.story!==undefined&&root.EmberwildStory)for(const reason of root.EmberwildStory.issues(d.story,{maps:d.balanceSettings?.maps?.catalog,monsters:d.balanceSettings?.monsters?.catalog,items:array(d.items),skills:d.skillSystem?.definitions,forms:d.equipmentForms}))errors.push(issue('story',reason));});
  run('quests',()=>{
  const Q=root.EmberwildQuestDesign,design=d.balanceSettings?.quests?.design,maps=d.balanceSettings?.maps?.catalog;if(!Q||design===undefined)return;
  let rows;try{rows=Q.issues(Q.migrate(copy(design)),{...(Array.isArray(maps)?{mapCount:maps.length,mapIds:maps.map(m=>m?.id)}:{}),...(Array.isArray(d.items)?{items:d.items}:{})});}catch(e){rows=[e.message];}
  for(const reason of rows)errors.push(issue('balanceSettings.quests.design',reason));
  });
  run('tutorials',()=>{if(d.tutorials!==undefined&&root.EmberwildTutorial)for(const reason of root.EmberwildTutorial.issues(root.EmberwildTutorial.normalize(d.tutorials),{quests:d.story?.quests,items:array(d.items)}))errors.push(issue('tutorials',reason));});
  run('catalogue',()=>{if(root.EmberwildInventoryIcons)errors.push(...root.EmberwildInventoryIcons.issues(d).map(reason=>issue('inventoryIcons',reason)));});
  if(report)report.blocks=ran;
  return errors;
 }
 function migrate(input,defaults){
  if(input&&Object.hasOwn(input,'lifeSkills')){input=copy(input);delete input.lifeSkills;} // Discard the retired root when importing older documents.
  const errors=inspect(input,{complete:input?.schemaVersion!==undefined});if(errors.length)throw Object.assign(Error(errors.map(x=>x.system+' '+x.object+' '+x.field+'：'+x.reason).join('\n')),{issues:errors});
  const d=root.EmberwildHealingPotions?root.EmberwildHealingPotions.migrate(copy(input)):copy(input);if(d.schemaVersion===undefined){if(!defaults)throw Error('舊 JSON 需要有效的遷移基準');for(const k of REQUIRED)if(d[k]===undefined)d[k]=copy(defaults[k]);d.schemaVersion=VERSION;}
  if(root.EmberwildInventoryIcons)Object.assign(d, root.EmberwildInventoryIcons.migrateDescriptions(d,{hydrate:true}));
  // 沒有任何欄位需要遷移時，內容與剛檢查過的輸入相同，不必再檢查一次。
  const full=JSON.stringify(d)===JSON.stringify(input)?[]:inspect(d);if(full.length)throw Object.assign(Error(full.map(x=>x.system+' '+x.object+' '+x.field+'：'+x.reason).join('\n')),{issues:full});return d;
 }
 function validate(input,domainValidate,defaults){const d=migrate(input,defaults);
  const typeErrors=[];
  function types(v,b,p){if(b===null||b===undefined||v===undefined)return;if(v===null){const parts=p.split('.');if(['partnerId','unitPrice','control','durationSeconds'].includes(parts.at(-1))||parts.at(-2)==='affixes')return;/* 詞綴欄位允許空位 */typeErrors.push(issue(p,'此欄位不可為 null'));return;}if(Array.isArray(b)){if(!Array.isArray(v)){typeErrors.push(issue(p,'必須為陣列'));return;}for(let i=0;i<v.length;i++)types(v[i],b[i]??b[0],p+'.'+i);return;}if(typeof b==='object'){if(!v||typeof v!=='object'||Array.isArray(v)){typeErrors.push(issue(p,'必須為物件'));return;}for(const k of Object.keys(v))types(v[k],b[k],p+'.'+k);return;}if(!/\.(key|value)$/.test(p)&&typeof v!==typeof b)typeErrors.push(issue(p,'型別必須為 '+typeof b));}
  if(defaults)types(d,defaults,'$');if(typeErrors.length)throw Object.assign(Error(typeErrors.map(x=>x.system+' '+x.object+' '+x.field+'：'+x.reason).join('\n')),{issues:typeErrors});
if(domainValidate){try{domainValidate(copy(d));}catch(e){throw Object.assign(Error(e.message),{issues:e.issues||[issue('domain',e.message)]});}}return d;}
 const api={READS,balanceModulesVersion:1,tutorialsVersion:1,textOverridesVersion:1,combatTimingVersion:1,independentActionsVersion:1,continuousExplorationVersion:1,wishingLakeVersion:1,healingPotionVersion:1,attributeGemsVersion:1,storyEquipmentLessonsVersion:1,skillSystemVersion:1,questEncountersVersion:1,consumableClockVersion:1,equipmentAcquisitionVersion:1,storyVersion:1,starterMailVersion:1,monsterDesignVersion:1,iconColorTemplatesVersion:1,inventoryIconsVersion:2,VERSION,SCHEMA,REQUIRED,copy,inspect,migrate,validate,itemDetailsVersion:2,craftingVersion:1};root.EmberwildBalanceDocument=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
