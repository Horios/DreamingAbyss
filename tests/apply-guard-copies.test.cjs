'use strict';
// 一次套用中，模組會把已驗證的平衡資料複製後往下傳：內容相同的複本不重複驗證，內容有變就必須再驗證。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','js/balance/apply-guard.js'),'utf8'),copy=v=>JSON.parse(JSON.stringify(v));

function boot(pass){
 const calls=[],ctx={party:null,IS_PREVIEW:false,BALANCE_KEY:'k',exportableBalance:()=>({}),localStorage:{setItem(){}},EmberwildSteps:{wrap(name,id,make){ctx[name]=make(ctx[name]);}},EmberwildActionSpeed:{},validateParty:x=>x,
  validateBalanceConfig(d){calls.push(copy(d));if(d.cost<0)throw Error('價格無效');return {...copy(d),checked:true};},
  applyBalanceConfig(d){const first=ctx.validateBalanceConfig(d);return ctx.validateBalanceConfig(pass(first));}};
 ctx.globalThis=ctx;vm.createContext(ctx);vm.runInContext(source,ctx);return {ctx,calls};
}
test('內容相同的複本只驗證一次，欄位順序不影響判斷',()=>{
 const same=boot(copy);assert.deepEqual(copy(same.ctx.applyBalanceConfig({cost:1,items:[1]})),{cost:1,items:[1],checked:true});assert.equal(same.calls.length,1);
 const order=boot(d=>Object.fromEntries(Object.entries(copy(d)).reverse()));order.ctx.applyBalanceConfig({cost:1,items:[1]});assert.equal(order.calls.length,1);
});
test('複本內容改變、增減欄位時重新驗證，無效內容仍被拒絕',()=>{
 for(const change of [d=>({...copy(d),cost:2}),d=>({...copy(d),extra:1}),d=>{const c=copy(d);delete c.items;return c;}]){const t=boot(change);t.ctx.applyBalanceConfig({cost:1,items:[1]});assert.equal(t.calls.length,2);}
 assert.throws(()=>boot(d=>({...copy(d),cost:-1})).ctx.applyBalanceConfig({cost:1}),/價格無效/);
});
test('每次套用各自重新驗證，不沿用上一次的結果',()=>{
 const t=boot(copy);t.ctx.applyBalanceConfig({cost:1});t.ctx.applyBalanceConfig({cost:1});assert.equal(t.calls.length,2);
});
test('套用只寫入一次完整資料；不寫入、被拒絕時不動瀏覽器資料，寫入失敗時換回原本的資料',()=>{
 let live={cost:1},full=false;const writes=[];
 const env={party:null,IS_PREVIEW:false,BALANCE_KEY:'k',EmberwildSteps:{wrap(name,id,make){env[name]=make(env[name]);}},EmberwildActionSpeed:{},validateParty:x=>x,validateBalanceConfig:x=>x,
  applyBalanceConfig(d){if(d.refuse)return false;live=copy(d);return true;},exportableBalance:()=>copy(live),localStorage:{setItem(k,v){if(full)throw Error('空間不足');writes.push([k,v]);}}};
 env.globalThis=env;vm.createContext(env);vm.runInContext(source,env);
 env.applyBalanceConfig({cost:2});assert.deepEqual(writes,[['k','{"cost":2}']]);
 env.applyBalanceConfig({cost:3},{persist:false});assert.equal(env.applyBalanceConfig({refuse:true}),false);assert.equal(writes.length,1);assert.deepEqual(live,{cost:3});
 full=true;assert.throws(()=>env.applyBalanceConfig({cost:4}),/空間不足/);assert.deepEqual(live,{cost:3});
});
