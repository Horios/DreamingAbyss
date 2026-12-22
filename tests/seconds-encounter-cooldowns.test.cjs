const test=require('node:test');
const assert=require('node:assert/strict');
const S=require('../js/combat/seconds-schema.js');
const doc=require('./balance-runtime-doc.cjs')();
test('every active and support skill in the published data has an explicit initial cooldown no longer than its reuse cooldown',()=>{
 const active=doc.skillSystem.definitions.filter(s=>['active','support'].includes(s.type));
 for(const s of active){const t=s.timing;assert(Number.isFinite(t.initialCooldownSeconds),s.id);assert(t.initialCooldownSeconds>=0&&t.initialCooldownSeconds<=t.cooldownSeconds,s.id);}
});
test('data without an initial cooldown uses the role rule instead of becoming instantly ready',()=>{
 const blast={id:'t-area',type:'active',effect:'damage',target:'enemies',maxTargets:3,timing:{cooldownSeconds:8,castSeconds:0,mpCost:1}};
 assert.equal(S.initialCooldownRole(blast),'area');assert(S.initialCooldownSeconds(blast)>0);
 const shield={id:'t-shield',type:'active',effect:'shield',target:'self',maxTargets:1,timing:{cooldownSeconds:8,castSeconds:0,mpCost:1}};
 assert.equal(S.initialCooldownSeconds(shield),0,'emergency defense stays immediate');
 const old=structuredClone(doc);for(const s of old.skillSystem.definitions)delete s.timing.initialCooldownSeconds;delete old.balanceSettings.meta.combatTimingVersion;
 const filled=S.normalize(old);for(const s of filled.skillSystem.definitions.filter(s=>['active','support'].includes(s.type)))assert.equal(s.timing.initialCooldownSeconds,S.defaultInitialCooldownSeconds(s),s.id);
 const bad=structuredClone(doc);bad.skillSystem.definitions[0].timing.initialCooldownSeconds=-1;assert.throws(()=>S.validate(bad));
});
test('cooldown reduction applies percent then fixed, diminishes below the threshold and keeps the floor',()=>{
 const c=S.defaultCooldownReduction();
 const pct={...c,sources:{...c.sources,affixAll:{mode:'percent',value:10}}};
 assert.equal(S.applyCooldownReduction(12,{affixAll:3,fixedAll:1},pct,.3),5.4,'12 × 70% − 3');
 assert.equal(S.applyCooldownReduction(12,{fixedAll:3},c,.3),4,'12 − 9 = 3 → 5 − 2 × 0.5');
 assert.equal(S.applyCooldownReduction(12,{fixedAll:10},c,.3),2,'never below 2 s');
 assert.equal(S.applyCooldownReduction(1.5,{fixedAll:2},c,.3),1.5,'a shorter own cooldown is kept');
 assert.equal(S.applyCooldownReduction(21,{},c,.3),21);
 const bad=structuredClone(doc);bad.balanceSettings.combat.seconds.cooldownReduction.sources.enemyDeath.mode='turns';assert.throws(()=>S.validate(bad));
});
