const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {loadRuntime}=require('./headless-runtime.cjs'),Schema=require('../js/skills/skill-effect-schema.js');
const root=path.resolve(__dirname,'..'),json=(r,s)=>JSON.parse(r.run('JSON.stringify('+s+')'));
function game(){
 const r=loadRuntime(root);r.run(`selectSaveSlot(1);start(0);closeModal();setClassMasteryLevel(29,playerHero());syncParty();recruitCompanion(10);closeModal();party.active=[0,10];globalThis.testFoe=(id='fx-foe')=>({id,name:'測試敵人',monsterId:'fx-monster',kind:'normal',hp:1000,maxhp:1000,shield:0,atk:10,def:0,element:'physical',race:'beast',lv:30,turn:0,crit:0,evasion:0});foes=[testFoe()];globalThis.applyTestDoc=(d,options={persist:false})=>{for(const sk of d.skillSystem.definitions)if(sk.adapter.kind==='core'){const row=d.classes[sk.adapter.job].skills[sk.adapter.index];if(row)Object.assign(sk,row,{id:sk.id,type:row.activation});}const enemies=foes,health=party.members.map(h=>[h.hp,h.shield]);foes=[];const result=applyBalanceConfig(d,options);foes=enemies;party.members.forEach((h,i)=>{[h.hp,h.shield]=health[i];});if(result===false)throw Error('測試匯入未成功');return result;};globalThis.testSlot=0;globalThis.addTestSkill=(fields)=>{const d=exportableBalance();const i=d.classes[0].skills.length;d.classes[0].skills.push({id:'test-'+i,name:'效果測試',activation:'active',usageScope:'shared',requiredLevel:1,cooldown:3,power:1,powerPerLevel:0,effect:'damage',element:'physical',maxTargets:1,requiresAdvanced:false,...fields});const row=d.classes[0].skills[i];d.skillSystem.definitions.push({...row,type:row.activation,jobs:[0],adapter:{job:0,index:i,kind:'core'},sources:[{type:'class',level:1}],partnerId:null,weaponTypes:[],mastery:null,requiredMastery:null,requiredMasteryLevel:0,unlockConditions:EmberwildSkillSystem.emptyConditions()});d.skillSystem.classRules[0].initial.push({skillId:row.id,level:1});applyTestDoc(d,{persist:false});const enemies=foes;foes=[];if(!configureSkill(row.activation,row.activation==='proc'?0:globalThis.testSlot++%3,row.id))throw Error('測試技能未能配置');foes=enemies;return i;};Math.random=()=>.99;`);return r;
}
test('configured skill descriptions show only the effective target and preserve proc rules',()=>{
 const r=game();r.run(`globalThis.fx=addTestSkill({effect:'heal',target:'allies',hitCount:3});`);
 const text=r.run('coreSkillDetail(0,fx,playerHero())');assert.equal((text.match(/ · 目標 /g)||[]).length,1);assert(text.includes('我方全體'));assert(!text.includes('3 段'));
 r.run(`globalThis.procFx=addTestSkill({effect:'revive',activation:'proc',requiredLevel:3,procBaseChance:.5,procChancePerLevel:0});`);const procText=r.run('coreSkillDetail(0,procFx,playerHero())');assert(procText.includes('冷卻 無'));assert(procText.includes('需求人物等級 Lv.4'));assert(procText.includes('普攻觸發率'));
});
test('schema rejects invalid ranges and incompatible targets',()=>{
 for(const field of [{hitCount:0},{hitCount:1.5},{hitCount:21},{target:'allies'},{reviveHpRatio:0}])assert(Schema.validateSkill({effect:'damage',...field}).length);
 assert.equal(Schema.validateSkill({effect:'damage',hitCount:3,target:'enemies'}).length,0);
 assert.deepEqual(Schema.EFFECTS,['damage','drain','heal','shield','revive']);
});
test('multi-hit resolves each hit with the normal damage profile and stops at death',()=>{
 const r=game(),out=json(r,`(()=>{const h=playerHero(),i=addTestSkill({hitCount:3,baseCritRate:.25,baseCritDamage:2,defensePenetration:7,defenseIgnore:.2});let calls=[];const original=resolveHit;resolveHit=(e,amount,caster,element,crit,options)=>{calls.push(options);return original(e,amount,caster,element,crit,options);};castPartySkill(h,i,battleStats(h));const profile=skillCombatProfile(h,i),count=calls.length,first=calls[0];calls=[];foes=[testFoe()];foes[0].hp=1;castPartySkill(h,i,battleStats(h));return {count,first,profile,afterDeath:calls.length,dead:foes[0].hp};})()`);
 assert.equal(out.count,3);assert.equal(out.first.critDamage,out.profile.critDamage);assert.equal(out.first.defensePenetration,out.profile.defensePenetration);assert.equal(out.first.defenseIgnore,out.profile.defenseIgnore);assert.equal(out.afterDeath,1);assert.equal(out.dead,0);
});
test('party heal and shield target all active allies and dead allies remain dead',()=>{
 const r=game(),out=json(r,`(()=>{const h=playerHero(),ally=partyMember(10),i=addTestSkill({effect:'heal',target:'allies',power:10});h.hp=1;ally.hp=1;castPartySkill(h,i,battleStats(h));const healed=[h.hp>1,ally.hp>1];ally.hp=0;castPartySkill(h,i,battleStats(h));const stillDead=ally.hp;const s=addTestSkill({effect:'shield',target:'allies',power:2});h.shield=0;ally.shield=0;ally.hp=1;castPartySkill(h,s,battleStats(h));return {healed,stillDead,shields:[h.shield>0,ally.shield>0]};})()`);
 assert.deepEqual(out,{healed:[true,true],stillDead:0,shields:[true,true]});
});
test('revival selects active dead companions only and returns false without targets; reserve units stay dead',()=>{
 const r=game(),out=json(r,`(()=>{foes=[];recruitCompanion(13);closeModal();party.active=[0,10];foes=[testFoe()];const h=playerHero(),ally=partyMember(10),reserve=partyMember(13),i=addTestSkill({effect:'revive',target:'fallenAllies',reviveHpRatio:.5});ally.hp=reserve.hp=0;ally.shield=99;const first=castPartySkill(h,i,battleStats(h)),hp=ally.hp,max=stats(ally).hp,shield=ally.shield,again=castPartySkill(h,i,battleStats(h));return {first,hp,max,shield,reserve:reserve.hp,again};})()`);
 assert.equal(out.first,true);assert.equal(out.hp,Math.round(out.max*.5));assert.equal(out.shield,0);assert.equal(out.reserve,0);assert.equal(out.again,false);
});
test('monster assignment casts common effects and obeys its action cooldown, while core guards reject unlearned skills',()=>{
 const r=game(),out=json(r,`(()=>{const h=playerHero(),i=addTestSkill({hitCount:2,cooldown:3}),doc=exportableBalance();doc.balanceSettings.monsters.catalog[0].skillAssignments=[{skillId:'test-'+i}];applyTestDoc(doc);const e=testFoe();e.monsterId=doc.balanceSettings.monsters.catalog[0].id;foes=[e];const first=performSharedEnemyAction(e),next=performSharedEnemyAction(e);h.skills[i]=0;const denied=castPartySkill(h,i,battleStats(h));return {first,next,denied};})()`);
 assert.deepEqual(out,{first:'skill',next:'attack',denied:false});
});
test('monster common effects use their own side for healing and resurrection',()=>{
 const r=game(),out=json(r,`(()=>{const h=playerHero(),i=addTestSkill({hitCount:2}),e=foes[0];const skill=()=>sharedSkillById('test-'+i);h.hp=stats(h).hp;const before=h.hp;castEnemySharedSkill(e,skill());const damaged=before>h.hp;let d=exportableBalance();Object.assign(d.classes[0].skills[i],{effect:'heal',target:'allies',power:10});applyTestDoc(d,{persist:false});foes.push(testFoe('ally'));foes.forEach(x=>x.hp=100);castEnemySharedSkill(e,skill());const heal=foes.map(x=>x.hp);d=exportableBalance();Object.assign(d.classes[0].skills[i],{effect:'revive',target:'fallen',reviveHpRatio:.5});applyTestDoc(d,{persist:false});foes[1].hp=0;castEnemySharedSkill(e,skill());return {damaged,heal,revived:foes[1].hp};})()`);
 assert.deepEqual(out,{damaged:true,heal:[200,200],revived:500});
});
test('new fields survive export and persisted reload; invalid import leaves runtime untouched',()=>{
 const r=game();r.run(`globalThis.fxIndex=addTestSkill({hitCount:2,target:'enemies'});const d=exportableBalance();applyTestDoc(d,{persist:true});`);
 const saved=json(r,'exportableBalance()'),sk=saved.classes[0].skills.at(-1);assert.equal(sk.hitCount,2);assert.equal(sk.target,'enemies');
 const bad=structuredClone(saved);bad.skillSystem.definitions.find(s=>s.id===bad.classes[0].skills.at(-1).id).hitCount=100;r.ctx.bad=bad;const before=r.run('JSON.stringify(exportableBalance())');r.run('foes=[];');assert.throws(()=>r.run('applyBalanceConfig(bad)'),/hitCount/);assert.equal(r.run('JSON.stringify(exportableBalance())'),before);
 const reload=loadRuntime(root,'index.html',Object.fromEntries(r.values));assert.equal(json(reload,'exportableBalance()').classes[0].skills.at(-1).hitCount,2);assert.deepEqual(reload.errors,[]);assert.deepEqual(json(reload,'exportableBalance().skillSystem'),saved.skillSystem);assert.equal(reload.run('!!party && party.members.length===2 && __EMBERWILD_BOOT_SAVE_ERROR==null'),true);assert(reload.run('playerHero().skillLoadout.active').includes(sk.id));
});
