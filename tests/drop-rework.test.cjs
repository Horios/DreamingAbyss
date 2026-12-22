const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const seed=require('./balance-runtime-doc.cjs')();
const root=path.resolve(__dirname,'..');
const D=require('../js/world/drop-rework-model.js');
const json=(r,s)=>JSON.parse(r.run('JSON.stringify('+s+')'));
const entries=seed.balanceSettings.drops.entries;
const monsters=seed.balanceSettings.monsters.catalog;
test('data: obsolete shared drops are gone and every gear and gem pool passes the pool rules',()=>{
 for(const e of entries){assert(!D.isObsolete(e),'obsolete rule '+e.id);assert.notEqual(e.type,'item','monsters drop no consumables: '+e.id);}
 for(const p of entries.filter(e=>e.type==='monsterGear'||e.type==='gemPool')){assert(p.pool.length>=1,p.id);assert.deepEqual(D.ruleIssues(p,{forms:seed.equipmentForms}),[]);}
 const kinds=new Set(entries.filter(e=>e.type==='gemPool').flatMap(e=>e.pool.map(p=>p.key)));assert([...kinds].length&&[...kinds].every(k=>/^gem-(attack|speed|crit|life|guard)-[123]$/.test(k)));
});

test('gem craft plan uses lower gems first and fills tier-2 shortfall from tier-1',()=>{
  const D=require('../js/world/drop-rework-model.js'),S={multiplier:1.5,baseDustByTargetTier:[0,48,540]};
  const two=D.gemCraftPlan(S,[5,0,0],2,3,1000);
  assert.deepEqual([two.ok,two.use,two.dust],[true,[3,0],216]);
  const three=D.gemCraftPlan(S,[4,1,0],3,3,10000);
  assert.deepEqual([three.ok,three.use,three.mid,three.dust],[true,[2,1],2,810*3+72*2]);
  assert.equal(D.gemCraftPlan(S,[1,0,0],3,2,1e6).reason,'下級寶石不足');
  assert.equal(D.gemCraftPlan(S,[9,9,0],3,1,10).reason,'寶石粉塵不足');
  assert.equal(D.gemCraftMax(S,[10,2,0],3,810*4+72*2),4);
  assert.equal(D.gemCraftMax(S,[10,0,0],2,1e9),10);
});
