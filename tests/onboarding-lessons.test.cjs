'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../js/story/story-model.js'),seed=require('./balance-runtime-doc.cjs')();
test('序章的操作引導缺少階段或階段改名時無法通過劇情驗證',()=>{
 const broken=edit=>{const s=structuredClone(seed.story),q=s.quests.find(q=>q.id==='prologue');if(!q)return ['階段連結'];edit(q.stages);return M.issues(s);};
 assert(broken(s=>s.splice(3,1)).some(e=>e.includes('階段連結')));assert(broken(s=>{s[3].id='renamed';}).some(e=>e.includes('階段連結')));
});
