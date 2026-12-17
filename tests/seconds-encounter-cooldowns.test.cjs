const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {performance}=require('node:perf_hooks');
const root=path.resolve(__dirname,'..');
const S=require('../js/combat/seconds-schema.js');
const doc=require('./balance-runtime-doc.cjs')();
const json=(r,x)=>JSON.parse(r.run('JSON.stringify('+x+')'));
const step=r=>{r.run('DreamingAbyssSecondsCombat.step();if(document.getElementById("modal")?.open)closeModal();');};
function untilPhase(r,phase,limit=20000){for(let i=0;i<limit&&r.run('DreamingAbyssSecondsCombat.phase')!==phase;i++){r.run('for(const e of foes)e.hp=Math.min(e.hp,1);');step(r);}assert.equal(r.run('DreamingAbyssSecondsCombat.phase'),phase);}
function untilNewEncounter(r,limit=20000){const start=r.run('DreamingAbyssSecondsCombat.pack().encounterStart');for(let i=0;i<limit;i++){step(r);if(r.run('DreamingAbyssSecondsCombat.pack().encounterStart')!==start&&r.run('foes.some(e=>e.hp>0)'))return;}assert.fail('no new encounter');}
test('every active and support skill in the published data has an explicit initial cooldown no longer than its reuse cooldown',()=>{
 const active=doc.skillSystem.definitions.filter(s=>['active','support'].includes(s.type));
 assert(active.length>10);
 for(const s of active){const t=s.timing;assert(Number.isFinite(t.initialCooldownSeconds),s.id);assert(t.initialCooldownSeconds>=0&&t.initialCooldownSeconds<=t.cooldownSeconds,s.id);}
 // Not one shared value: roles get different openings.
 assert(new Set(active.map(s=>s.timing.initialCooldownSeconds)).size>4);
});
test('data without an initial cooldown uses the role rule instead of becoming instantly ready',()=>{
 const blast=structuredClone(doc.skillSystem.definitions.find(s=>s.id==='mage-fireball'));delete blast.timing.initialCooldownSeconds;
 assert.equal(S.initialCooldownRole(blast),'area');assert(S.initialCooldownSeconds(blast)>0);
 const shield=structuredClone(doc.skillSystem.definitions.find(s=>s.type==='active'&&s.effect==='shield'));delete shield.timing.initialCooldownSeconds;
 assert.equal(S.initialCooldownSeconds(shield),0,'emergency defense stays immediate');
 const old=structuredClone(doc);for(const s of old.skillSystem.definitions)delete s.timing.initialCooldownSeconds;delete old.balanceSettings.meta.combatTimingVersion;
 const filled=S.normalize(old);for(const s of filled.skillSystem.definitions.filter(s=>['active','support'].includes(s.type)))assert.equal(s.timing.initialCooldownSeconds,S.defaultInitialCooldownSeconds(s),s.id);
 const bad=structuredClone(doc);bad.skillSystem.definitions[0].timing.initialCooldownSeconds=-1;assert.throws(()=>S.validate(bad));
});
test('cooldown reduction applies percent then fixed, diminishes below the threshold and keeps the floor',()=>{
 const c=S.defaultCooldownReduction();assert.deepEqual(c,doc.balanceSettings.combat.seconds.cooldownReduction);
 const pct={...c,sources:{...c.sources,affixAll:{mode:'percent',value:10}}};
 assert.equal(S.applyCooldownReduction(12,{affixAll:3,fixedAll:1},pct,.3),5.4,'12 × 70% − 3');
 assert.equal(S.applyCooldownReduction(12,{fixedAll:3},c,.3),4,'12 − 9 = 3 → 5 − 2 × 0.5');
 assert.equal(S.applyCooldownReduction(12,{fixedAll:10},c,.3),2,'never below 2 s');
 assert.equal(S.applyCooldownReduction(1.5,{fixedAll:2},c,.3),1.5,'a shorter own cooldown is kept');
 assert.equal(S.applyCooldownReduction(21,{},c,.3),21);
 const bad=structuredClone(doc);bad.balanceSettings.combat.seconds.cooldownReduction.sources.enemyDeath.mode='turns';assert.throws(()=>S.validate(bad));
});
