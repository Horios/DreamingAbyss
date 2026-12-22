'use strict';
// 「全主動技能冷卻」詞綴對穿戴者都有效；飾品全職業可穿，裝備本身的職業不影響。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','js/combat/seconds-runtime.js'),'utf8');

test('穿戴其他職業身分的飾品，冷卻詞綴仍計入',()=>{
 const start=source.indexOf(' function cdrPoints(h,s){'),end=source.indexOf('\n }\n',start)+3;assert.ok(start>0&&end>start);
 const gear=[{job:0,slot:3,affix:[{type:16,value:2}]},{job:1,slot:3,affix:[{type:16,value:3}]},{job:1,slot:1,affix:[{type:17,value:9}]}];
 const ctx={adapter:()=>({kind:'core'}),equipment:()=>gear,bonusFor:()=>0};ctx.globalThis=ctx;
 vm.createContext(ctx);vm.runInContext(source.slice(start,end),ctx);
 assert.equal(ctx.cdrPoints({job:1},{id:'x'}).affixAll,5);
});
