const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {loadRuntime,ADD_TEST_MAP,ADD_TEST_FINAL,ADD_HIDDEN_TEST_COMPANIONS}=require('./headless-runtime.cjs');
const root=path.resolve(__dirname,'..');
const json=(r,s)=>JSON.parse(r.run('JSON.stringify('+s+')'));
// v0.179: achievement and shop tickets are off in the game; these mechanics tests switch them back on.
// v0.228: the game ships one map and 洛恩／艾琳; tests add maps 1 and 2 (final) and hidden companions 11／12／14 (formerly 15／16／17).
function game(){const r=loadRuntime(root);r.run(ADD_TEST_MAP);r.run(ADD_TEST_FINAL);r.run(ADD_HIDDEN_TEST_COMPANIONS);r.run('__EMBERWILD_SET_EXTRA_TICKET_SOURCES(true);selectSaveSlot(1);start(0);closeModal();');return r;}
function rules(r){r.run(`const d=exportableBalance();for(const [id,unlockCondition] of [[11,{type:'region',mapIndex:2}],[12,{type:'elite',mapIndex:0,count:50}],[14,{type:'ticket',chance:1,price:100}]]){const p=d.companions.find(p=>p.id===id);p.availability='visible';p.unlockCondition=unlockCondition;}applyBalanceConfig(d);`);}

test('Region unlock uses the player gate; elite progress counts only elites in the configured region exactly once',()=>{
 const r=game();rules(r);assert.equal(r.run('companionUnlocked(11)'),false);assert.equal(r.run('companionUnlocked(12)'),false);
 r.run('acquireCompanion(12);');assert.equal(r.run('partyMember(12)'),undefined);
 // v0.161: regions open by defeating the previous map bosses (no character level).
 r.run('for(let i=0;i<2;i++)playerHero().kills[MAPS[i].boss[2]]=1;syncParty();save();claimAllMailboxAttachments()');assert.equal(r.run('companionTicketCount(11)'),1);r.run('useCompanionRecruitmentTicket(11)');assert.equal(r.run('companionUnlocked(11)'),true);
 r.run("globalThis.defeat=(kind,region)=>{const e=makeEnemy(region,playerHero(),()=>.5);e.kind=kind;e.hp=0;rewardGroupKill(e);return e;};defeat('normal',0);defeat('boss',0);defeat('elite',1);");assert.equal(r.run('party.companionUnlocks.eliteKills[0]||0'),0);
 r.run("for(let i=0;i<49;i++)defeat('elite',0)");assert.equal(r.run('companionUnlocked(12)'),false);assert.equal(r.run('party.achievements.eliteKills[0]'),49);
 r.run("globalThis.last=defeat('elite',0);rewardGroupKill(last);claimAllMailboxAttachments();");assert.equal(r.run('party.companionUnlocks.eliteKills[0]'),50);assert.equal(r.run('companionTicketCount(12)'),1);r.run('useCompanionRecruitmentTicket(12)');assert.equal(r.run('companionUnlocked(12)'),true);
 r.run('acquireCompanion(12);closeModal();save();loadParty(structuredClone(packParty()));');assert.equal(r.run('partyMember(12).name'),'測試夥伴12');assert.equal(r.run('party.companionUnlocks.eliteKills[0]'),50);
 const reload=loadRuntime(root,'index.html',Object.fromEntries(r.values));assert.equal(reload.run('party.companionUnlocks.eliteKills[0]'),50);assert.equal(reload.run('companionUnlocked(12)'),true);
 assert.deepEqual(r.errors,[]);assert.deepEqual(reload.errors,[]);
});
test('Malformed conditions and account progress fail atomically; acquired legacy companions remain unlocked',()=>{
 const r=game();const before=r.run('JSON.stringify(exportableBalance())');
 for(const c of [{type:'bad'},{type:'region',mapIndex:900},{type:'elite',mapIndex:0,count:0},{type:'ticket',chance:2,price:10}]){r.ctx.bad=c;assert.throws(()=>r.run('{const d=exportableBalance();d.companions[0].unlockCondition=bad;applyBalanceConfig(d)}'),/夥伴/);assert.equal(r.run('JSON.stringify(exportableBalance())'),before);}
 r.run('acquireCompanion(10);closeModal();globalThis.old=structuredClone(packParty());delete old.companionUnlocks;loadParty(old)');assert.equal(r.run('companionUnlocked(10)'),true);assert.equal(r.run('partyMember(10).name'),'洛恩');
 const saveBefore=r.run('JSON.stringify(packParty())');r.run('globalThis.badSave=structuredClone(packParty());badSave.companionUnlocks.eliteKills[0]=-1');assert.throws(()=>r.run('loadParty(badSave)'),/夥伴解鎖進度無效/);assert.equal(r.run('JSON.stringify(packParty())'),saveBefore);
});

