/* Stable skill IDs are authoritative. Positional rows are generated adapters for
   the existing effect engine and legacy affixes, never a second skill catalog. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.EmberwildSkillSystem=api;})(globalThis,()=>{
  'use strict';
  const VERSION=1,copy=x=>JSON.parse(JSON.stringify(x));
  const types=['active','proc','support','passive'],sources=['class','quest','equipment','advanced','companion'];
  const emptyConditions=()=>({characterLevel:0,quests:[],materials:[],bossKills:[],eliteKills:[],bossEquipment:[]});
  const integer=(v,min=0,max=1e12)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
  const finite=(v,min=0,max=1e9)=>Number.isFinite(v)&&v>=min&&v<=max;
  const safe=v=>typeof v==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(v)&&!['constructor','prototype','__proto__'].includes(v);
  const adapters=sk=>sk.adapters||[sk.adapter],adapterFor=(sk,job)=>adapters(sk).find(a=>a.job===job)||sk.adapter;
  function fromLegacy(d){
    const definitions=[];
    d.classes.forEach((c,job)=>{
      c.skills.forEach((sk,index)=>definitions.push({...copy(sk),id:sk.id||`job${job}-core${index}`,type:sk.activation,jobs:[job],adapter:{job,index,kind:'core'},sources:[{type:sk.partnerId!=null?'companion':sk.requiresAdvanced||index===4||index===5?'advanced':index===1?'quest':'equipment',...(sk.partnerId!=null?{companionId:sk.partnerId}:{})}]}));
      (d.supportSkills[job]||[]).forEach((sk,index)=>definitions.push({...copy(sk),id:sk.id||`job${job}-support${index}`,type:'support',jobs:[job],adapter:{job,index,kind:'support'},sources:[{type:sk.partnerId!=null?'companion':index>=2?'advanced':index===0?'quest':'equipment',...(sk.partnerId!=null?{companionId:sk.partnerId}:{})}]}));
    });
    for(const [index,sk] of (d.passiveDefinitions||[]).entries()){const j=d.companions.find(p=>p.id===sk.partnerId)?.job??0;definitions.push({...copy(sk),id:sk.id,type:'passive',jobs:sk.partnerId!=null?[j]:[0,1,2,3],adapter:{job:j,index,kind:'passive'},sources:[{type:sk.partnerId!=null?'companion':'quest',...(sk.partnerId!=null?{companionId:sk.partnerId}:{})}]});}
    const classRules=d.classes.map((_,job)=>({job,description:['堅守前線，以嘲諷與減傷保護隊伍。','以群體魔法清理敵群，兼具控制能力。','專注單體射擊，以連射與狙擊擊倒目標。','以聖光攻擊，透過治療與持續恢復支援隊伍。'][job],initial:[],advanced:[],slots:{first:{active:3,proc:1,support:1},advanced:{active:3,proc:2,support:2}}}));
    const names=[['嘲諷','減傷','重擊'],['火球術','詛咒','火球'],['連射','狙擊','繩索陷阱'],['聖光','治療','癒合']];
    const descriptions=[['使敵人優先攻擊自己。','降低自身承受的傷害。','對單一敵人造成強力傷害。'],['投擲爆裂火球攻擊最多 3 名敵人：主目標 200%，其他目標 170%。','詛咒攻擊力最高的敵人 10 秒：受到傷害 +20%、造成傷害 −20%。','以高倍率火球攻擊敵方群體，冷卻較長。'],['連續射擊同一敵人，穩定造成傷害。','瞄準單一敵人，造成高倍率爆發傷害。','布設繩索陷阱，降低敵方行動速度。'],['以聖光對單一敵人造成傷害。','恢復生命比例最低的一名存活隊友。','使全隊持續恢復生命。']];
    const templates=[
      [{effect:'tauntRage',systemEffect:'taunt',power:0,cooldown:6,duration:3,target:'enemies',maxTargets:99},{effect:'shield',systemEffect:'guard',power:.3,cooldown:6,duration:3,target:'self'},{effect:'damage',power:2.4,cooldown:3,target:'enemy'}],
      [{effect:'damage',power:2,secondaryPowerRatio:.85,cooldown:3,target:'enemies',maxTargets:3},{effect:'damage',systemEffect:'curse',power:.2,cooldown:7,duration:10,target:'enemy'},{effect:'damage',power:3.8,cooldown:7,target:'enemies',maxTargets:3}],
      [{effect:'damage',power:1.2,cooldown:3,hitCount:2,target:'enemy'},{effect:'damage',power:4,cooldown:7,target:'enemy'},{effect:'damage',systemEffect:'slow',power:.25,cooldown:7,duration:3,target:'enemies',maxTargets:3}],
      [{effect:'damage',power:2.8,cooldown:3,target:'enemy'},{effect:'heal',power:1.8,cooldown:4,target:'weakest'},{effect:'heal',systemEffect:'regen',power:.025,cooldown:8,duration:4,target:'allies'}]
    ];
    for(let job=0;job<4;job++)for(let n=0;n<3;n++){
      const id=`class${job}-initial${n}`,index=d.classes[job].skills.length+n,t=templates[job][n];
      const sk={id,name:names[job][n],description:descriptions[job][n],type:'active',activation:'active',jobs:[job],adapter:{job,index,kind:'core'},sources:[{type:'class',level:[1,3,5][n]}],usageScope:'character',partnerId:null,requiredLevel:[1,3,5][n],requiresAdvanced:false,weaponTypes:[],unlockConditions:emptyConditions(),iconType:'auto',powerPerLevel:0,element:job===1?'fire':job===3?'light':'physical',maxTargets:1,hitCount:1,baseCritRate:0,baseCritDamage:1.5,defensePenetration:0,defenseIgnore:0,commonEffectKeys:['target'],targetLimit:true,...t};
      if(!sk.systemEffect&&sk.hitCount>1)sk.commonEffectKeys.push('hitCount');
      definitions.push(sk);classRules[job].initial.push({skillId:id,level:sk.requiredLevel});
    }
    for(const sk of definitions)if(sk.sources.some(s=>s.type==='advanced'))classRules[sk.jobs[0]].advanced.push({skillId:sk.id,level:Math.max(15,sk.requiredLevel??sk.level??1)});
    const gems=[['atk','ratio',[.03,.05,.08]],['speedPct','percent',[1,2,3]],['crit','ratio',[.01,.02,.03]],['hp','flat',[10,20,30]],['def','flat',[1,2,3]]].map(([stat,unit,values],kind)=>({kind:(globalThis.EmberwildGemIds||require('../items/gem-ids.js')).KIND_IDS[kind],base:{stat,unit,values}})); // index-ok: 依種類順序建立預設
    return addClearingSkills({version:VERSION,definitions,classRules,equipment:{formRules:[],socketBands:[{minLevel:1,maxLevel:10,weights:[.7,.3,0,0]},{minLevel:11,maxLevel:20,weights:[.35,.5,.15,0]},{minLevel:21,maxLevel:999,weights:[.1,.35,.35,.2]}],sourceRules:[{source:'starter',weights:[1,0,0,0]},{source:'boss',weights:[0,.3,.4,.3]}]},gems},d);
  }
  function clearingStatus(){return {"id":"holy-prison-mark","name":"神聖光牢","tags":[],"polarity":"debuff","duration":99,"permanent":true,"durationClock":"target","stackable":true,"uses":1,"removeOnTrigger":true,"modifiers":[],"triggers":[{"event":"targetTurnEnd","effect":"damage","power":0.5,"target":"enemies","element":"light","allowDeathChain":true,"chainMultiplier":1},{"event":"targetDeath","effect":"damage","power":0.3,"target":"enemies","element":"light","allowDeathChain":true,"chainMultiplier":1}]};}
  function addClearingSkills(s,d){
    d.statusDefinitions??=[];if(!d.statusDefinitions.some(x=>x.id==='holy-prison-mark'))d.statusDefinitions.push(clearingStatus());
    const names=['順勢斬','魔力循環','箭雨','神聖光牢'],ids=['warrior-cleave-chain','mage-mana-cycle','archer-arrow-rain','priest-holy-prison'];
    const descriptions=['普攻或技能擊殺後，以 80% 攻擊追擊目前生命最低敵人；擊殺可連續追擊，最多 3 次。常駐生效、不占槽。','敵人死亡事件群組使自身所有技能冷卻減少 1 回合；獨立冷卻 2 個自身回合。常駐生效、不占槽。','對所有存活敵人各造成 130% 攻擊力的物理傷害。','對最多 3 名敵人施加可疊加的永久光牢；敵人回合結束（含受控）引爆 50%，死亡引爆 30% 光屬性全體傷害；每個標記僅引爆一次，死亡可連鎖。'];
    for(let job=0;job<4;job++){
      if(s.definitions.some(x=>x.id===ids[job]))continue;
      const passive=job<2,kind=passive?'passive':'core',legacyIndex=(passive?d.passiveDefinitions||[]:d.classes[job].skills).findIndex(x=>x.id===ids[job]),index=legacyIndex>=0?legacyIndex:passive?Math.max(d.passiveDefinitions?.length||0,...s.definitions.filter(x=>x.adapter.kind==='passive').map(x=>x.adapter.index+1)):Math.max(d.classes[job].skills.length,...s.definitions.flatMap(adapters).filter(x=>x.kind==='core'&&x.job===job).map(x=>x.index+1));
      const sk={id:ids[job],name:names[job],description:descriptions[job],type:passive?'passive':'active',...(passive?{}:{activation:'active'}),jobs:[job],adapter:{job,index,kind},sources:[{type:'class',level:3}],usageScope:'character',partnerId:null,requiredLevel:3,requiresAdvanced:false,weaponTypes:[],unlockConditions:emptyConditions(),iconType:'auto',powerPerLevel:0,power:job===2?1.3:0,cooldown:passive?0:3,element:job===3?'light':'physical',target:passive?'self':'enemies',maxTargets:job===3?3:99,hitCount:1,baseCritRate:0,baseCritDamage:1.5,defensePenetration:0,defenseIgnore:0,effect:job===3?'applyStatus':'damage'};
      if(passive)Object.assign(sk,{kind:'buff',effects:[],eventPassive:job===0?{event:'kill',power:.8,maxAttacks:3}:{event:'enemyDeath',reduction:1,cooldown:2}});
      else if(job===2)Object.assign(sk,{commonEffectKeys:['target'],targetLimit:false});
      else Object.assign(sk,{statusId:'holy-prison-mark',statusTarget:'enemies',statusMaxTargets:3});
      // A document still on the 0-based gates of v0.161–v0.256 gets the 0-based values (LV3 -> 2); migrateLevelGates converts them.
      if(s.masteryGateVersion===1&&s.levelGateVersion!==LEVEL_GATE_VERSION){sk.requiredLevel=2;sk.sources=[{type:'class',masteryLevel:2}];s.definitions.push(sk);s.classRules.find(r=>r.job===job).initial.push({skillId:sk.id,masteryLevel:2});continue;}
      s.definitions.push(sk);s.classRules.find(r=>r.job===job).initial.push({skillId:sk.id,level:3});
    }
    s.clearingSkillsVersion=1;return s;
  }
  function validate(s){
    const fail=m=>{throw Error('技能系統：'+m);};
    if(!s||s.version!==VERSION||!Array.isArray(s.definitions)||s.definitions.length>1024||!Array.isArray(s.classRules)||s.classRules.length!==4)fail('版本或技能資料庫無效');
    const ids=new Map(),positions=new Set();
    for(const sk of s.definitions){
      const a=sk.adapter;
      if(sk.adapters&&(!Array.isArray(sk.adapters)||!sk.adapters.length)||sk.type!=='passive'&&sk.jobs.some(j=>!adapters(sk).some(a=>a.job===j&&a.kind===sk.adapter.kind)))fail('技能職業與引擎對照不符：'+sk.id);
      for(const b of adapters(sk)){if(!integer(b.job,0,3)||!sk.jobs.includes(b.job)||!integer(b.index,0,b.kind==='passive'?511:63)||!['core','support','passive'].includes(b.kind)||positions.has(`${b.job}:${b.kind}:${b.index}`))fail('技能引擎對照重複或無效：'+sk.id);positions.add(`${b.job}:${b.kind}:${b.index}`);}
      if(!safe(sk.id)||ids.has(sk.id)||typeof sk.name!=='string'||!sk.name.trim()||sk.name.length>80||!types.includes(sk.type)||!Array.isArray(sk.jobs)||!sk.jobs.length||sk.jobs.some(j=>!integer(j,0,3))||!Array.isArray(sk.sources)||sk.sources.some(x=>!sources.includes(x.type))||typeof sk.disabled!=='undefined'&&typeof sk.disabled!=='boolean')fail('技能 ID、名稱、類型或來源無效：'+sk.id);
      if(!a||!integer(a.job,0,3)||!integer(a.index,0,a.kind==='passive'?511:63)||!['core','support','passive'].includes(a.kind))fail('技能引擎對照重複或無效：'+sk.id);
      if(sk.type==='support'&&a.kind!=='support'||['active','proc'].includes(sk.type)&&a.kind!=='core')fail('技能類型與引擎對照不符：'+sk.id);
      for(const key of ['power','cooldown','duration','requiredLevel','procBaseChance','baseCritRate','defenseIgnore'])if(sk[key]!==undefined&&!finite(sk[key],0,key.includes('Chance')||['baseCritRate','defenseIgnore'].includes(key)?1:1e9))fail('技能數值無效：'+sk.id+' '+key);
      if(sk.eventPassive){const e=sk.eventPassive;if(sk.type!=='passive'||!['kill','enemyDeath'].includes(e.event)||e.event==='kill'&&(!finite(e.power,0,100)||!integer(e.maxAttacks,1,99))||e.event==='enemyDeath'&&(!integer(e.reduction,0,99)||!integer(e.cooldown,0,99)))fail('事件型被動設定無效：'+sk.id);}
      if(sk.systemEffect!==undefined&&!['taunt','guard','slow','regen','haste','bind','poison','blind','partyShield','curse'].includes(sk.systemEffect))fail('未知特殊效果：'+sk.id);
      if(sk.systemEffect&&(!integer(sk.duration,1,999)||!finite(sk.power,0,1)))fail('特殊效果持續時間或倍率無效：'+sk.id);
      // v0.196: 'haste' grants attack speed percent points (18 = +18%); power is not read for it.
      if(sk.systemEffect==='haste'&&(typeof sk.speedPct!=='number'||!Number.isFinite(sk.speedPct)||sk.speedPct<=0||sk.speedPct>1000))fail('速度加成必須是 0～1000 的百分點：'+sk.id);
      if(sk.systemEffect!=='haste'&&sk.speedPct!==undefined)fail('只有速度技能可以設定 speedPct：'+sk.id);
      for(const src of sk.sources)if(src.masteryLevel!==undefined||src.level!==undefined&&!integer(src.level,0,101))fail('技能取得人物等級無效：'+sk.id);
      if(sk.unlockConditions!==undefined&&(sk.unlockConditions.classMasteryLevel!==undefined||sk.unlockConditions.characterLevel!==undefined&&!integer(sk.unlockConditions.characterLevel,0,101)))fail('技能解鎖人物等級無效：'+sk.id);
      for(const key of ['mastery','requiredMastery','requiredMasteryLevel'])if(sk[key]!==undefined)fail('技能含有已移除的欄位：'+sk.id+' '+key);
      ids.set(sk.id,sk);positions.add(`${a.job}:${a.kind}:${a.index}`);
    }
    const classJobs=new Set();
    for(const rule of s.classRules){
      if(!integer(rule.job,0,3)||classJobs.has(rule.job))fail('職業設定重複');classJobs.add(rule.job);
      for(const k of ['initial','advanced']){if(!Array.isArray(rule[k]))fail('職業技能清單無效');for(const row of rule[k])if(!ids.has(row.skillId)||!ids.get(row.skillId).jobs.includes(rule.job)||row.masteryLevel!==undefined||!integer(row.level,0,101))fail('職業引用不存在或人物等級無效：'+row.skillId);}
      for(const stage of ['first','advanced'])for(const type of ['active','proc','support'])if(!integer(rule.slots?.[stage]?.[type],0,type==='active'?3:2))fail('職業槽位超出上限');
      // Skill tree (v0.161): optional prerequisites (skills of the same class tree) and display position per node.
      const nodes=[...rule.initial,...rule.advanced],inTree=new Set(nodes.map(r=>r.skillId));
      if(inTree.size!==nodes.length)fail('同一技能在職業技能樹出現多次：'+rule.job);
      for(const row of nodes){
        if(row.prerequisites!==undefined&&(!Array.isArray(row.prerequisites)||row.prerequisites.length>8||new Set(row.prerequisites).size!==row.prerequisites.length||row.prerequisites.some(id=>id===row.skillId||!inTree.has(id))))fail('技能樹前置技能無效：'+row.skillId);
        if(row.position!==undefined&&(!row.position||typeof row.position!=='object'||!integer(row.position.col,0,7)||!integer(row.position.row,0,40)))fail('技能樹位置無效：'+row.skillId);
      }
      const byId=new Map(nodes.map(r=>[r.skillId,r])),done=new Set(),walking=new Set();
      const visit=id=>{if(walking.has(id))fail('技能樹前置技能形成循環：'+id);if(done.has(id))return;walking.add(id);for(const p of byId.get(id)?.prerequisites||[])visit(p);walking.delete(id);done.add(id);};
      for(const id of byId.keys())visit(id);
      // A prerequisite that needs a higher character level than its dependant, or that sits in the second-class list under a
      // first-class node, would hold the dependant behind a later gate than its own; such trees are rejected.
      for(const row of nodes)for(const p of row.prerequisites||[]){const q=byId.get(p);}
    }
    const e=s.equipment;if(!e||Object.hasOwn(e,'pool')||Object.hasOwn(e,'chanceByDifficulty'))fail('裝備技能只能來自指定裝備');
    if(e.formRules!==undefined&&(!Array.isArray(e.formRules)||e.formRules.some(r=>!safe(r.formId)||r.dropOnly!==undefined&&typeof r.dropOnly!=='boolean'||r.dropOnly&&!r.skillId||r.skillId&&!ids.get(r.skillId)?.sources.some(x=>x.type==='equipment'))))fail('固定裝備技能設定無效');
    if(!Array.isArray(e.socketBands)||!e.socketBands.length||!Array.isArray(e.sourceRules))fail('鑲嵌孔分布無效');
    const weights=row=>Array.isArray(row.weights)&&row.weights.length===4&&row.weights.every(v=>finite(v,0,1))&&Math.abs(row.weights.reduce((a,v)=>a+v,0)-1)<1e-8;
    let end=0;for(const row of e.socketBands){if(!integer(row.minLevel,1,999)||row.minLevel!==end+1||!integer(row.maxLevel,row.minLevel,999)||!weights(row))fail('孔數等級區間必須連續且機率總和為 1');end=row.maxLevel;}if(end!==999)fail('孔數分布需涵蓋 LV1～999');
    for(const row of e.sourceRules)if(!['starter','boss','drop','shop','craft','legacy'].includes(row.source)||!weights(row))fail('來源孔數機率無效');
    if(!Array.isArray(s.gems)||s.gems.length!==5||new Set(s.gems.map(g=>g.kind)).size!==5)fail('寶石定義無效');
    for(const g of s.gems)if(!(globalThis.EmberwildGemIds||require('../items/gem-ids.js')).KIND_IDS.includes(g.kind)||!['atk','hp','def','speedPct','crit'].includes(g.base?.stat)||!(g.base.stat==='speedPct'?['percent']:['flat','ratio']).includes(g.base?.unit)||!Array.isArray(g.base.values)||g.base.values.length!==3||g.base.values.some(v=>!finite(v,0,1e6))||Object.hasOwn(g,'skill')||Object.hasOwn(g,'cap'))fail('屬性寶石數值或階級無效');
    return s;
  }
  function project(d){
    const s=validate(migrateLevelGates(d.skillSystem));
    const forms=new Set();
    for(const [job,slots] of (d.equipmentForms||[]).entries())for(const [slot,rows] of slots.entries())for(const [i,row] of rows.entries())forms.add(row.id||`job${job}-slot${slot}-form${i}`);
    const rules=s.equipment.formRules||[];
    if(new Set(rules.map(r=>r.formId)).size!==rules.length)throw Error('技能系統：固定裝備設定重複');
    for(const row of rules){
      if(forms.size&&!forms.has(row.formId))throw Error('技能系統：固定裝備引用不存在：'+row.formId);
      if(!row.dropOnly)continue;
      if(d.shopSettings?.equipmentStages?.some(stage=>stage.entries.some(e=>e.formId===row.formId))||(d.starterPacks||[]).some(pack=>pack.some(e=>e.formId===row.formId))||d.story?.gearRewards?.some(g=>g.formId===row.formId))throw Error('技能系統：怪物限定裝備不能作為其他獎勵或商品：'+row.formId);
    }
    for(const sk of s.definitions){
      for(const adapter of adapters(sk)){
      const {adapters:unused,adapter:primary,type,jobs,sources,disabled,...row}=copy(sk),{job,index,kind}=adapter;
      if(sk.adapters)row.id=sk.id+'-job-'+d.classes[job].id;
      if(kind==='passive'){d.passiveDefinitions[index]=row;continue;}
      const list=kind==='core'?d.classes[job].skills:d.supportSkills[job];
      if(index>list.length)throw Error('技能引擎對照不可跳號：'+sk.id);
      if(kind==='core'){row.activation=type;row.requiredLevel??=1;row.requiresAdvanced=false;row.powerPerLevel??=0;if(type==='proc'){row.procChancePerLevel??=0;row.procBaseChance??=.245;}}
      else row.level??=0;
      list[index]=row;
      }
    }
    return d;
  }
  // Skill gates are character levels counted from 1 (Lv.1 means no requirement). Rows in classRules and skill sources
  // carry `level`; skills keep it in requiredLevel (support skills in level); unlockConditions.characterLevel is 0 for none.
  // v0.161–v0.256 documents stored 0-based gates (masteryGateVersion 1: masteryLevel, requiredLevel L-1,
  // unlockConditions.classMasteryLevel). They convert once to levelGateVersion 2. Documents older than v0.161 already
  // carry 1-based character levels in `level` and only get the version mark.
  const LEVEL_GATE_VERSION=2,up=v=>Math.max(0,Math.floor(Number(v)||0))+1;
  const DROPPED=['mastery','requiredMastery','requiredMasteryLevel'];
  function migrateUnlock(u,zeroBased){
    if(!u||typeof u!=='object')return;
    if(u.classMasteryLevel!==undefined){const m=Math.max(0,Math.floor(Number(u.classMasteryLevel)||0));if(u.characterLevel===undefined)u.characterLevel=m>0?(zeroBased?m+1:m):0;delete u.classMasteryLevel;}
  }
  function migrateLevelGates(s){
    if(!s||typeof s!=='object')return s;
    const zeroBased=s.levelGateVersion!==LEVEL_GATE_VERSION&&s.masteryGateVersion===1;
    for(const sk of s.definitions||[]){
      for(const key of DROPPED)delete sk[key];
      if(s.levelGateVersion!==LEVEL_GATE_VERSION){
        if(zeroBased){if(sk.requiredLevel!==undefined)sk.requiredLevel=up(sk.requiredLevel);if(sk.type==='support'&&sk.level!==undefined)sk.level=up(sk.level);}
        for(const src of sk.sources||[]){if(src.masteryLevel!==undefined){src.level=zeroBased?up(src.masteryLevel):Math.max(1,Math.floor(Number(src.masteryLevel)||0));delete src.masteryLevel;}}
      }
      // A source or condition written in the old shape after the conversion (an older editor, a test fixture).
      for(const src of sk.sources||[])if(src.masteryLevel!==undefined){if(src.level===undefined)src.level=up(src.masteryLevel);delete src.masteryLevel;}
      migrateUnlock(sk.unlockConditions,zeroBased||s.levelGateVersion===LEVEL_GATE_VERSION);
    }
    for(const rule of s.classRules||[])for(const k of ['initial','advanced'])for(const row of rule[k]||[]){
      if(row.masteryLevel!==undefined){if(row.level===undefined||zeroBased)row.level=up(row.masteryLevel);delete row.masteryLevel;}
      else if(row.level===undefined)row.level=1;
    }
    delete s.masteryGateVersion;s.levelGateVersion=LEVEL_GATE_VERSION;return migrateAttackSpeed(s);
  }
  // v0.196 attack speed: speed points are gone. Documents written before it (an older editor or published file) carry the
  // speed gem as {stat:'speed',unit:'flat'} and haste as an interval cut in power (0.15 = -15% interval). They convert
  // once: the gem keeps its values as percent points (+1/+2/+3 -> +1%/+2%/+3%) and haste becomes the attack speed with the
  // same frequency, rounded to a whole percent (0.15 -> 1/0.85-1 = 17.6% -> 18). Other shapes are left to validation.
  function migrateAttackSpeed(s){
    for(const g of s?.gems||[])if(Number.isInteger(g?.kind))g.kind=(globalThis.EmberwildGemIds||require('../items/gem-ids.js')).KIND_IDS[g.kind]??g.kind; // index-ok: 舊資料的寶石種類位置轉 id
    for(const g of s?.gems||[])if(g?.base?.stat==='speed'&&g.base.unit==='flat'){g.base.stat='speedPct';g.base.unit='percent';}
    // v0.264: the attack speed gem and haste field (attackSpeedPct) are now speed (speedPct) with the same values.
    for(const g of s?.gems||[])if(g?.base?.stat==='attackSpeedPct')g.base.stat='speedPct';
    for(const sk of s?.definitions||[])if(sk&&Object.hasOwn(sk,'attackSpeedPct')){sk.speedPct??=sk.attackSpeedPct;delete sk.attackSpeedPct;}
    for(const sk of s?.definitions||[])if(sk?.systemEffect==='haste'&&sk.speedPct===undefined&&typeof sk.power==='number'&&sk.power>0&&sk.power<1){sk.speedPct=Math.round((1/(1-sk.power)-1)*100);sk.power=0;}
    return s;
  }
  function normalizeDocument(input){const d=copy(input);d.skillSystem??=fromLegacy(d);if(!d.skillSystem.clearingSkillsVersion)addClearingSkills(d.skillSystem,d);migrateLevelGates(d.skillSystem);return project(d);}
  function slots(system,job,advanced){return copy(system.classRules.find(r=>r.job===job)?.slots[advanced?'advanced':'first']||{active:3,proc:1,support:1});}
  function gear(g,{legacy=false,source='drop',system,random=Math.random}={}){
    if(!g||g.type==='companionToken')return g;
    if(g.skillSockets===undefined){
      const level=g.equipmentLevel||1,rows=system?.equipment,rule=rows?.sourceRules.find(x=>x.source===source&&(x.boss===undefined||x.boss===g.boss))||rows?.socketBands.find(x=>level>=x.minLevel&&level<=x.maxLevel),weights=rule?.weights||[1,0,0,0];
      let n=0;if(!legacy){let r=random();while(n<3&&r>=weights[n])r-=weights[n++];}
      g.skillSockets={version:VERSION,count:n,gems:Array(n).fill(null)};
    }
    const x=g.skillSockets;
    if(x.version!==VERSION||!integer(x.count,0,3)||!Array.isArray(x.gems)||x.gems.length!==x.count||x.gems.some(id=>id!==null&&!integer(id,0,14)))throw Error('裝備寶石孔資料無效：'+g.id);
    if(g.skillId!==undefined&&g.skillId!==null&&(typeof g.skillId!=='string'||system&&!system.definitions.some(s=>s.id===g.skillId)))throw Error('裝備技能不存在：'+g.skillId);
    return g;
  }
  function migrateSave(input,system){
    const d=copy(input),members=d.version===3?d.members:[d];if(!Array.isArray(members)||!members[0])return d;
    const h=members[0],b=d.buildSystem;
    if(d.skillSystemVersion!==undefined&&d.skillSystemVersion!==VERSION)throw Error('不支援的技能存檔版本');
    const first=d.skillSystemVersion!==VERSION;
    if(first){
      const instances=b?.permanent?.gemInstances||{};
      if(b){for(const type of Object.values(instances)){if(!integer(type,0,14))throw Error('舊寶石實例無效');h.gems[type]=(h.gems[type]||0)+1;}b.permanent.gemInstances={};for(const p of b.plans||[])p.sockets={};}
      members.forEach((member,n)=>{if(!b||n>0)for(const type of Object.values(member.sockets||{}))if(type!==null){if(!integer(type,0,14))throw Error('舊技能寶石無效');h.gems[type]=(h.gems[type]||0)+1;}member.sockets={};delete member.disabledCompanionSkills;});
    }
    const ids=new Set();for(const member of members)for(const g of member.bag||[]){if(ids.has(g.id))throw Error('重複裝備 ID：'+g.id);ids.add(g.id);gear(g,{legacy:true,source:'legacy',system});}
    d.skillSystemVersion=VERSION;return d;
  }
  // Taunt lasts this many actions of each taunted enemy, not seconds.
  const TAUNT_ACTIONS=2,POISON_MAX_HP_PCT=.01,POISON_MAX_DAMAGE=10,SHIELD_HP_RATIO=.06,SHIELD_MIN=8;
  // What a systemEffect skill does in battle, from the same numbers the cast uses. `power` is the effective ratio.
  function systemEffectText(sk,power=sk?.power){
    const n=v=>Number(Number(v).toFixed(2)),pct=v=>n((Number(v)||0)*100)+'%',secs=sk?.timing?.durationSeconds??sk?.duration,lasts=' · 持續 '+n(secs)+' 秒';
    switch(sk?.systemEffect){
      case 'taunt':return '敵方全體優先攻擊自己 · 持續到各敵人行動 '+TAUNT_ACTIONS+' 次';
      case 'guard':return '目標 自己 · 受到傷害 −'+pct(power)+lasts;
      case 'regen':return '目標 我方全體 · 每次恢復最大生命 '+pct(power)+lasts;
      case 'slow':return '目標 敵方最多 '+(sk.maxTargets||1)+' 名 · 減速 '+pct(power)+lasts;
      case 'haste':return '目標 自己 · 速度 +'+n(sk.speedPct)+'%'+lasts;
      case 'bind':return '目標 隨機 1 名敵人 · 普通攻擊重新蓄力';
      case 'poison':return '傷害倍率 '+pct(power)+' · 目標 1 名敵人 · 中毒：每秒最大生命 '+pct(POISON_MAX_HP_PCT)+'（每次上限 '+POISON_MAX_DAMAGE+' 點）'+lasts;
      case 'blind':return '傷害倍率 '+pct(power)+' · 目標 1 名敵人 · 致盲：下一次普通攻擊不造成傷害';
      case 'partyShield':return '目標 我方全體 · 護盾＝攻擊 '+pct(power)+' ＋ 最大生命 '+pct(SHIELD_HP_RATIO)+'（最低 '+SHIELD_MIN+'）';
      case 'curse':return '目標 攻擊力最高的敵人 · 受到傷害 +'+pct(power)+'、造成傷害 −'+pct(power)+lasts;
    }
    return '';
  }
  return {TAUNT_ACTIONS,POISON_MAX_HP_PCT,POISON_MAX_DAMAGE,SHIELD_HP_RATIO,SHIELD_MIN,systemEffectText,VERSION,LEVEL_GATE_VERSION,migrateLevelGates,migrateUnlock,migrateAttackSpeed,copy,adapters,adapterFor,types,sources,emptyConditions,fromLegacy,clearingStatus,addClearingSkills,validate,project,normalizeDocument,slots,gear,migrateSave};
});
