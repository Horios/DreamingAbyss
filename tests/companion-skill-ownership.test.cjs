const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const M=require('../js/skills/companion-skill-model.js');
const root=path.resolve(__dirname,'..');
const json=(r,code)=>JSON.parse(r.run('JSON.stringify('+code+')'));
test('companion documents validate and migrate idempotently',()=>{
 const d=JSON.parse(fs.readFileSync(path.join(root,'data/balance.json'),'utf8'));M.validate(d);
 const before=structuredClone(d);M.migrate(d);assert.deepEqual(d,before);
});
