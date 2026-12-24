'use strict';
// 讀檔時保留存檔中的地圖：開放與否只看主角的進度，進度取自存檔本身（此時隊伍尚未載入）。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const core=read('js/core/core-game.js'),rules=core.slice(core.indexOf('function mapBossDefeated('),core.indexOf('\n}\n',core.indexOf('function mapUnlocked('))+3);
const ctx={party:null,state:null,localStorage:{getItem:()=>null},KEY:'k',GAMEPLAY_SETTINGS:{maps:{catalog:[{id:'map-a'},{id:'map-b'}]}},
 MAPS:[{mobs:[['怪']],boss:['首領',0,'首領材料']},{mobs:[['怪']],boss:['首領二',0,'材料二']}],
 EmberwildSaveIds:{prepareLegacy:d=>d},skillSaveTables:()=>({}),EmberwildCommissions:{validSource:()=>true}};
ctx.migrateSlimEquipmentForms=x=>x;ctx.globalThis=ctx;vm.createContext(ctx);vm.runInContext(rules+read('js/world/world-followup.js')+';globalThis.restore=d=>migrateWorldSave(d).map;',ctx);

const save=(extra={},kills={})=>({version:3,map:1,active:[0,'ally'],members:[{job:0,kills},{job:3,companionId:'ally',kills:{}}],...extra});
test('主角已開放的地圖，帶著夥伴讀檔時保留',()=>{
 assert.equal(ctx.restore(save({},{首領材料:1})),1,'主角擊殺紀錄');
 assert.equal(ctx.restore(save({mapClears:{'map-a':true}})),1,'通關紀錄');
 assert.equal(ctx.restore(save({achievements:{bossKills:{0:1}}})),1,'成就擊殺紀錄');
});
test('尚未開放或不存在的地圖退回可用的地圖',()=>{
 assert.equal(ctx.restore(save()),0);assert.equal(ctx.restore({...save({mapClears:{'map-a':true}}),map:9}),0);
});
test('只有夥伴的擊殺紀錄不會開放地圖',()=>{const d=save();d.members[1].kills={首領材料:5};assert.equal(ctx.restore(d),0);});
