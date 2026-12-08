'use strict';
/* The battle log's 「獲得經驗」 filter lists the character XP each member gained in an encounter (one line per member
   when the encounter ends). */
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {loadRuntime}=require('./headless-runtime.cjs'),root=path.resolve(__dirname,'..');
const json=(r,c)=>JSON.parse(r.run('JSON.stringify('+c+')'));
test('an encounter end writes one character XP line per member',()=>{
 const r=loadRuntime(root);r.run('selectSaveSlot(1);start(0);closeModal();clearInterval(timer);grantCompanionTicket(13);useCompanionRecruitmentTicket(13);closeModal();');
 assert.equal(r.run('BATTLE_LOG_FILTERS.exp'),'獲得經驗');
 r.run(`const M=__EMBERWILD_CHARACTER_LEVEL,h=playerHero(),c=partyMember(13);M.gainCharacterXp(h,3);M.gainCharacterXp(h,2);M.gainCharacterXp(c,4);EmberwildBattleSummary.finish('victory');`);
 const lines=json(r,"logs.filter(e=>e?.type==='exp').map(e=>e.text.replace(/^\\[[^\\]]*\\] /,''))");
 assert.deepEqual(lines.sort(),['戰士・獲得經驗 +5','艾琳・獲得經驗 +4'].sort());
 // Nothing gained, nothing written; a second finish of the same encounter writes nothing again.
 r.run("EmberwildBattleSummary.finish('victory')");assert.equal(r.run("logs.filter(e=>e?.type==='exp').length"),2);
 assert.deepEqual(r.errors,[]);
});
