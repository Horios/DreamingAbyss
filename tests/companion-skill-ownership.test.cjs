const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../js/skills/companion-skill-model.js');
test('companion documents validate and migrate idempotently',()=>{
 const d=require('./balance-runtime-doc.cjs')();M.validate(d);
 const before=structuredClone(d);M.migrate(d);assert.deepEqual(d,before);
});
