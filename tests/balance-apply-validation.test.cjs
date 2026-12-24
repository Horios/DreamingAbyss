'use strict';
// 一次套用只驗證一次文件：export-finalize.js 在 apply-guard.js 之後載入，不可讓已驗證的文件再走一次驗證。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..','js','balance',f),'utf8');
function runtime(){
 const calls={validate:0};
 const context=vm.createContext({console,JSON,calls});
 vm.runInContext(`
  var party=null,EmberwildActionSpeed={migrateDeep(){},migrateSecondsConfig(){}};
  var EmberwildSteps={wrap(name,id,make){globalThis[name]=make(globalThis[name]);}};
  var validateParty=x=>x;
  var validateBalanceConfig=input=>{calls.validate++;return {...input,validated:true};};
  var exportableBalance=()=>({}),IS_PREVIEW=false,BALANCE_KEY='k',localStorage={setItem(){}};
  // 模擬各模組層層包覆：每一層收到文件後都再驗證一次。
  var applyBalanceConfig=input=>{validateBalanceConfig(input);return true;};
  for(let i=0;i<5;i++){const base=applyBalanceConfig;applyBalanceConfig=(input,options)=>base(validateBalanceConfig(input),options);}
 `,context);
 vm.runInContext(read('apply-guard.js'),context);vm.runInContext(read('export-finalize.js'),context);
 return {context,calls};
}
test('one apply validates the document once even though export-finalize loads after the guard',()=>{
 const {context,calls}=runtime();
 vm.runInContext('applyBalanceConfig({schema:"x"})',context);
 assert.equal(calls.validate,1);
});
test('every apply starts a new record and a direct validation always runs',()=>{
 const {context,calls}=runtime();
 vm.runInContext('var doc={schema:"x"};applyBalanceConfig(doc);applyBalanceConfig(doc);',context);
 assert.equal(calls.validate,2);
 vm.runInContext('var out=validateBalanceConfig(doc);validateBalanceConfig(out);',context);
 assert.equal(calls.validate,4);
});
test('validation never hands the caller\'s own object to the runtime chain',()=>{
 const {context}=runtime();
 assert.equal(vm.runInContext('var doc={schema:"x"};validateBalanceConfig(doc)!==doc&&doc.validated===undefined',context),true);
});
