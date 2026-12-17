const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const M=require('../js/equipment/gear-inventory-model.js');
const seed=require('../data/balance.json');
const root=path.resolve(__dirname,'..');
const json=(r,s)=>JSON.parse(r.run('JSON.stringify('+s+')'));
test('legacy queue migration preserves exact identities, is idempotent, and rejects conflicting IDs without touching its source',()=>{
 const item={id:'g',powerTier:8,plus:7,affix:[{type:0,value:12}],baseSnapshot:{base:{atk:81}}},raw={version:3,members:[{bag:[]}],pendingGearLoot:[item]};
 const before=structuredClone(raw),out=M.prepareSave(raw);assert.deepEqual(raw,before);assert.deepEqual(out.members[0].bag,[item]);assert(!('pendingGearLoot'in out));assert.deepEqual(M.prepareSave(out),out);
 assert.equal(M.prepareSave({...out,pendingGearLoot:[item]}).members[0].bag.length,1);
 const conflict={...out,pendingGearLoot:[{...item,plus:9}]},copy=structuredClone(conflict);assert.throws(()=>M.prepareSave(conflict),/衝突/);assert.deepEqual(conflict,copy);assert.throws(()=>M.prepareSave({...raw,pendingGearLoot:{}}),/無效/);
});
