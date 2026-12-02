'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {loadRuntime}=require('./headless-runtime.cjs');
function game(){const r=loadRuntime(process.cwd());r.ctx.setTimeout=fn=>setImmediate(fn);r.run(`selectSaveSlot(1);start(0);closeModal();clearInterval(timer);grantCompanionTicket(13);useCompanionRecruitmentTicket(13);closeModal();party.active=[0,13];syncParty();`);return r;}
/* ai-studio 288a871: character XP comes from kills. Every active member gains it per defeated monster
   (normal 1 / elite 3 / BOSS 10); finishing an encounter grants nothing extra; reserves gain none. */
const kill=kind=>`spawnGroup();globalThis.k=foes[0];k.kind='${kind}';k.hp=0;rewardGroupKill(k);`;
test('active companions earn character XP per kill by monster kind; reserves and encounter ends give none',()=>{
 const r=game();
 r.run(`grantCompanionTicket(10);useCompanionRecruitmentTicket(10);closeModal();party.active=[0,13];syncParty();startSelectedExploration();globalThis.h=partyMember(13);globalThis.before=classMasteryXp(h);`);
 r.run(kill('normal')+'rewardGroupKill(k);');assert.equal(r.run('classMasteryXp(h)-before'),1,'one kill, rewarded once');assert.equal(r.run('classMasteryXp(partyMember(10))'),0);
 r.run(`EmberwildBattleSummary.finish('victory');EmberwildBattleSummary.finish('wipe');`);assert.equal(r.run('classMasteryXp(h)-before'),1);
 assert.match(r.run('partnerRosterView()'),/人物等級 Lv\.1 \/ 10 · 經驗 1 \/ 120/);
 r.run(kill('elite'));assert.equal(r.run('classMasteryXp(h)-before'),4);r.run(kill('boss'));assert.equal(r.run('classMasteryXp(h)-before'),14);
 r.run(`save();loadParty(structuredClone(packParty()))`);assert.equal(r.run('classMasteryXp(partyMember(13))'),14);
 assert.deepEqual(r.errors,[]);
});
test('kill XP unlocks companion skills, skill use gives no XP and the cap holds',()=>{
 const r=game();r.run(`startSelectedExploration();globalThis.h=partyMember(13);globalThis.M=__EMBERWILD_MASTERY;h.companionMastery.xp=M.masteryStepCost(0)+M.masteryStepCost(1)-1;syncParty();`+kill('normal'));
 assert.equal(r.run('classMasteryLevel(h)'),2);assert(r.run('h.skills[__EMBERWILD_COMPANION_TEST_API.companionPlan(h).proc[0]]'));
 assert.equal(r.run('M.masterySettings().skillUseXp'),0);
 r.run(`h.companionMastery.xp=M.masteryMaxXp();`+kill('boss'));assert.equal(r.run('classMasteryXp(h)'),r.run('M.masteryMaxXp()'));assert.match(r.run('partnerRosterView()'),/已達上限/);assert.deepEqual(r.errors,[]);
});
test('foreground and offline settlement award identical companion mastery',async()=>{
 const a=game(),b=game();
 for(const r of [a,b])r.run(`globalThis.rng=12345;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);startSelectedExploration();save();`);
 for(let i=0;i<60000;i+=50){a.advance(50);a.run('tick()');}b.advance(60000);await b.run('EmberwildOffline.settle()');
 assert(a.run('state.totalKills')>0);assert(a.run('classMasteryXp(partyMember(13))')>0);assert.equal(b.run('classMasteryXp(partyMember(13))'),a.run('classMasteryXp(partyMember(13))'));assert.equal(b.run('EmberwildOffline.failed'),false);assert.deepEqual(a.errors,[]);assert.deepEqual(b.errors,[]);
});
