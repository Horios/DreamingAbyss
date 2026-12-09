const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {loadRuntime}=require('./headless-runtime.cjs'),Skills=require('../js/skills/companion-skill-model.js'),Plans=require('../js/character/companion-model.js');
const root=path.resolve(__dirname,'..');
const json=(r,s)=>JSON.parse(r.run('JSON.stringify('+s+')'));
function game(){const r=loadRuntime(root);r.run('selectSaveSlot(1);start(0);closeModal();');return r;}

test('Splitting copies unconfigured skills too, remaps references and rejects capacity overflow without partial changes',()=>{
 const r=game(),doc=json(r,'exportableBalance()'),p=doc.companions.find(p=>p.id===10);delete doc.companionNameVersion;p.names=[p.name,'拆分測試'];delete p.name;
 const raw=structuredClone(doc.classes[p.job].skills[p.core[0]]);raw.id='unused-core';raw.name='尚未配置';doc.classes[p.job].skills.push(raw);
 Skills.migrate(doc);const split=doc.companions.find(p=>p.name==='拆分測試');assert(doc.classes[split.job].skills.some(s=>s.partnerId===split.id&&s.name==='尚未配置'));assert.equal(split.core.length,p.core.length);
 // v0.228: the skill system gets a definition for every split skill and passive, at the clone's position.
 for(const i of split.core)assert(doc.skillSystem.definitions.some(d=>d.partnerId===split.id&&d.adapter.kind==='core'&&d.adapter.index===i&&d.id===doc.classes[split.job].skills[i].id),'core '+i);for(const id of split.passives)assert(doc.skillSystem.definitions.some(d=>d.id===id&&d.type==='passive'&&d.partnerId===split.id),'passive '+id);Skills.validate(doc);
 const large=json(r,'exportableBalance()');delete large.companionNameVersion;const first=large.companions.find(p=>p.id===10);delete first.name;first.names=Array.from({length:30},(_,i)=>'容量測試'+i);const before=structuredClone(large);assert.throws(()=>Skills.migrate(large),/最多 64/);assert.deepEqual(large,before);
});

test('Duplicate names reject atomically; legacy acquired names normalize to fixed names while profiles survive migration and reload',()=>{
 const r=game();r.run('recruitCompanion(10);closeModal();');const before=r.run('JSON.stringify(exportableBalance())');assert.throws(()=>r.run('{const d=exportableBalance();d.companions[1].name=d.companions[0].name;applyBalanceConfig(d);}'),/重複/);assert.equal(r.run('JSON.stringify(exportableBalance())'),before);
 r.run(`{const old=structuredClone(packParty());old.members[1].name='既有自訂名稱';old.companionNames[10]='既有自訂名稱';const p=old.companionProfiles[10];delete p.name;p.role='旧定位';p.names=['洛恩','雷昂'];loadParty(old);save();loadParty(structuredClone(packParty()));}`);
 assert.equal(r.run('partyMember(10).name'),'洛恩');assert.equal(r.run('partyMember(10).companionId'),10);assert.equal(r.run('packParty().companionProfiles[10].role'),undefined);assert.equal(r.run('packParty().companionProfiles[10].names'),undefined);assert.deepEqual(r.errors,[]);
});
