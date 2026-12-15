const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../js/skills/skill-system-model.js'),legacy=require('../data/balance.json');
test('canonical IDs project all legacy skills without changing their positions and retain existing initial skills and keep three class skills per class (v0.261)',()=>{
 const d=M.normalizeDocument(legacy),s=d.skillSystem;assert.equal(new Set(s.definitions.map(x=>x.id)).size,s.definitions.length);
 for(let j=0;j<4;j++){assert.equal(s.classRules[j].initial.length,3);assert.deepEqual(s.classRules[j].initial.map(x=>x.level),[[1,5,10],[1,3,10],[1,3,10],[1,3,10]][j]);/* v0.261: three class skills, the last at Lv.10 */assert.equal(s.classRules[j].advanced.length,0);/* v0.248: 1 native active + 1 passive */legacy.classes[j].skills.forEach((sk,i)=>assert.equal(d.classes[j].skills[i].id,sk.id));assert.deepEqual(M.slots(s,j,false),{active:3,proc:1,support:1});assert.deepEqual(M.slots(s,j,true),{active:3,proc:2,support:2});}
 assert.deepEqual(M.normalizeDocument(d),d);
});
test('dangling skill references, duplicate IDs, invalid slots and socket probabilities are rejected',()=>{
 const d=M.normalizeDocument(legacy);for(const mutate of [s=>s.definitions.push(s.definitions[0]),s=>s.classRules[0].initial[0].skillId='missing',s=>s.classRules[0].slots.first.proc=3,s=>s.equipment.formRules.push({formId:'missing',skillId:'missing'}),s=>s.equipment.pool=[],s=>s.gems[0].skill={},s=>s.equipment.socketBands[0].weights=[1,1,0,0]]){const s=M.copy(d.skillSystem);mutate(s);assert.throws(()=>M.validate(s));}
});
test('shared team gem instances refund once, companion gems refund and gear migration never rerolls',()=>{
 const s=M.normalizeDocument(legacy).skillSystem,d={version:3,members:[{gems:Array(15).fill(0),skills:[1],sockets:[0],bag:[{id:'old',plus:5,affix:[{type:4,skill:2,value:3}]}]},{gems:Array(15).fill(0),skills:[1],sockets:[2],bag:[]}],buildSystem:{permanent:{gemInstances:{'gem-1':0}},plans:[{sockets:['gem-1']},{sockets:['gem-1']}]}};
 const out=M.migrateSave(d,s);assert.equal(out.members[0].gems[0],1);assert.equal(out.members[0].gems[2],1);assert.deepEqual(out.buildSystem.permanent.gemInstances,{});assert.equal(out.members[0].bag[0].skillSockets.count,0);assert.equal(out.members[0].bag[0].plus,5);assert.deepEqual(M.migrateSave(out,s),out);assert.equal(d.members[0].bag[0].skillSockets,undefined);
});
test('generated sockets are fixed after creation and invalid saved gems are rejected',()=>{
 const system=M.normalizeDocument(legacy).skillSystem,g={id:'new',equipmentLevel:25};M.gear(g,{system,random:()=>.99});assert.equal(g.skillSockets.count,3);M.gear(g,{system,random:()=>0});assert.equal(g.skillSockets.count,3);g.skillSockets.gems.push(0);assert.throws(()=>M.gear(g,{system}));
});
test('v0.323 removed gel skills migrate on old gear instead of failing the save',()=>{
 const s=M.normalizeDocument(legacy).skillSystem,sock={version:M.VERSION??s.version,count:0,gems:[]};
 const charm=M.gear({id:'c',formJob:4,slot:3,form:2,skillId:'gel-recovery',skillSockets:{...sock}},{system:s});assert.equal(charm.skillId,'gel-mending');
 const armor=M.gear({id:'a',formJob:2,slot:1,form:0,skillId:'gel-guard',skillSockets:{...sock}},{system:s});assert.equal(armor.skillId,undefined);
});
