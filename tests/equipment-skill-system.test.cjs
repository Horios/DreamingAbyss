const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {loadRuntime}=require('./headless-runtime.cjs');
function game(){const r=loadRuntime(path.resolve(__dirname,'..'));r.run(`selectSaveSlot(1);start(1);closeModal();/* v0.257: the mastery cap is 9 (character level 10) for now; skills and slots past it are tested with a raised cap. */{const d=exportableBalance();d.balanceSettings.progression.characterLevel.maxLevel=30;applyBalanceConfig(d,{persist:false});}setCharacterLevel(25);state.gems=Array(15).fill(5);const doc=exportableBalance();
 for(const id of ['job1-core0','job1-core6','job1-core7']){
  const sk=doc.skillSystem.definitions.find(s=>s.id===id);delete sk.deleted;sk.disabled=false;sk.sources=[{type:'equipment'}];sk.requiredLevel=1;sk.weaponTypes=[];sk.unlockConditions=EmberwildSkillSystem.emptyConditions();
 }
 applyBalanceConfig(doc,{persist:false});globalThis.makeSkillGear=(id,slot,skill)=>{const g=gear(slot,0,1);g.id=id;g.skillId=skill;g.skillSockets={version:1,count:3,gems:[0,0,0]};addGear(g);state.equipped[slot]=id;return g;};globalThis.a=makeSkillGear('a',0,'job1-core0');globalThis.b=makeSkillGear('b',1,'job1-core6');save();`);return r;}
const json=(r,s)=>JSON.parse(r.run('JSON.stringify('+s+')'));
test('equipment actives use the class slots, including a full equipment-only loadout',()=>{
 const r=game();
 assert.equal(r.run("configureSkill('active',0,'job1-core0')"),true);
 assert.equal(r.run("configureSkill('active',1,'job1-core6')"),true);
 assert.equal(r.run("configureSkill('active',2,'class1-initial0')"),true);
 assert.equal(r.run("configureSkill('active',2,'job1-core7')"),false);
 r.run("makeSkillGear('c',2,'job1-core7');save()");
 assert.equal(r.run("configureSkill('active',2,'job1-core7')"),true);
 assert.equal(r.run("configureSkill('active',3,'class1-initial0')"),false);
 assert.deepEqual(json(r,'state.skillLoadout.active'),['job1-core0','job1-core6','job1-core7']);
 r.run('loadParty(JSON.parse(JSON.stringify(packParty())))');
 assert.deepEqual(json(r,'state.skillLoadout.active'),['job1-core0','job1-core6','job1-core7']);
 assert.deepEqual(r.errors,[]);
});
test('same skill from two items stays configured until the last source is removed',()=>{
 const r=game();
 r.run("makeSkillGear('duplicate',2,'job1-core0');save();configureSkill('active',0,'job1-core0')");
 r.run("unequipSharedGear('a')");
 assert.equal(r.run('state.skillLoadout.active[0]'),'job1-core0');
 r.run("unequipSharedGear('duplicate')");
 assert.equal(r.run('state.skillLoadout.active[0]'),null);
 assert.equal(r.run("configureSkill('active',0,'job1-core0')"),false);
});
test('first socket applies an attribute bonus even with a configured skill; replacing and removing refunds it',()=>{
 const r=game(),atk=r.run('stats(state).atk'),gold=r.run('state.gold'),gems=r.run('state.gems[0]');
 assert.equal(r.run("configureSkill('active',0,'job1-core0')"),true);
 assert.equal(r.run('stats(state).atk'),atk);
 assert.equal(r.run('socketEquipmentGem("a",0,1)'),true);
 assert.equal(r.run('stats(state).atk'),atk-2);
 assert.equal(r.run('state.gems[0]'),gems+1);
 assert.equal(r.run('socketEquipmentGem("a",0,-1)'),true);
 assert.equal(r.run('state.gold'),gold);
});
test('sale/salvage refunds every socket exactly once and storage failure rolls the entire transaction back',()=>{
 const r=game();r.run('state.equipped[0]=null;for(const g of state.bag)g.locked=false;save()');/* v0.248: unique skill gear is locked on pickup */const n=r.run('state.gems[0]');assert.equal(r.run('sellGear("a")'),true);assert.equal(r.run('state.gems[0]'),n+3);assert.equal(r.run('sellGear("a")'),false);r.run('state.equipped[1]=null;save();globalThis.realSave=save;save=()=>false');assert.equal(r.run('sellGear("b")'),false);assert.equal(r.run('!!findGear("b")'),true);assert.equal(r.run('state.gems[0]'),n+3);r.run('save=realSave');assert.equal(r.run('salvage("b")'),true);assert(r.run('state.gems[0]')>=n+6);
});
test('ordinary drops stay attribute-only and explicit drops resolve fixed skills from the final form',()=>{
 const r=game();
 r.run(`{
  const doc=exportableBalance(),forms=doc.equipmentForms[1][0],key='form:1:0:'+forms.length;
  forms.push({...forms[0],id:'test-exclusive-form',name:'測試專屬裝備'});
  doc.skillSystem.equipment.formRules.push({formId:'test-exclusive-form',skillId:'job1-core0',dropOnly:true});
  doc.balanceSettings.drops.entries.push({id:'test-exclusive-drop',name:'測試專屬裝備',type:'equipment',key,enabled:true,kinds:['normal'],chanceByDifficulty:[1,1,1],quantityMin:1,quantityMax:1,sources:['map0_mob0']});
  applyBalanceConfig(doc,{persist:false});
  Math.random=()=>.99;
  const foe={region:0,lv:25,difficulty:2,kind:'normal',monsterId:'map0_mob0'};
  grantConfiguredDrop({type:'gear',quantityMin:1,quantityMax:1,name:'一般掉落'},foe,()=>0);
  globalThis.ordinary=state.bag.at(-1).skillId;
  globalThis.inWrongPool=configuredDropRules({...foe,monsterId:'map0_mob1'}).some(r=>r.id==='test-exclusive-drop');
  rollConfiguredDrops(foe,()=>.5);
 }`);
 const exclusive="state.bag.find(g=>itemForm(g)?.id==='test-exclusive-form')";
 assert.equal(r.run('ordinary'),undefined);
 assert.equal(r.run('inWrongPool'),false);
 assert.equal(r.run(exclusive+'.skillId'),'job1-core0');
 const before=json(r,exclusive+'.skillSockets');
 r.run('save();loadParty(packParty())');
 assert.deepEqual(json(r,exclusive+'.skillSockets'),before);
});
test('v0.172: the three forest monsters drop 凝膠護符／狼牙綴飾／纏藤法杖 at the old rates; a mage uses the passive and both actives',()=>{
 const r=loadRuntime(path.resolve(__dirname,'..'));
 const result=json(r,`(()=>{
  selectSaveSlot(1);start(1);closeModal();
  /* v0.257: the mastery cap is 9 (character level 10) for now; skills and slots past it are tested with a raised cap. */{const d=exportableBalance();d.balanceSettings.progression.characterLevel.maxLevel=30;applyBalanceConfig(d,{persist:false});}setCharacterLevel(20);// v0.248: character level 20 opens three equipment skill slots
  const ids=['gel-recovery','wolf-double-bite','living-core-renewal'],slots=[4,3,0],wanted=[],names=[];
  for(const [i,id] of ids.entries()){
   const foe={region:0,lv:1,difficulty:0,kind:'normal',monsterId:'map0_mob'+i,mat:['黏稠凝膠','完整狼牙','活性樹芯'][i]};
   const rules=configuredDropRules(foe).filter(r=>r.type==='equipment');
   if(rules.length!==1)throw Error('Unexpected exclusive drop count');
   const elite=configuredDropRules({...foe,kind:'elite'}).filter(r=>r.type==='equipment');
   if(elite.length!==1)throw Error('Unexpected elite exclusive drop count');
   wanted.push([rules[0].chanceByDifficulty,elite[0].chanceByDifficulty]);
   grantConfiguredDrop(rules[0],foe,()=>.99);
   const item=state.bag.find(g=>g.skillId===id);
   if(!item||gearWearableJobs(item).length!==4)throw Error('Exclusive equipment missing or class-locked: '+id);
   names.push([itemForm(item).name,item.slot]);
   equipSharedGear(item.id,memberKey(state),slots[i]);if(!state.equipped.includes(item.id))throw Error('Could not wear '+id);
  }
  if(!configureSkill('active',1,'wolf-double-bite')||!configureSkill('active',2,'living-core-renewal'))throw Error('Could not configure the actives');
  const casts=[],before=castPartySkill;
  castPartySkill=function(h,i,...args){
   const ok=before(h,i,...args);if(ok!==false)casts.push(__EMBERWILD_SKILLS.byPosition(h.job,'core',i).id);return ok;
  };
  // v0.283: a potion takes the hero's action; this test watches skill casts only.
  state.autoPotion=false;
  startSelectedExploration();
  for(const e of foes){e.hp=e.maxhp=100000;e.atk=0;}
  globalThis.forestCasts=casts;globalThis.baseAttackSpeed=battleStats(state).speedPct;
  return {names,wanted,passive:__EMBERWILD_SKILLS.learned(state,__EMBERWILD_SKILLS.byId('gel-recovery')),regen:__EMBERWILD_GEAR_REGEN_RATE(state),active:state.skillLoadout.active};
 })()`);
 assert.deepEqual(result.names,[['凝膠護符',3],['狼牙綴飾',3],['纏藤法杖',0]],'two accessories and a weapon');
 for(const [normal,elite] of result.wanted){
  // Gear drop rates were cut to 1/3 of the v0.172 rates.
  assert.deepEqual(normal,[.000133333,.000166667,.0002]);
  assert.deepEqual(elite,[.0004,.0005,.0006]);
 }
 assert.equal(result.passive,true);assert.equal(result.regen,1,'凝膠復原 restores 1 HP per second');
 for(let i=0;i<120;i++){r.advance(50);r.run('tick()');}
 assert.deepEqual(json(r,'[...new Set(forestCasts)].filter(id=>["living-core-renewal","wolf-double-bite"].includes(id)).sort()'),['living-core-renewal','wolf-double-bite']);
 const haste=json(r,'({pct:battleStats(state).speedPct,base:baseAttackSpeed,name:effects.find(e=>e.skill==="wolf-double-bite")?.name,until:effects.find(e=>e.skill==="wolf-double-bite")?.until-partyClock,timeline:EmberwildSecondsCombat.timeline.find(heroKey(state)).speedPct})');
 assert.equal(haste.pct,haste.base+18,'野狼怒吼 grants 狼奔: attack speed +18%');assert.equal(haste.name,'狼奔');assert.equal(haste.timeline,haste.pct,'the battle timeline uses the new total');assert(haste.until>0&&haste.until<=10);
 r.run('loadParty(JSON.parse(JSON.stringify(packParty())))');
 assert.deepEqual(json(r,'state.skillLoadout.active'),result.active);
 assert.deepEqual(r.errors,[]);
});
