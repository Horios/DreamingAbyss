const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {loadRuntime,ADD_TEST_COMPANIONS}=require('./headless-runtime.cjs'),root=path.resolve(__dirname,'..');
const json=(r,c)=>JSON.parse(r.run(`JSON.stringify(${c})`));
// Skills are acquired from canonical sources (class level, advancement, quests, worn equipment); exported
// documents carry the canonical skillSystem, so gate edits go to its definitions, not the legacy projections.
const helpers=`globalThis.canonicalSkill=(d,job,kind,index)=>d.skillSystem.definitions.find(s=>(s.adapters||[s.adapter]).some(a=>a.job===job&&a.kind===kind&&a.index===index));
globalThis.skillIndex=id=>__EMBERWILD_SKILLS.byId(id).adapter.index;
globalThis.initialSkillIndices=(job,lv)=>exportableBalance().skillSystem.classRules.find(r=>r.job===job).initial.filter(x=>lv>=x.level&&__EMBERWILD_SKILLS.byId(x.skillId)?.adapter.kind==='core').map(x=>skillIndex(x.skillId));`;
function game(job=0){const r=loadRuntime(root);r.run(ADD_TEST_COMPANIONS);r.run(`start(${job});closeModal();`+helpers);return r;}
test('A: initial class stays intact; new late team is blank; configurations and copies are independent',()=>{
 const r=game();const out=json(r,`(()=>{setCharacterLevel(5,playerHero());syncParty();save();const items=state.bag.map(g=>g.id);addTeamPlan();const blank=structuredClone(party.buildSystem.plans[1]);switchTeamPlan('team-2');const full={hasAP:Object.hasOwn(playerHero(),'ap'),hasSp:Object.hasOwn(playerHero(),'sp')};toggleBattle();const blocked=!running;changePlayerClass(1);learn(0);equipSkill(0,1);copyTeamPlan();switchTeamPlan('team-1');return {blank,full,blocked,currentJob:playerHero().job,stats:playerHero().stats,plans:party.buildSystem.plans,items,after:state.bag.map(g=>g.id)};})()`);
 assert.equal(out.blank.job,null);assert.equal(out.blank.stats,undefined);for(const k of ['skills','supportLevels','companions','enlisted'])assert.deepEqual(out.blank[k],[]);assert(out.blank.equipped.every(x=>x===null));assert.equal(out.full.hasAP,false);assert.equal(out.full.hasSp,false);assert(out.blocked);assert.equal(out.currentJob,0);assert.equal(out.stats,undefined);assert.equal(out.plans[1].job,1);assert.equal(out.plans[1].stats,undefined);assert.equal(out.plans[2].stats,undefined);assert.deepEqual(out.items,out.after);assert.deepEqual(r.errors,[]);
});
test('B: stable player identity and per-class character XP survive free class changes and reload',()=>{
 const r=game(1),out=json(r,`(()=>{const key=memberKey(playerHero()),gold=state.gold;__EMBERWILD_CHARACTER_LEVEL.gainCharacterXp(playerHero(),27);changePlayerClass(0);__EMBERWILD_CHARACTER_LEVEL.gainCharacterXp(playerHero(),11);copyTeamPlan();changePlayerClass(3);changePlayerClass(1);const doc=packParty();loadParty(doc);return {key,afterKey:memberKey(playerHero()),gold,afterGold:state.gold,permanent:party.buildSystem.permanent,other:party.buildSystem.plans[1],skills:playerHero().skills,initial:CLASSES[playerHero().job].skills.map((_,i)=>i).filter(i=>{const sk=__EMBERWILD_SKILLS.byPosition(playerHero().job,'core',i);return sk&&__EMBERWILD_SKILLS.learned(playerHero(),sk);})};})()`);
 assert.equal(out.key,1);assert.equal(out.afterKey,1);assert.equal(out.gold,out.afterGold);assert.equal(out.permanent.classes[1].xp,27);assert.equal(out.permanent.classes[0].xp,11);assert.equal(out.permanent.classes[2].activated,false);assert.equal(out.permanent.classes[2].xp,0);assert.equal(out.permanent.masteries,undefined);assert.equal(out.other.job,0);
 // Free class changes keep only what the class's own character level (and quests) unlock; nothing else is carried over or granted.
 assert(out.initial.length>0);assert.deepEqual(out.skills.flatMap((x,i)=>x?[i]:[]),out.initial);
});
test('C: real character level threshold, one-time material unlock, team configuration and reset remain separate',()=>{
 const r=game(1),out=json(r,`(()=>{const d=exportableBalance(),sk=d.skillSystem.definitions.find(s=>s.id==='class1-initial1');sk.requiredLevel=6;sk.unlockConditions={...sk.unlockConditions,materials:[{name:'測試徽章',quantity:1}]};applyBalanceConfig(d);
  const i=skillIndex('class1-initial1');setCharacterLevel(5,playerHero());syncParty();save();state.materials['測試徽章']=2;
  syncParty();const learnedBefore=playerHero().skills[i],before=unlockTeamSkill('core',i);setCharacterLevel(6,playerHero());syncParty();
  const ok=unlockTeamSkill('core',i),twice=unlockTeamSkill('core',i),material=state.materials['測試徽章'];syncParty();const learnedAfter=playerHero().skills[i];
  configureSkill('active',1,'class1-initial1');configureSkill('active',2,null);const a=structuredClone(playerHero().skillLoadout);copyTeamPlan();switchTeamPlan('team-2');const copied=structuredClone(playerHero().skillLoadout);resetSkills();const reset=structuredClone(playerHero().skillLoadout),resetLearned=playerHero().skills[i];switchTeamPlan('team-1');
  return {i,learnedBefore,before,ok,twice,material,learnedAfter,a,copied,reset,resetLearned,back:structuredClone(playerHero().skillLoadout),initial:exportableBalance().skillSystem.classRules[1].initial.filter(x=>x.level<=6&&__EMBERWILD_SKILLS.byId(x.skillId).type==='active').map(x=>x.skillId),level:characterLevel(playerHero()),perm:party.buildSystem.permanent,hasSp:Object.hasOwn(playerHero(),'sp')};})()`);
 assert.equal(out.learnedBefore,0);assert.equal(out.before,false);assert(out.ok);assert(out.twice);assert.equal(out.material,1);assert.equal(out.learnedAfter,1);
 assert(out.a.active.includes('class1-initial1'));assert.equal(out.a.active[2],null);assert.deepEqual(out.copied,out.a);
 // Resetting a team clears its own configuration back to the class starter loadout; permanent unlocks stay learned.
 assert.deepEqual(out.reset.active,out.initial.slice(0,out.reset.active.length));assert.equal(out.resetLearned,1);assert.deepEqual(out.back,out.a);
 assert.equal(out.perm.unlocks['1:core:'+out.i],true);assert.equal(out.perm.payments['1:core:'+out.i],true);assert.equal(out.level,6);assert.equal(out.hasSp,false);
});
test('D: natural growth applies to all plans without duplicate grants on reload',()=>{
 const r=game(),out=json(r,`(()=>{copyTeamPlan();addTeamPlan();const gem=state.gems.slice();setCharacterLevel(2);const total=__EMBERWILD_TEAMS.budgets();switchTeamPlan('team-2');const second={hasAP:Object.hasOwn(state,'ap'),hasSp:Object.hasOwn(state,'sp')};switchTeamPlan('team-3');const blank={hasAP:Object.hasOwn(state,'ap'),hasSp:Object.hasOwn(state,'sp')};const raw=packParty();for(let i=0;i<3;i++)loadParty(raw);return {total,second,blank,plans:party.buildSystem.plans,gems:state.gems,gem,lv:characterLevel(playerHero())};})()`);
 assert.equal(out.lv,2);assert.deepEqual(out.total,{});assert.deepEqual(out.second,{hasAP:false,hasSp:false});assert.deepEqual(out.blank,{hasAP:false,hasSp:false});assert.equal(out.plans[0].stats,undefined);assert.deepEqual(out.gems,out.gem);
});
test('achievement and boss-equipment skill gates use shared progression counters and account inventory',()=>{
 const r=game(0),out=json(r,`(()=>{const d=exportableBalance();const sk=d.skillSystem.definitions.find(s=>s.id==='class0-initial1');sk.unlockConditions={characterLevel:0,quests:[],materials:[],bossKills:[{mapIndex:0,count:1}],eliteKills:[{mapIndex:0,count:2}],bossEquipment:[{mapIndex:0,quantity:1}]};applyBalanceConfig(d);
  const i=skillIndex('class0-initial1');setCharacterLevel(5,playerHero());syncParty();party.achievements??=EmberwildAchievements.defaults();let a=unlockTeamSkill('core',i);const learnedBefore=state.skills[i];party.achievements.bossKills[0]=1;party.achievements.eliteKills[0]=2;let b=unlockTeamSkill('core',i);const g=bossGear(0,0,0);state.bag.push(g);__EMBERWILD_TEAMS.refreshUnlocks();let c=unlockTeamSkill('core',i);save();
  return {a,b,c,learnedBefore,learned:state.skills[i],missing:__EMBERWILD_TEAMS.unlockMissing(0,'core',i),hasSp:Object.hasOwn(state,'sp')};})()`);
 assert.equal(out.a,false);assert.equal(out.learnedBefore,0);assert.equal(out.b,false);assert(out.c);assert.equal(out.learned,1);assert.deepEqual(out.missing,[]);assert.equal(out.hasSp,false);
});
test('resets and class changes ask confirmation; cancel leaves every configuration unchanged',()=>{
 const r=game(),out=json(r,`(()=>{setCharacterLevel(3,playerHero());save();const before=JSON.stringify(packParty().buildSystem);let questions=0;confirm=()=>{questions++;return false};resetSkills();changePlayerClass(1);return {questions,same:before===JSON.stringify(packParty().buildSystem)};})()`);assert.equal(out.questions,2);assert(out.same);
});
test('E: equipment references warn all teams; cancellation and force sale are atomic and grant once',()=>{
 const r=game(),out=json(r,`(()=>{copyTeamPlan();const id=state.equipped[0],gold=state.gold;let warning='';confirm=s=>{warning=s;return false};const cancelled=sellGear(id),kept=!!findGear(id);confirm=()=>true;const sold=sellGear(id);sellGear(id);return {cancelled,kept,sold,warning,delta:state.gold-gold,count:state.bag.length,slots:party.buildSystem.plans.map(p=>p.equipped[0])};})()`);assert.equal(out.cancelled,false);assert(out.kept);assert(out.sold);assert.match(out.warning,/隊伍 1.*隊伍 1 複本/);assert.equal(out.delta,2);assert.equal(out.count,4);assert.deepEqual(out.slots,[null,null]);
});
test('batch salvage uses the same reference warning, clears all plans, keeps locks and pending affixes',()=>{
 const r=game(),out=json(r,`(()=>{copyTeamPlan();const id=state.equipped[0];const g=findGear(id);g.locked=false;/* v0.228: salvage gives floor(powerTier/2) 鍛鐵 */g.powerTier=2;const locked=gear(1,0,0,0);locked.locked=true;state.bag.push(locked);const pending=gear(1,0,0,0);state.bag.push(pending);inlineAffixDrafts.set(affixDraftKey(pending),[]);let warning='';confirm=s=>{warning=s;return true};const ore=state.ore;__EMBERWILD_TEAM_EQUIPMENT.dispose([id,id,locked.id,pending.id],'salvage');return {warning,removed:!findGear(id),locked:!!findGear(locked.id),pending:!!findGear(pending.id),delta:state.ore-ore,refs:party.buildSystem.plans.map(p=>p.equipped[0])};})()`);assert.match(out.warning,/队伍|隊伍/);assert(out.removed&&out.locked&&out.pending);assert.equal(out.delta,1,"v0.180: the small fixed salvage amount is 鍛鐵");assert.deepEqual(out.refs,[null,null]);
});
test('one physical token can differ by team; same-team duplicate ownership is rejected',()=>{
 const r=game(),out=json(r,`(()=>{recruitCompanion(10);recruitCompanion(12);const a=__EMBERWILD_TOKEN_TEST.makeToken('berserk'),b=__EMBERWILD_TOKEN_TEST.makeToken('arcane');state.bag.push(a,b);equipCompanionToken(a.id,10);copyTeamPlan();switchTeamPlan('team-2');unequipCompanionToken(10);const ok=equipCompanionToken(b.id,10),duplicate=equipCompanionToken(b.id,12);switchTeamPlan('team-1');const first=partyMember(10).tokenId;switchTeamPlan('team-2');const second=partyMember(10).tokenId;const count=state.bag.length;confirm=()=>true;sellGear(a.id);return {ok,duplicate,first,second,a:a.id,b:b.id,count,after:state.bag.length,cleared:party.buildSystem.plans[0].tokens[10]};})()`);assert(out.ok);assert.equal(out.duplicate,false);assert.equal(out.first,out.a);assert.equal(out.second,out.b);assert.equal(out.count,7);assert.equal(out.after,6);assert.equal(out.cleared,null);
});
test('gems stay on physical equipment across team copies; legacy skill-gem instances refund each physical gem only once',()=>{
 const r=game(),out=json(r,`(()=>{
  // Legacy saves: one skill-gem instance referenced by two plans returns one gem when the canonical system first loads.
  copyTeamPlan();const raw=structuredClone(packParty());delete raw.skillSystemVersion;raw.buildSystem.permanent.gemInstances={'gem-legacy':0};for(const p of raw.buildSystem.plans)p.sockets=p.sockets.map((x,n)=>n===0?'gem-legacy':null);raw.members[0].gems[0]=0;
  loadParty(raw);const legacy={gems:state.gems[0],instances:party.buildSystem.permanent.gemInstances,sockets:party.buildSystem.plans.map(p=>p.sockets.filter(Boolean).length)};
  // Current saves: gems live in an item's sockets, shared by every team that uses the item.
  const g=state.bag.find(x=>x.id===state.equipped[0]);g.skillSockets={version:1,count:2,gems:[null,null],firstMode:'base'};state.gems[0]=2;
  const put=socketEquipmentGem(g.id,1,0),afterPut=state.gems[0];copyTeamPlan();switchTeamPlan(party.buildSystem.plans.at(-1).id);const copied={gems:state.gems[0],socket:findGear(g.id).skillSockets.gems[1]};
  const removed=socketEquipmentGem(g.id,1,-1),afterRemove=state.gems[0],again=socketEquipmentGem(g.id,1,-1),afterAgain=state.gems[0];switchTeamPlan('team-1');const shared=findGear(g.id).skillSockets.gems[1];
  socketEquipmentGem(g.id,1,0);resetSkills();const afterReset={gems:state.gems[0],socket:findGear(g.id).skillSockets.gems[1]};
  return {legacy,put,afterPut,copied,removed,afterRemove,again,afterAgain,shared,afterReset};})()`);
 assert.deepEqual(out.legacy,{gems:1,instances:{},sockets:[0,0]});
 assert(out.put);assert.equal(out.afterPut,1);assert.deepEqual(out.copied,{gems:1,socket:0});
 assert(out.removed);assert.equal(out.afterRemove,2);assert(out.again);assert.equal(out.afterAgain,2);assert.equal(out.shared,null);
 assert.deepEqual(out.afterReset,{gems:1,socket:0});
});
test('F: active and paused encounters still block team, class, progression and reset operations',()=>{
 const r=game(),out=json(r,`(()=>{copyTeamPlan();setCharacterLevel(5,playerHero());save();const before=JSON.stringify(packParty().buildSystem);const checks=[];for(const mode of ['running','paused','interval']){running=mode!=='paused';foes=mode==='interval'?[]:[{id:'enemy',hp:3}];// v0.083: recruiting a companion is a roster change that applies from the next encounter (tests/battle-switch-deferred), so it is no longer blocked here.
 const results=[switchTeamPlan('team-2'),changePlayerClass(1),learn(1),resetSkills()];checks.push(results.every(x=>x===false));}running=false;foes=[];return {checks,same:before===JSON.stringify(packParty().buildSystem)};})()`);assert(out.checks.every(Boolean));assert(out.same);
});
test('stop and safe switches reset all transient battle state while keeping permanent gains and item deadlines',()=>{
 const r=game(),out=json(r,`(()=>{recruitCompanion(10);copyTeamPlan();playerHero().hp=4;partyMember(10).hp=0;actorCooldowns={'0-0':8};supportCooldowns={'0-0':5};partyClock=22;nextActionAt=Date.now()+1000;state.imbue={element:'fire',until:Date.now()+60000};const deadline=state.imbue.until;running=true;foes=[{id:'test',hp:1}];stopTeamExploration();switchTeamPlan('team-2');const before={hp:playerHero().hp,max:stats(playerHero()).hp,dead:partyMember(10).hp,compMax:stats(partyMember(10)).hp,ac:actorCooldowns['0-0']||0,sc:supportCooldowns['0-0']||0,clock:partyClock,deadline:state.imbue.until};toggleBattle();return {before,deadline,afterAC:actorCooldowns['0-0']||0,afterSC:supportCooldowns['0-0']||0,clock:partyClock};})()`);assert.equal(out.before.hp,out.before.max);assert.equal(out.before.dead,out.before.compMax);assert.equal(out.before.ac,0);assert.equal(out.before.sc,0);assert.equal(out.before.clock,0);assert.equal(out.before.deadline,out.deadline);assert.equal(out.afterAC,0);assert.equal(out.afterSC,0);assert.equal(out.clock,0);
});
test('G: new saves, exact cold boot and repeated imports preserve every team, UID and permanent result',()=>{
 const r=game();r.run(`setCharacterLevel(5,playerHero());save();copyTeamPlan();switchTeamPlan('team-2');changePlayerClass(1);learn(0);renameTeamPlan('team-2','法術隊');__EMBERWILD_CHARACTER_LEVEL.gainCharacterXp(playerHero(),17);`);const raw=r.run('JSON.stringify(packParty())'),before=json(r,'party.buildSystem'),cold=loadRuntime(root,'index.html',{'emberwild-save-v1':raw});assert.deepEqual(json(cold,'party.buildSystem'),before);cold.run(`for(let i=0;i<3;i++)loadParty(packParty());`);assert.deepEqual(json(cold,'party.buildSystem'),before);assert.equal(cold.run('memberKey(playerHero())'),0);assert.deepEqual(cold.errors,[]);
});
test('legacy saves migrate learned skills into permanent unlocks and discard obsolete AP while preserving character XP and inventory',()=>{
 const r=game(),out=json(r,`(()=>{setCharacterLevel(5,playerHero());save();__EMBERWILD_CHARACTER_LEVEL.gainCharacterXp(playerHero(),23);learn(1);equipSkill(1,1);const raw=structuredClone(packParty());delete raw.buildSystem;delete raw.members[0].playerId;raw.members[0].ap=9;raw.members[0].stats=[3,0,0];const ids=raw.members.flatMap(h=>h.bag.map(g=>g.id));loadParty(raw);const first=structuredClone(packParty());loadParty(first);return {first:first.buildSystem,second:party.buildSystem,ids,after:state.bag.map(g=>g.id),stats:state.stats};})()`);assert.deepEqual(out.first,out.second);assert.deepEqual(out.ids,out.after);assert.equal(out.stats,undefined);assert.equal(out.first.permanent.masteries,undefined);assert.equal(out.first.permanent.unlocks['0:core:1'],true);
});
test('missing UID references become empty; corrupted slots/permanent records reject before live mutation',()=>{
 const r=game(),out=json(r,`(()=>{copyTeamPlan();const raw=structuredClone(packParty());raw.members[0].equipped[0]='missing';raw.buildSystem.plans[0].equipped[0]='missing';raw.buildSystem.plans[1].equipped[0]='missing';loadParty(raw);const cleaned=party.buildSystem.plans.every(p=>p.equipped[0]===null),saved=structuredClone(packParty()),live=party;let rejected=0;for(const change of [d=>d.buildSystem.plans[0].skills[0]=2,d=>d.buildSystem.plans[0].active=[0,0],d=>d.buildSystem.permanent.classes[2].xp=8,d=>d.buildSystem.permanent.playerKey=12]){const d=structuredClone(saved);change(d);try{loadParty(d)}catch{rejected++}}return {cleaned,rejected,same:party===live};})()`);assert(out.cleaned);assert.equal(out.rejected,4);assert(out.same);
});
test('failed saves roll back class switching, configuration resets, material unlock and referenced item disposal',()=>{
 const r=game(),out=json(r,`(()=>{copyTeamPlan();const before=JSON.stringify(packParty()),id=state.equipped[0];save=()=>false;const switched=switchTeamPlan('team-2'),changed=changePlayerClass(1),reset=resetSkills(),sold=sellGear(id);return {switched,changed,reset,sold,kept:!!findGear(id),before:JSON.parse(before),after:JSON.parse(JSON.stringify(packParty()))};})()`);for(const k of ['switched','changed','reset','sold'])assert.equal(out[k],false);assert(out.kept);assert.deepEqual(out.after,out.before);
});
test('basic attacks and casts give no character XP; only defeated monsters do',()=>{
 const r=game(),out=json(r,`(()=>{Math.random=()=>.5;spawnGroup();foes.forEach(e=>e.hp=e.maxhp=10000);performHeroBasic(playerHero());const sword=party.buildSystem.permanent.classes[0].xp;stopTeamExploration();changePlayerClass(1);const weapon=gear(1,0,0,1);state.bag.push(weapon);equipSharedGear(weapon.id,memberKey(playerHero()),0);spawnGroup();foes.forEach(e=>e.hp=e.maxhp=10000);const cast=castPartySkill(playerHero(),skillIndex('class1-initial0'),battleStats(playerHero()));return {cast,sword,classes:party.buildSystem.permanent.classes,masteries:party.buildSystem.permanent.masteries};})()`);assert.notEqual(out.cast,false);assert.equal(out.sword,0,'basic attacks give no XP');assert.equal(out.classes[0].xp,0);assert.equal(out.classes[1].xp,0,'casts give no XP');assert.equal(out.classes[2].xp,0);assert.equal(out.masteries,undefined);
});
test('character XP is permanent per class; there is no class advancement or its cost',()=>{
 const r=game(),out=json(r,`(()=>{setCharacterLevel(16,playerHero());save();const xp0=party.buildSystem.permanent.classes[0].xp;__EMBERWILD_CHARACTER_LEVEL.gainCharacterXp(playerHero(),200);state.gold=5000;state.ore=100;state.materials['怨念碎片']=10;changePlayerClass(1);changePlayerClass(0);return {gold:state.gold,ore:state.ore,material:state.materials['怨念碎片'],advance:typeof advance,permanent:party.buildSystem.permanent.classes[0],xp0};})()`);
 assert.equal(out.advance,'undefined');assert.equal(out.permanent.xp,out.xp0+200,'character XP survives a class change');
 assert.equal(out.gold,5000);assert.equal(out.ore,100);assert.equal(out.material,10,'nothing is charged');
});
test('supported v1 and v2 single-hero saves use the same idempotent migration as version 3',()=>{
 for(const version of [1,2]){const r=game(),out=json(r,`(()=>{setCharacterLevel(5,playerHero());save();const raw=structuredClone(packParty().members[0]);raw.ap=12;raw.stats=[3,0,0];raw.version=${version};delete raw.playerId;const ids=raw.bag.map(g=>g.id),lv=raw.lv,xp=raw.xp;loadParty(raw);const first=structuredClone(packParty());loadParty(first);return {first:first.buildSystem,second:party.buildSystem,ids,after:state.bag.map(g=>g.id),lv,xp,level:playerHero().lv,exp:playerHero().xp,stats:playerHero().stats};})()`);assert.deepEqual(out.first,out.second);assert.deepEqual(out.ids,out.after);assert.equal(out.level,out.lv);assert.equal(out.exp,out.xp);assert.equal(out.stats,undefined);}
});
test('old all-companion formations preserve their three active members across migration and copies',()=>{
 const r=game(),out=json(r,`(()=>{for(const id of [10,11,12])recruitCompanion(id);party.active=[10,11,12];const raw=structuredClone(packParty());delete raw.buildSystem;loadParty(raw);copyTeamPlan();switchTeamPlan('team-2');loadParty(packParty());return {active:party.active,plan:__EMBERWILD_TEAMS.plan(),valid:__EMBERWILD_TEAMS.valid()};})()`);assert.deepEqual(out.active,[10,11,12]);assert.equal(out.plan.playerActive,false);assert(out.valid);
});
test('material unlock failure preserves resources and leave the live configuration intact',()=>{
 const r=game(),out=json(r,`(()=>{const d=exportableBalance();d.classes[0].skills[1].unlockConditions={characterLevel:0,quests:['tutorial'],materials:[{name:'鍛鐵',quantity:2}]};applyBalanceConfig(d);setCharacterLevel(5,playerHero());playerHero().tutorial=3;save();const before=structuredClone(packParty());save=()=>false;const unlock=unlockTeamSkill('core',1);return {unlock,before,after:JSON.parse(JSON.stringify(packParty()))};})()`);assert.equal(out.unlock,false);assert.deepEqual(out.after,out.before);
});
test('plan limits retain existing plans; blank plans round-trip and never contain battle-resource snapshots',()=>{
 const r=game(),out=json(r,`(()=>{for(let i=0;i<5;i++)addTeamPlan();const limit=addTeamPlan();switchTeamPlan('team-6');const d=exportableBalance();d.teamSettings.maxPlans=3;applyBalanceConfig(d);const raw=structuredClone(packParty());raw.buildSystem.plans[0].hp=9999;raw.buildSystem.plans[0].actorCooldowns={};loadParty(raw);return {limit,plans:party.buildSystem.plans,job:__EMBERWILD_TEAMS.plan().job,count:party.buildSystem.plans.length,keys:Object.keys(party.buildSystem.plans[0])};})()`);assert.equal(out.limit,false);assert.equal(out.count,6);assert.equal(out.job,null);assert(!out.keys.includes('hp'));assert(!out.keys.includes('actorCooldowns'));
});
test('balance edits check every plan before mutation, expand new skill arrays, and roll back a failed save',()=>{
 const r=game(),out=json(r,`(()=>{
  setCharacterLevel(5,playerHero());save();copyTeamPlan();
  const settings=exportableBalance(),before=structuredClone(packParty());let rejected=0;
  for(const edit of [d=>canonicalSkill(d,0,'core',0).unlockConditions={characterLevel:0,quests:[],materials:[],bossKills:[{mapIndex:0,count:0}],eliteKills:[],bossEquipment:[]}]){const d=structuredClone(settings);edit(d);try{applyBalanceConfig(d)}catch{rejected++}}
  const kept=JSON.stringify(exportableBalance())===JSON.stringify(settings),afterRejected=structuredClone(packParty());
  const added=structuredClone(settings),sk=structuredClone(added.classes[0].skills[0]);sk.id='job0-skill6';sk.name='測試新增技能';added.classes[0].skills.push(sk);applyBalanceConfig(added);
  const lengths=party.buildSystem.plans.map(p=>p.skills.length);loadParty(packParty());
  const customRules=exportableBalance(),customBuild=structuredClone(packParty()),customCache=localStorage.getItem(BALANCE_KEY),resetDenied=resetBalanceJSON()===false;
  const resetRules=exportableBalance(),resetBuild=structuredClone(packParty()),resetCache=localStorage.getItem(BALANCE_KEY);
  playerHero().hp=4;playerHero().shield=3;actorCooldowns={'0-0':8};save();
  const stable=structuredClone(packParty()),rules=exportableBalance(),cache=localStorage.getItem(BALANCE_KEY);save=()=>false;
  const d=structuredClone(rules);d.teamSettings.maxPlans=4;let failed=false;try{applyBalanceConfig(d)}catch{failed=true}
  return {rejected,kept,before,afterRejected,lengths,originalLength:settings.classes[0].skills.length,resetDenied,customRules,customBuild,customCache,resetRules,resetBuild,resetCache,failed,stable,after:packParty(),rules,afterRules:exportableBalance(),cache,saved:localStorage.getItem(BALANCE_KEY),cd:actorCooldowns['0-0']};
 })()`);
 assert.equal(out.rejected,1);assert(out.kept);assert.deepEqual(out.afterRejected,out.before);assert.deepEqual(out.lengths,[out.originalLength+1,out.originalLength+1]);assert(out.resetDenied);assert.deepEqual(out.resetRules,out.customRules);assert.deepEqual(out.resetBuild,out.customBuild);assert.equal(out.resetCache,out.customCache);assert(out.failed);assert.deepEqual(out.after,out.stable);assert.deepEqual(out.afterRules,out.rules);assert.equal(out.saved,out.cache);assert.equal(out.cd,8);
});
