const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const root=path.resolve(__dirname,'..');
const d=require('../data/balance.json');
const M=require('../js/items/material-economy-model.js');
const json=(r,s)=>JSON.parse(r.run('JSON.stringify('+s+')'));
test('every map gives recommended gear level ×20 dust per 720 defeated monsters, and map 0 gives six iron',()=>{
 for(const [i,m] of d.balanceSettings.maps.catalog.entries()){const y=M.expected(d,i);assert(Math.abs(y.dust-m.recommendedGearLevel*20)<1e-9,m.name);for(const rule of d.balanceSettings.drops.entries.filter(x=>x.id.startsWith('base_dust_map'+i+'_')))assert(rule.independent&&rule.chanceByDifficulty.every(x=>x>=0&&x<=1));}
 const legacy={...d,lifeSkills:{obsolete:true}},Document=require('../js/balance/balance-document.js');assert(!Object.hasOwn(Document.migrate(legacy,d),'lifeSkills'));
 const y=M.expected(d,0);assert(Math.abs(y.ore-6)<1e-10);assert.equal(y.eliteShare,.06);
 const edited=structuredClone(d);edited.balanceSettings.maps.catalog[0].recommendedGearLevel=60;edited.balanceSettings.maps.catalog[0].eliteChance=.25;M.calibrateDust(edited);assert(Math.abs(M.expected(edited,0).dust-1200)<1e-8);
});
test('two million seeded per-kill draws agree with theoretical independent material yields',t=>{
 let seed=8913;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),N=2000000,mix=M.killMix(d,0),rules=d.balanceSettings.drops.entries.filter(r=>r.enabled&&r.independent&&(r.type==='ore'||r.type==='material'&&r.key==='粉塵')),totals={dust:0,ore:0};
 for(let i=0;i<N;i++){let t=random(),x=mix.at(-1);for(const m of mix){t-=m.share;if(t<=0){x=m;break;}}for(const r of rules)if(r.sources.includes(x.id)&&r.kinds.includes(x.kind)&&random()<r.chanceByDifficulty[0])totals[r.type==='ore'?'ore':'dust']+=r.quantityMin+Math.floor(random()*(r.quantityMax-r.quantityMin+1));}
 t.diagnostic(JSON.stringify({kills:N,dustPerHour:totals.dust/N*720,orePerHour:totals.ore/N*720}));
 assert(Math.abs(totals.dust/N*720-100)<1.5,JSON.stringify(totals));assert(Math.abs(totals.ore/N*720-6)<.3,JSON.stringify(totals));
});
