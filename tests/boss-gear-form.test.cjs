'use strict';
// 首領裝備由 gear() 產生後改成首領身分，不得留下隨機外型資料，否則讀檔前後的武器類型與圖示不同。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','js/equipment/equipment-stat-source.js'),'utf8');

test('首領裝備不帶一般裝備的外型與武器類型',()=>{
 const line=source.split('\n').find(l=>l.startsWith('bossGear=function'));assert.ok(line);
 const ctx={state:{job:0,difficulty:0},regionFamily:()=>0,GS:(_,v)=>v,bossEquipmentSlot:()=>0,gearName:()=>'首領裝備',
  gear:(slot,rar,job)=>({id:'g',slot,rar,job,form:3,formJob:0,weaponType:'axe',affix:[]})};
 vm.createContext(ctx);vm.runInContext('var bossGear;'+line,ctx);const g=ctx.bossGear(0,0,0);
 for(const key of ['form','formJob','weaponType'])assert.equal(key in g,false,key);
 assert.equal(g.boss,0);assert.equal(g.region,0);assert.equal(g.affix.length,1);
});
