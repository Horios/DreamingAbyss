const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {loadRuntime}=require('./headless-runtime.cjs'),Skills=require('../js/skills/companion-skill-model.js'),Plans=require('../js/character/companion-model.js');
const root=path.resolve(__dirname,'..'),editorRoot=require('./runtime.cjs').balanceRoot(root);
const json=(r,s)=>JSON.parse(r.run('JSON.stringify('+s+')'));
function game(){const r=loadRuntime(root);r.run('selectSaveSlot(1);start(0);closeModal();');return r;}
test('Every legacy name becomes a uniquely named companion with independent complete skill pools',()=>{
 const e=loadRuntime(editorRoot,'balance-editor.html'),doc=json(e,'__EMBERWILD_LEVEL_EDITOR.cleanExport()');
 const expected=Plans.defaultPlans.flatMap(p=>p.names);/* v0.228: 洛恩 and 艾琳 since v0.222 */assert.equal(doc.companions.length,expected.length);assert.deepEqual(new Set(doc.companions.map(p=>p.name)),new Set(expected));Skills.validate(doc);
 assert(doc.companions.every(p=>!('role' in p)&&!('names' in p)));
 for(const original of Plans.defaultPlans){const first=doc.companions.find(p=>p.id===original.id);assert.equal(first.name,original.names[0]);for(const name of original.names.slice(1)){const other=doc.companions.find(p=>p.name===name);assert.equal(other.job,first.job);assert.deepEqual(other.points,first.points);assert.equal(other.core.length,first.core.length);assert.equal(other.support.length,first.support.length);assert.equal(other.passives.length,first.passives.length);assert(!other.core.some(i=>first.core.includes(i)));assert(!other.support.some(i=>first.support.includes(i)));assert(!other.passives.some(id=>first.passives.includes(id)));}}
 const before=structuredClone(doc);Skills.migrate(doc);assert.deepEqual(doc,before);
});
test('Splitting copies unconfigured skills too, remaps references and rejects capacity overflow without partial changes',()=>{
 const r=game(),doc=json(r,'exportableBalance()'),p=doc.companions.find(p=>p.id===10);delete doc.companionNameVersion;p.names=[p.name,'拆分測試'];delete p.name;
 const raw=structuredClone(doc.classes[p.job].skills[p.core[0]]);raw.id='unused-core';raw.name='尚未配置';doc.classes[p.job].skills.push(raw);
 Skills.migrate(doc);const split=doc.companions.find(p=>p.name==='拆分測試');assert(doc.classes[split.job].skills.some(s=>s.partnerId===split.id&&s.name==='尚未配置'));assert.equal(split.core.length,p.core.length);
 // v0.228: the skill system gets a definition for every split skill and passive, at the clone's position.
 for(const i of split.core)assert(doc.skillSystem.definitions.some(d=>d.partnerId===split.id&&d.adapter.kind==='core'&&d.adapter.index===i&&d.id===doc.classes[split.job].skills[i].id),'core '+i);for(const id of split.passives)assert(doc.skillSystem.definitions.some(d=>d.id===id&&d.type==='passive'&&d.partnerId===split.id),'passive '+id);Skills.validate(doc);
 const large=json(r,'exportableBalance()');delete large.companionNameVersion;const first=large.companions.find(p=>p.id===10);delete first.name;first.names=Array.from({length:30},(_,i)=>'容量測試'+i);const before=structuredClone(large);assert.throws(()=>Skills.migrate(large),/最多 64/);assert.deepEqual(large,before);
});
test('Designer names import, recruit deterministically and keep sibling stats, skill ownership and unlock levels independent',()=>{
 // v0.228: 雷昂 (15) was removed in v0.222; a sibling of 洛恩 is split off the designer export by name instead.
 const e=loadRuntime(editorRoot,'balance-editor.html'),r=game(),doc=json(e,'__EMBERWILD_LEVEL_EDITOR.cleanExport()');delete doc.companionNameVersion;{const p=doc.companions.find(p=>p.id===10);p.names=[p.name,'雷昂'];delete p.name;}Skills.migrate(doc);const sibling=doc.companions.find(p=>p.name==='雷昂');sibling.availability='visible';r.ctx.doc=doc;r.ctx.sid=sibling.id;const sid=sibling.id;r.run('applyBalanceConfig(doc);setCharacterLevel(10,playerHero());syncParty();recruitCompanion(10);recruitCompanion(sid);closeModal();');
 assert.deepEqual(json(r,'[partyMember(10).name,partyMember(sid).name]'),['洛恩','雷昂']);
 const definitions=json(r,'exportableBalance().companions'),first=definitions.find(p=>p.id===10),other=definitions.find(p=>p.id===sid);assert.deepEqual(first.initialStats,other.initialStats);assert.deepEqual(first.growthPerLevel,other.growthPerLevel);
 // Skill system v1: edit the canonical definition that classes[0].skills is projected from. Since v0.262 洛恩's only core
 // skill is 嘲諷, a special effect whose power must stay within 0～1.
 r.run('const edited=exportableBalance(),owner=edited.companions.find(p=>p.id===sid),sk=edited.skillSystem.definitions.find(x=>(x.adapters||[x.adapter]).some(a=>a?.job===0&&a.kind==="core"&&a.index===owner.core[0]));sk.power=sk.systemEffect?.5:7;sk.requiredLevel=20;applyBalanceConfig(edited);');
 assert.equal(r.run('partyMember(sid).skills[__EMBERWILD_COMPANION_TEST_API.companionPlan(partyMember(sid)).core[0]]'),0);assert.equal(r.run('CLASSES[0].skills[__EMBERWILD_COMPANION_TEST_API.companionPlan(partyMember(10)).core[0]][4]'),first?json(e,'data.classes[0].skills[data.companions.find(p=>p.id===10).core[0]].power'):0);
 r.run('save();loadParty(structuredClone(packParty()));');const restarted=loadRuntime(root,'index.html',Object.fromEntries(r.values));assert.equal(restarted.run('partyMember('+sid+').name'),'雷昂');assert.equal(restarted.run('__EMBERWILD_COMPANION_TEST_API.plans.length'),doc.companions.length);assert.deepEqual(restarted.errors,[]);
});
test('Duplicate names reject atomically; legacy acquired names normalize to fixed names while profiles survive migration and reload',()=>{
 const r=game();r.run('recruitCompanion(10);closeModal();');const before=r.run('JSON.stringify(exportableBalance())');assert.throws(()=>r.run('{const d=exportableBalance();d.companions[1].name=d.companions[0].name;applyBalanceConfig(d);}'),/重複/);assert.equal(r.run('JSON.stringify(exportableBalance())'),before);
 r.run(`{const old=structuredClone(packParty());old.members[1].name='既有自訂名稱';old.companionNames[10]='既有自訂名稱';const p=old.companionProfiles[10];delete p.name;p.role='旧定位';p.names=['洛恩','雷昂'];loadParty(old);save();loadParty(structuredClone(packParty()));}`);
 assert.equal(r.run('partyMember(10).name'),'洛恩');assert.equal(r.run('partyMember(10).companionId'),10);assert.equal(r.run('packParty().companionProfiles[10].role'),undefined);assert.equal(r.run('packParty().companionProfiles[10].names'),undefined);assert.deepEqual(r.errors,[]);
});
