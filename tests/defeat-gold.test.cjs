'use strict';
// 戰敗扣款：一般探索與任務關卡依設定比例扣除，首領關卡不扣。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','js/combat/seconds-runtime.js'),'utf8');
const line=source.match(/^ function defeatGoldCost\(.*$/m)?.[0];
const cost=(gold,ratio,{boss=false,quest=null}={})=>{
 const ctx={party:{bossChallenge:boss?{active:true}:null,questChallenge:quest},GS:()=>ratio};vm.createContext(ctx);vm.runInContext(line,ctx);return ctx.defeatGoldCost(gold);
};
test('首領關卡戰敗不扣金幣，與設定比例無關',()=>{assert.ok(line);for(const r of [.05,.5,1])assert.equal(cost(1000,r,{boss:true}),0);});
test('一般探索與任務關卡依比例扣除，捨去小數',()=>{
 assert.equal(cost(1010,.05),50);assert.equal(cost(1010,.05,{quest:{}}),50);assert.equal(cost(1010,0),0);
});
