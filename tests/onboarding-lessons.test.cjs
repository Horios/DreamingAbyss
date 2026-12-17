const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const M=require('../js/story/story-model.js');
const root=path.resolve(__dirname,'..');
const seed=JSON.parse(fs.readFileSync(path.join(root,'data/balance.json'),'utf8'));
const stage=r=>r.run('__EMBERWILD_PROLOGUE.stage()');
test('data: the onboarding carries the charm, gem and lesson-skill stages and the old quest is gone',()=>{
 assert.deepEqual(M.issues(seed.story,{skills:seed.skillSystem.definitions,forms:seed.equipmentForms}),[]);
 assert.equal(seed.story.quests.some(q=>q.id==='skill_equipment_intro'),false);
 const pro=seed.story.quests.find(q=>q.id==='prologue');assert.deepEqual(pro.stages.map(s=>s.id),['creation','calling','gift','charm','gem','practice','helper','departure']);
 assert(pro.stages.find(s=>s.id==='calling').rewards.items.some(x=>x.type==='gem'&&x.key==='gem-attack-1'));
 assert.deepEqual(pro.stages.find(s=>s.id==='gem').rewards.items,[{type:'gem',key:'gem-attack-1',quantity:1}],'v0.263: the gem stage gives another 赤焰石');
 const broken=structuredClone(seed.story);broken.quests.find(q=>q.id==='prologue').stages.splice(3,1);assert(M.issues(broken).some(e=>e.includes('階段連結')));
});
