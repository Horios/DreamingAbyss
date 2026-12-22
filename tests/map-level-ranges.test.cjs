'use strict';
// 匯出的平衡檔要保留每一張地圖的等級範圍；合併設定時不可依預設長度截斷。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','js','world','dynamic-world.js'),'utf8');
function merge(){
 const start=source.indexOf('const worldMergeDynamic='),end=source.indexOf('validateMonsterDropDynamicInput=',start);
 assert.ok(start>0&&end>start);
 return vm.runInNewContext('var mergeGameplayShape,cloneGameplaySettings=x=>JSON.parse(JSON.stringify(x));'+source.slice(start,end)+';mergeGameplayShape');
}
test('level ranges follow the saved map list instead of the built-in length',()=>{
 const def={maps:{levelRanges:[{min:1,max:10}]}},saved={maps:{levelRanges:[{min:1,max:10},{min:8,max:20},{min:18,max:30}]}};
 assert.deepEqual(JSON.parse(JSON.stringify(merge()(def,saved))),saved);
});
