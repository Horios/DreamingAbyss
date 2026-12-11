const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const M=require('../js/skills/companion-skill-model.js');
const root=path.resolve(__dirname,'..');
const json=(r,code)=>JSON.parse(r.run('JSON.stringify('+code+')'));
test('Game ownership migration is append-only and idempotent without the editor',()=>{
 const d=JSON.parse(fs.readFileSync(path.join(root,'data/balance.json'),'utf8'));M.validate(d);
 const before=structuredClone(d);M.migrate(d);assert.deepEqual(d,before);
 const legacy=structuredClone(d);delete legacy.companionSkillVersion;
 const originalCore=structuredClone(legacy.classes.map(c=>c.skills)),originalSupport=structuredClone(legacy.supportSkills);
 M.migrate(legacy);M.validate(legacy);
 originalCore.forEach((pool,j)=>assert.deepEqual(legacy.classes[j].skills.slice(0,pool.length),pool));
 originalSupport.forEach((pool,j)=>assert.deepEqual(legacy.supportSkills[j].slice(0,pool.length),pool));
});
