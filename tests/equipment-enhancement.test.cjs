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
test('published table: fixed bases, +1..+5 cumulative fixed gains and null gains from +6 to +12',()=>{
  assert.equal(MAX,5);
  assert.deepEqual(BASE,{weaponAttack:3,armorHp:8,armorDefense:2,offhandAttack:1,offhandHp:3,offhandDefense:2,accessoryAttack:1,accessoryHp:3});
  for(let n=1;n<=5;n++)assert.deepEqual(E.levels[n-1].stats,{weapon:{atk:2*n},armor:{hp:5*n,def:n},attackHp:{atk:n,hp:3*n},defense:{def:n}},'+'+n);
  assert.equal(E.levels.length,12);
  for(let n=6;n<=12;n++){const row=E.levels[n-1];assert.equal(row.stats,null,'+'+n);assert.equal(row.tokenBonus,null,'+'+n);for(const k of ['cost','successRate','failure'])assert.ok(k in row,'+'+n+' keeps '+k);}
  for(const k of ['baseBonus','statPerLevel','flatStatsPerLevel','flatStatsPerEquipmentLevel','orePerTierPerLevel','dustPerTierPerLevelAboveStart'])assert.equal(Object.hasOwn(E,k),false,k);
  assert.equal(E.levels.some(x=>Object.hasOwn(x,'baseBonus')),false);
});
test('shared formula adds gains only to base stats above zero',()=>{
  const L=E.levels;
  assert.deepEqual(curve.enhancedGearStats({atk:3,hp:0,def:0},5,'weapon',L),{hp:0,atk:13,def:0});
  assert.deepEqual(curve.enhancedGearStats({atk:0,hp:8,def:2},3,'armor',L),{hp:23,atk:0,def:5});
  assert.deepEqual(curve.enhancedGearStats({atk:1,hp:0,def:0},2,'attackHp',L),{hp:0,atk:3,def:0});
  assert.deepEqual(curve.enhancedGearStats({atk:0,hp:0,def:2},4,'defense',L),{hp:0,atk:0,def:6});
  assert.deepEqual(curve.enhancedGearStats({atk:3,hp:0,def:0},0,'weapon',L),{hp:0,atk:3,def:0});
  assert.equal(curve.enhanceProfile(2,{def:2}),'defense');assert.equal(curve.enhanceProfile(2,{atk:1,hp:3}),'attackHp');assert.equal(curve.enhanceProfile(3,{atk:1,hp:3}),'attackHp');
});
