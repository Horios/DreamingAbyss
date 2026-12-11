const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const model=require('../js/character/companion-model.js');
const progression=require('../js/balance/progression-model.js');
test('Shared rating budgets use natural growth, rounding and level stairs',()=>{
 const classes=progression.defaults.classes,settings=progression.defaults.settings,c=model.defaults(classes,settings),d={...model.defaultPlans[0],rating:'D'},sss={...d,id:1050,rating:'SSS',growthPerLevel:{hp:2,atk:3,def:0}};
 const a=model.totals(d,classes,settings,c.ratings.weights),b=model.totals(sss,classes,settings,c.ratings.weights);assert(b.effectiveGrowth.atk>a.effectiveGrowth.atk);assert(b.effectiveGrowth.hp<a.effectiveGrowth.hp);assert.equal(c.activeLimit,6);assert(c.ratings.maxGrowthGapPercent>=0);// v0.161: class growth was removed, so the default growth budget gap changed; it no longer affects play.assert.equal(c.ratings.maxBaseGapPercent,18);
 const extreme={...sss,growthPerLevel:{hp:100,atk:100,def:100}},warnings=model.warnings([d,extreme],classes,settings,c);assert(warnings.some(x=>x.id===1050&&x.message.includes('差距')));assert(warnings.some(x=>x.id===1050&&x.message.includes('SSS')));assert.equal(extreme.growthPerLevel.atk,100);
 assert.deepEqual(model.definition({...d,growthSteps:[]},classes,settings).growthSteps,[]);
 const custom=structuredClone(settings);const fractional={...d,initialStats:{hp:18.4},growthPerLevel:{hp:2.1},growthSteps:[]},def=model.definition(fractional,classes,custom),budget=l=>({hp:Math.round(def.initialStats.hp+(l-1)*def.growthPerLevel.hp)}),first=budget(1),last=budget(60),actual=model.totals(fractional,classes,custom,c.ratings.weights);assert.equal(actual.baseStats.hp,first.hp);assert.equal(actual.effectiveGrowth.hp,(last.hp-first.hp)/59);
});
