const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const curve=require('../js/balance/progression-model.js');
const root=path.resolve(__dirname,'..');
const json=(r,code)=>JSON.parse(r.run('JSON.stringify('+code+')'));
const CFG=require('../data/balance.json').balanceSettings.equipment;
const E=CFG.enhance;
const MAX=E.maxLevel;
const BASE=CFG.baseStats;
const sure="Math.random=()=>0;";
test('published table: every reachable level has non-decreasing gains and later rows keep their rules',()=>{
  assert.ok(Number.isInteger(MAX)&&MAX>=1&&MAX<=E.levels.length);
  for(const [k,v] of Object.entries(BASE))assert.ok(Number.isFinite(v)&&v>=0,k);
  const total=row=>Object.values(row.stats).flatMap(o=>Object.values(o)).reduce((n,x)=>n+x,0);
  for(let n=2;n<=MAX;n++)assert.ok(total(E.levels[n-1])>=total(E.levels[n-2]),'+'+n);
  for(const [i,row] of E.levels.entries())for(const k of ['cost','successRate','failure'])assert.ok(k in row,'+'+(i+1)+' keeps '+k);
  for(const k of ['baseBonus','statPerLevel','flatStatsPerLevel','flatStatsPerEquipmentLevel','orePerTierPerLevel','dustPerTierPerLevelAboveStart'])assert.equal(Object.hasOwn(E,k),false,k);
  assert.equal(E.levels.some(x=>Object.hasOwn(x,'baseBonus')),false);
});
test('shared formula adds gains only to base stats above zero',()=>{
  // 固定輸入：每級累計加成，不受目前平衡數值影響
  const L=[1,2,3,4,5].map(n=>({stats:{weapon:{atk:2*n},armor:{hp:5*n,def:n},attackHp:{atk:n,hp:3*n},defense:{def:n}}}));
  assert.deepEqual(curve.enhancedGearStats({atk:3,hp:0,def:0},5,'weapon',L),{hp:0,atk:13,def:0});
  assert.deepEqual(curve.enhancedGearStats({atk:0,hp:8,def:2},3,'armor',L),{hp:23,atk:0,def:5});
  assert.deepEqual(curve.enhancedGearStats({atk:1,hp:0,def:0},2,'attackHp',L),{hp:0,atk:3,def:0});
  assert.deepEqual(curve.enhancedGearStats({atk:0,hp:0,def:2},4,'defense',L),{hp:0,atk:0,def:6});
  assert.deepEqual(curve.enhancedGearStats({atk:3,hp:0,def:0},0,'weapon',L),{hp:0,atk:3,def:0});
  assert.equal(curve.enhanceProfile(2,{def:2}),'defense');assert.equal(curve.enhanceProfile(2,{atk:1,hp:3}),'attackHp');assert.equal(curve.enhanceProfile(3,{atk:1,hp:3}),'attackHp');
});
