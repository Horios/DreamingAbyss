const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {loadRuntime}=require('./headless-runtime.cjs');
const {restoreClassSkills}=require('./legacy-class-skills.cjs');
const game=job=>{const r=loadRuntime(path.resolve(__dirname,'..'));r.run(`selectSaveSlot(1);start(${job});closeModal();`);return r;};
const json=(r,s)=>JSON.parse(r.run('JSON.stringify('+s+')'));
test('v0.248: four classes keep one native active (plus the existing level-three unlock) at LV1/3/5 and creation previews use canonical descriptions',()=>{
 for(let job=0;job<4;job++){const r=game(job);for(const lv of [1,3,5]){r.run(`setClassMasteryLevel(${lv}-1);save();`);assert.equal(json(r,'state.skills').filter(Boolean).length,1+(job>=1&&lv>=3?1:0));// v0.136: the mage's tutorial-gated skill no longer waits for the removed intro quest
  assert.equal(json(r,'state.active').length,3);assert.equal(json(r,'state.procSlots').length,2,'v0.168: every slot from the start');assert.equal(json(r,'state.supportSlots').length,3,'v0.212: support skills share the three active slots');}const s=json(r,'__EMBERWILD_SKILLS.system()'),html=r.run(`creationSkillPreview(${job})`);for(const row of s.classRules[job].initial){const sk=s.definitions.find(x=>x.id===row.skillId);assert(html.includes(sk.name));assert(html.includes(sk.description));}assert(!html.includes('熟練'));}
});
test('skill IDs configure three active slots, reject duplicates/types/locked sources and survive reload',()=>{
 const r=game(1);r.run(restoreClassSkills);r.run('setClassMasteryLevel(4);save();configureSkill("active",1,"class1-initial1");configureSkill("active",2,"class1-initial2")');assert.deepEqual(json(r,'state.skillLoadout.active'),['class1-initial0','class1-initial1','class1-initial2']);assert.equal(r.run('configureSkill("proc",0,"class1-initial0")'),false);assert.equal(r.run('configureSkill("active",0,"job1-core0")'),false);r.run('loadParty(JSON.parse(JSON.stringify(packParty())))');assert.deepEqual(json(r,'state.skillLoadout.active'),['class1-initial0','class1-initial1','class1-initial2']);r.run('configureSkill("active",1,"class1-initial0")');assert.deepEqual(json(r,'state.skillLoadout.active'),[null,'class1-initial0','class1-initial2']);
});
test('higher class mastery no longer adds the former second-class choices (v0.248) and keeps the native skill',()=>{
 const r=game(0);r.run('setClassMasteryLevel(19);state.mastery.sword=100000;save()');assert.equal(json(r,'state.active').length,3);assert.equal(json(r,'state.procSlots').length,2);assert.equal(json(r,'state.supportSlots').length,3,'v0.212: support skills share the three active slots');assert.equal(r.run('__EMBERWILD_SKILLS.learned(state,__EMBERWILD_SKILLS.byId("job0-core4"))'),false);assert.equal(r.run('__EMBERWILD_SKILLS.learned(state,__EMBERWILD_SKILLS.byId("class0-initial2"))'),true);
});
// 只保留第一張地圖時刪除了 hidden 夥伴技能，技能位置編號改變；依決定不再相容此版本以前的舊存檔。
test('legacy fixtures migrate without losing gear and repeated reloads do not refund twice',{skip:'舊存檔的技能位置編號已失效（不再相容）'},()=>{
 const r=game(0);for(let j=0;j<4;j++){r.ctx.fixture=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/legacy-skills-job'+j+'.json')));r.run('loadParty(fixture)');assert.equal(r.run('state.job'),j);assert.equal(r.run('state.bag.length'),r.ctx.fixture.members[0].bag.length);const gems=json(r,'state.gems');r.run('loadParty(JSON.parse(JSON.stringify(packParty())))');assert.deepEqual(json(r,'state.gems'),gems);}
});
test('companions use every unlocked skill automatically and remain compatible with save validators',()=>{
 const r=game(0);r.run('recruitCompanion(10);closeModal();setPartyClassMasteryLevel(7);party.active=[0,10];save()');/* v0.226: 洛恩 has 裂地斬 and 嘲諷 from the start. */assert.deepEqual(json(r,'partyMember(10).active'),[7,17]);assert.deepEqual(json(r,'partyMember(10).procSlots'),[8]);assert.equal(r.run('setCompanionSkillEnabled(10,"core",7,false)'),false);r.run('loadParty(JSON.parse(JSON.stringify(packParty())))');assert.deepEqual(json(r,'partyMember(10).procSlots'),[8]);
});

test('quest acquisition, mastery and weapon requirements remain independent of slot configuration',()=>{
 const r=game(1);r.run(`setClassMasteryLevel(7);party.story.quests.goddess_intro={done:true};save();`);assert.equal(r.run('__EMBERWILD_SKILLS.learned(state,__EMBERWILD_SKILLS.byId("job1-core1"))'),true);assert.equal(r.run('configureSkill("active",1,"job1-core1")'),true);r.run(`globalThis.doc=exportableBalance();doc.skillSystem.definitions.find(s=>s.id==='job1-core1').requiredMastery='fire';doc.skillSystem.definitions.find(s=>s.id==='job1-core1').requiredMasteryLevel=50;applyBalanceConfig(doc,{persist:false});delete party.buildSystem.permanent.unlocks['1:core:1'];__EMBERWILD_SKILLS.refreshAll();`);assert.equal(r.run('__EMBERWILD_SKILLS.learned(state,__EMBERWILD_SKILLS.byId("job1-core1"))'),false);assert.equal(r.run('configureSkill("active",1,"job1-core1")'),false);
});
test('team copies preserve stable loadouts and share gem ownership without granting a second copy',()=>{
 const r=game(1);r.run(restoreClassSkills);r.run(`setClassMasteryLevel(4);save();configureSkill('active',1,'class1-initial1');copyTeamPlan();configureSkill('active',1,null);switchTeamPlan('team-2');`);assert.equal(r.run('state.skillLoadout.active[1]'),'class1-initial1');const gems=json(r,'state.gems');r.run(`switchTeamPlan('team-1');switchTeamPlan('team-2');loadParty(packParty());`);assert.deepEqual(json(r,'state.gems'),gems);assert.equal(r.run('state.skillLoadout.active[1]'),'class1-initial1');
});
