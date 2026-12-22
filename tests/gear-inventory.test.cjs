const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../js/equipment/gear-inventory-model.js');
test('legacy queue migration preserves exact identities, is idempotent, and rejects conflicting IDs without touching its source',()=>{
 const item={id:'g',powerTier:8,plus:7,affix:[{type:0,value:12}],baseSnapshot:{base:{atk:81}}},raw={version:3,members:[{bag:[]}],pendingGearLoot:[item]};
 const before=structuredClone(raw),out=M.prepareSave(raw);assert.deepEqual(raw,before);assert.deepEqual(out.members[0].bag,[item]);assert(!('pendingGearLoot'in out));assert.deepEqual(M.prepareSave(out),out);
 assert.equal(M.prepareSave({...out,pendingGearLoot:[item]}).members[0].bag.length,1);
 const conflict={...out,pendingGearLoot:[{...item,plus:9}]},copy=structuredClone(conflict);assert.throws(()=>M.prepareSave(conflict),/衝突/);assert.deepEqual(conflict,copy);assert.throws(()=>M.prepareSave({...raw,pendingGearLoot:{}}),/無效/);
});

test('selling or salvaging one item asks first when it is rare or better, or already enhanced',()=>{
 assert.equal(M.needsDisposeConfirm({rank:0,plus:0}),false);assert.equal(M.needsDisposeConfirm({rank:1,plus:0}),false);
 assert.equal(M.needsDisposeConfirm({rank:2,plus:0}),true);assert.equal(M.needsDisposeConfirm({rank:3,plus:0}),true);
 assert.equal(M.needsDisposeConfirm({rank:0,plus:1}),true);assert.equal(M.needsDisposeConfirm({}),false);
});
