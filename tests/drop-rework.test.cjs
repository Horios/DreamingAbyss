const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const seed=require('./balance-runtime-doc.cjs')();
const root=path.resolve(__dirname,'..');
const D=require('../js/world/drop-rework-model.js');
const json=(r,s)=>JSON.parse(r.run('JSON.stringify('+s+')'));
const entries=seed.balanceSettings.drops.entries;
const monsters=seed.balanceSettings.monsters.catalog;
test('data: shared gear, legendary, random gem, potion drops are gone; dust is independent; every monster has its own 1–2 form pool and every map its gem',()=>{
 for(const e of entries){assert(!D.isObsolete(e),'obsolete rule '+e.id);assert.notEqual(e.type,'item','monsters drop no consumables: '+e.id);}
 for(const m of monsters){
  const pools=entries.filter(e=>e.type==='monsterGear'&&e.sources.includes(m.id));
  assert(pools.length>=1,'gear pool for '+m.id);
  for(const p of pools){assert.deepEqual(p.sources,[m.id]);assert(p.pool.length>=1&&p.pool.length<=2);assert.deepEqual(D.ruleIssues(p,{forms:seed.equipmentForms}),[]);}
  // Normal and elite versions share the same forms.
  const keys=new Set(pools.map(p=>JSON.stringify(p.pool.map(x=>x.key))));assert.equal(keys.size,1,m.id);
 }
 // 只保留第一張地圖後，部分一般裝備只由商店販售。
 const sold=new Set((seed.balanceSettings?.shop?.equipmentStages||seed.shopSettings?.equipmentStages||[]).flatMap(st=>st.entries.map(e=>e.formId)));
 const forms=new Set(entries.filter(e=>e.type==='monsterGear').flatMap(e=>e.pool.map(p=>p.key)));
 for(const [job,slots] of seed.equipmentForms.slice(0,4).entries())for(const [slot,list] of slots.entries())for(const i of list.keys())assert(forms.has('form:'+list[i].id)||sold.has(seed.equipmentForms[job][slot][i].id),'general form without a source: '+job+':'+slot+':'+i);
 for(const [mi] of seed.balanceSettings.maps.catalog.entries()){
  const normals=monsters.filter(m=>m.mapId===seed.balanceSettings.maps.catalog[mi].id&&m.kind==='normal').map(m=>m.id),gems=entries.filter(e=>e.type==='gemPool'&&e.kinds.some(k=>k==='normal'||k==='elite')&&e.sources.some(id=>normals.includes(id)));
  if(normals.length)assert.equal(new Set(gems.flatMap(g=>g.pool.map(p=>p.key))).size,1,'one gem kind on map '+mi);
  const boss=entries.find(e=>e.type==='gemPool'&&e.id==='gem_'+seed.balanceSettings.maps.catalog[mi].id+'_boss');if(boss)assert.equal(boss.pool.length,3);
 }
 const kinds=new Set(entries.filter(e=>e.type==='gemPool').flatMap(e=>e.pool.map(p=>p.key)));assert([...kinds].length&&[...kinds].every(k=>/^gem-(attack|speed|crit|life|guard)-1$/.test(k)));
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
