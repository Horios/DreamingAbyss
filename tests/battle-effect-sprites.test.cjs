'use strict';
// 逐格特效：圖檔齊全、引用的技能存在、播放目標。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),{SHEET,SPRITES,resolve,claim,url,ready}=require('../js/ui/battle-effect-sprites.js');
const skills=JSON.parse(fs.readFileSync(path.join(root,'data/balance/combat/skills.json'),'utf8'));

test('每張逐格圖都存在，烘製配方與表格的 id 相同',()=>{
 const recipes=JSON.parse(fs.readFileSync(path.join(root,'tools/battle-sprites/recipes.json'),'utf8'));
 assert.deepEqual(Object.keys(recipes).sort(),Object.keys(SPRITES).sort());
 for(const id of Object.keys(SPRITES))assert.ok(fs.existsSync(path.join(root,url(id))),id);
 assert.ok(SHEET.cell*SHEET.frames<=4096,'單列寬度需在手機貼圖上限內');
});
test('引用的技能 id 都存在，且一個技能只對應一張圖',()=>{
 const ids=new Set(skills.map(s=>s.id)),used=Object.values(SPRITES).flatMap(s=>s.skills||[]);
 for(const id of used)assert.ok(ids.has(id),id);
 assert.equal(new Set(used).size,used.length);
});
test('只有技能的傷害事件會套用；普攻、持續傷害與其他事件不套用',()=>{
 const base={type:'impact',skillId:'warrior-heavy-strike',actionKind:'skill'};
 assert.equal(resolve(base),'fx_heavy_strike');
 for(const patch of [{actionKind:'basic'},{periodic:true},{type:'hit'},{type:'cast'},{skillId:'mage-fireball'},{skillId:undefined}])assert.equal(resolve({...base,...patch}),null,JSON.stringify(patch));
 assert.equal(resolve({type:'freeze'}),'fx_ice_shatter');
 assert.equal(resolve(),null);
});
test('同一次行動只有第一個目標是主目標，不同行動者各自計算',()=>{
 const claimed=new Map();
 assert.equal(claim(claimed,0,'fx_heavy_strike','a'),true);
 assert.equal(claim(claimed,0,'fx_heavy_strike','b'),false);
 assert.equal(claim(claimed,0,'fx_heavy_strike','a'),true);
 assert.equal(claim(claimed,1,'fx_heavy_strike','b'),true);
});
test('標記 allTargets 的特效每個命中目標都播放',()=>{
 const claimed=new Map();
 for(const id of ['fx_arrow_rain','fx_earth_tremor'])for(const target of ['a','b','c'])assert.equal(claim(claimed,0,id,target),true,id);
});
test('沒有圖片載入環境或未知 id 時回傳 null，由原本圖形代替',()=>{assert.equal(ready('fx_slash'),null);assert.equal(ready('unknown'),null);});
