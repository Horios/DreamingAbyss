const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const M=require('../js/balance/balance-document.js');
const d=JSON.parse(fs.readFileSync('data/balance.json'));
test('preflight rejects future versions, missing required sections, duplicate IDs, illegal numbers and enum',()=>{for(const mutation of [x=>x.schemaVersion=99,x=>delete x.items,x=>x.classes[0].skills[1].id=x.classes[0].skills[0].id,x=>x.classes[0].skills[0].power=NaN,x=>x.items[0].cost=-1,x=>x.classes[0].skills[0].activation='wat',x=>x.crafting.etherIron.dust=0]){const bad=structuredClone(d);mutation(bad);assert.throws(()=>M.validate(bad,null,d));}});
test('legacy schema migrates explicitly; current version retains unknown extensions and order',()=>{const legacy=structuredClone(d);delete legacy.schemaVersion;delete legacy.crafting;legacy.lifeSkills={retired:true};const migrated=M.validate(legacy,null,d);assert.equal(migrated.schemaVersion,1);assert(!Object.hasOwn(migrated,'lifeSkills'));assert.deepEqual(migrated.crafting,d.crafting);const extended={...d,futureOptionalMetadata:{value:1}};assert.deepEqual(M.validate(extended,null,d),extended);});
