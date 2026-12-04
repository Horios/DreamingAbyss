'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {loadRuntime}=require('./headless-runtime.cjs');
function game(){const r=loadRuntime(process.cwd());r.ctx.setTimeout=fn=>setImmediate(fn);r.run(`selectSaveSlot(1);start(0);closeModal();clearInterval(timer);grantCompanionTicket(13);useCompanionRecruitmentTicket(13);closeModal();party.active=[0,13];syncParty();`);return r;}
/* ai-studio 288a871: character XP comes from kills. Every active member gains it per defeated monster
   (normal 1 / elite 3 / BOSS 10); finishing an encounter grants nothing extra; reserves gain none. */
const kill=kind=>`spawnGroup();globalThis.k=foes[0];k.kind='${kind}';k.hp=0;rewardGroupKill(k);`;
test('active companions earn character XP per kill by monster kind; reserves and encounter ends give none',()=>{
 const r=game();
 r.run(`grantCompanionTicket(10);useCompanionRecruitmentTicket(10);closeModal();party.active=[0,13];syncParty();startSelectedExploration();globalThis.h=partyMember(13);globalThis.before=characterXp(h);`);
 r.run(kill('normal')+'rewardGroupKill(k);');assert.equal(r.run('characterXp(h)-before'),1,'one kill, rewarded once');assert.equal(r.run('characterXp(partyMember(10))'),0);
 r.run(`EmberwildBattleSummary.finish('victory');EmberwildBattleSummary.finish('wipe');`);assert.equal(r.run('characterXp(h)-before'),1);
 assert.match(r.run('partnerRosterView()'),/人物等級 Lv\.1 \/ 10 · 經驗 1 \/ 120/);
 r.run(kill('elite'));assert.equal(r.run('characterXp(h)-before'),4);r.run(kill('boss'));assert.equal(r.run('characterXp(h)-before'),14);
 r.run(`save();loadParty(structuredClone(packParty()))`);assert.equal(r.run('characterXp(partyMember(13))'),14);
 assert.deepEqual(r.errors,[]);
});
test('kill XP unlocks companion skills, skill use gives no XP and the cap holds',()=>{
 const r=game();r.run(`startSelectedExploration();globalThis.h=partyMember(13);globalThis.M=__EMBERWILD_CHARACTER_LEVEL;h.companionLevel.xp=[1,2,3,4,5,6,7].reduce((n,l)=>n+M.levelStepCost(l),0)-1;syncParty();globalThis.reviveIndex=__EMBERWILD_SKILLS.byId('partner13-core19').adapter.index;globalThis.before=h.skills[reviveIndex];`+kill('normal'));
 assert.equal(r.run('characterLevel(h)'),8);assert.equal(r.run('before'),0);assert(r.run('h.skills[reviveIndex]'),'v0.261: 復活 opens at Lv.8');
 assert.equal(r.run('M.levelSettings().skillUseXp'),undefined);
 r.run(`h.companionLevel.xp=M.maxCharacterXp();`+kill('boss'));assert.equal(r.run('characterXp(h)'),r.run('M.maxCharacterXp()'));assert.match(r.run('partnerRosterView()'),/已達上限/);assert.deepEqual(r.errors,[]);
});
test('foreground and offline settlement award identical companion character XP',async()=>{
 const a=game(),b=game();
 for(const r of [a,b])r.run(`globalThis.rng=12345;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);startSelectedExploration();save();`);
 for(let i=0;i<60000;i+=50){a.advance(50);a.run('tick()');}b.advance(60000);await b.run('EmberwildOffline.settle()');
 assert(a.run('state.totalKills')>0);assert(a.run('characterXp(partyMember(13))')>0);assert.equal(b.run('characterXp(partyMember(13))'),a.run('characterXp(partyMember(13))'));assert.equal(b.run('EmberwildOffline.failed'),false);assert.deepEqual(a.errors,[]);assert.deepEqual(b.errors,[]);
});
