'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const Steps=require('../js/core/steps.js'),{scriptOrder,scanBodies,scanDynamic,scanSteps}=require('../tools/override-map.cjs');

test('步驟依順序表包覆，與登記先後無關',()=>{
 const build=ids=>{const log=[],host={pack(){log.push('body');return 1;}},s=Steps.create({pack:['a','b','c']},host);
  for(const id of ids)s.wrap('pack',id,base=>()=>{log.push(id+'>');const out=base();log.push('<'+id);return out;});
  assert.equal(host.pack(),1);return {log,list:s.list('pack')};};
 const expected={log:['c>','b>','a>','body','<a','<b','<c'],list:['a','b','c']};
 assert.deepEqual(build(['a','b','c']),expected);assert.deepEqual(build(['c','a','b']),expected);
});
test('入口函式固定不變，之後登記的步驟也會生效，並保留 this 與參數',()=>{
 const host={f(n){return [this,n];}},s=Steps.create({f:['x','y']},host);
 s.wrap('f','x',base=>function(n){return base.call(this,n+1);});const entry=host.f;
 s.wrap('f','y',base=>function(n){return base.call(this,n*10);});
 assert.equal(host.f,entry);assert.deepEqual(host.f(1),[host,11]);assert.deepEqual(s.below('f','y').call(host,1),[host,2]);
});
test('命名空間方法也可以登記步驟',()=>{
 const host={Ui:{sync:()=>'a'}};Steps.create({},host).wrap('Ui.sync','more',base=>()=>base()+'b');assert.equal(host.Ui.sync(),'ab');
});
test('函式不存在、重複登記、第二個步驟沒有先決定順序都會報錯',()=>{
 const s=Steps.create({f:['x']},{f(){},g(){}}),same=b=>b;
 assert.throws(()=>s.wrap('none','x',same),/找不到/);assert.throws(()=>s.wrap('f','y',same),/step-order/);
 s.wrap('f','x',same);assert.throws(()=>s.wrap('f','x',same),/重複登記/);
 s.wrap('g','one',same);assert.throws(()=>s.wrap('g','two',same),/step-order/);
});
test('during 只在執行期間換掉函式，丟出錯誤也會還原',()=>{
 const host={f:()=>'原'},s=Steps.create({},host),f=host.f;
 assert.equal(s.during({f:base=>()=>base()+'換'},()=>host.f()),'原換');assert.equal(host.f,f);
 assert.throws(()=>s.during({f:()=>()=>''},()=>{throw Error('x');}));assert.equal(host.f,f);
});

test('每個全域函式只有一個本體；要加工作請用 EmberwildSteps.wrap 登記',()=>{
 const repeated=[...scanBodies()].filter(([,b])=>b.length>1).map(([name,b])=>name+'：'+b.map(x=>x.file+':'+x.line).join('、'));
 assert.deepEqual(repeated,[]);
 assert.deepEqual(scanDynamic().map(x=>x.file+':'+x.line),[],'不可用 globalThis[名稱]= 改寫函式');
});
test('順序表沒有重複或沒人登記的步驟，兩個以上步驟的函式都列在表上',()=>{
 const sites=scanSteps(),byName=new Map();for(const s of sites)if(s.name)byName.set(s.name,[...(byName.get(s.name)||[]),s.id]);
 const anywhere=new Set(sites.filter(s=>!s.name).map(s=>s.id));
 for(const [name,ids] of Object.entries(Steps.ORDER)){
  assert.equal(new Set(ids).size,ids.length,name+' 的順序表有重複步驟');
  for(const id of ids)assert(byName.get(name)?.includes(id)||anywhere.has(id),name+' 的步驟沒有登記：'+id);
 }
 for(const [name,ids] of byName){
  assert.equal(new Set(ids).size,ids.length,name+' 重複登記');
  if(ids.length>1)assert(Steps.ORDER[name],name+' 有多個步驟，請列入 step-order.js');
  if(Steps.ORDER[name])for(const id of ids)assert(Steps.ORDER[name].includes(id),name+' 的步驟不在順序表：'+id);
 }
});
test('步驟表在所有登記步驟的檔案之前載入',()=>{
 const files=scriptOrder(),first=Math.min(...scanSteps().map(s=>files.indexOf(s.file)));
 assert(files.indexOf('js/core/step-order.js')<files.indexOf('js/core/steps.js'));assert(files.indexOf('js/core/steps.js')<first);
});
test('只有啟動畫面可以在執行時插入樣式',()=>{
 const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'../js');
 const files=fs.readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.js')&&/createElement\(['"]style['"]\)/.test(fs.readFileSync(path.join(root,f),'utf8')));
 assert.deepEqual(files.map(f=>f.replaceAll('\\','/')),['balance/published-loader.js']);
});
