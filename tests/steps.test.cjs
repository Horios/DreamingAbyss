'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const Steps=require('../js/core/steps.js'),{scan,scanSteps}=require('../tools/override-map.cjs');

test('步驟依順序表包覆，與登記先後無關',()=>{
 const build=ids=>{const s=Steps.create({pack:['a','b','c']}),log=[],pack=s.define('pack',()=>{log.push('body');return 1;});
  for(const id of ids)s.wrap('pack',id,base=>()=>{log.push(id+'>');const out=base();log.push('<'+id);return out;});
  assert.equal(pack(),1);return {log,list:s.list('pack')};};
 const expected={log:['c>','b>','a>','body','<a','<b','<c'],list:['a','b','c']};
 assert.deepEqual(build(['a','b','c']),expected);assert.deepEqual(build(['c','a','b']),expected);
});
test('入口函式固定不變，之後登記的步驟也會生效，並保留 this 與參數',()=>{
 const s=Steps.create({f:['x']}),f=s.define('f',function(n){return [this,n];}),owner={f};
 s.wrap('f','x',base=>function(n){return base.call(this,n+1);});
 assert.deepEqual(owner.f(1),[owner,2]);
});
test('未列入順序表、重複登記或重複定義都會報錯',()=>{
 const s=Steps.create({f:['x']});assert.throws(()=>s.wrap('f','x',b=>b),/尚未定義/);assert.throws(()=>s.define('g',()=>{}),/順序表沒有/);
 s.define('f',()=>{});assert.throws(()=>s.define('f',()=>{}),/重複定義/);assert.throws(()=>s.wrap('f','y',b=>b),/沒有 y/);
 s.wrap('f','x',b=>b);assert.throws(()=>s.wrap('f','x',b=>b),/重複登記/);
});
// 離線模擬期間暫時停用重繪，結束時還原；core-game.js 是登記本體的那一行。
const TEMPORARY=new Set(['js/combat/offline-exploration.js','js/core/core-game.js']);
test('順序表與程式登記的步驟一致，且沒有人直接覆寫這些函式',()=>{
 const sites=scanSteps(),{chains}=scan();
 for(const [name,ids] of Object.entries(Steps.ORDER)){
  assert.equal(new Set(ids).size,ids.length,name+' 的順序表有重複步驟');
  assert.equal(sites.filter(s=>s.kind==='define'&&s.name===name).length,1,name+' 必須定義一次');
  assert.deepEqual(sites.filter(s=>s.kind==='wrap'&&s.name===name).map(s=>s.id).sort(),[...ids].sort(),name);
  const direct=(chains.get(name)||[]).filter(e=>e.kind!=='define'&&!(name==='render'&&TEMPORARY.has(e.file)));
  assert.deepEqual(direct.map(e=>e.file+':'+e.line),[],name+' 請改用 EmberwildSteps.wrap 登記');
 }
 for(const s of sites)assert(Steps.ORDER[s.name],s.file+' 使用了順序表沒有的 '+s.name);
});
