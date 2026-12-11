const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const M=require('../js/world/monster-design-model.js');
const root=path.resolve(__dirname,'..');
const plain=x=>JSON.parse(JSON.stringify(x));
test('fixed and random lineups preserve counts, guarantee a BOSS and exclude disabled bosses',()=>{
 const maps=[{mapType:'normal',bossEnabled:true,bossStageMode:'fixed',bossStageRandomCount:3,name:'測試地圖'}],rows=[{id:'a',mapIndex:0,kind:'boss',enabled:true,bossStageCount:1,spawnWeight:1},{id:'b',mapIndex:0,kind:'boss',enabled:true,bossStageCount:1,spawnWeight:3},{id:'c',mapIndex:0,kind:'elite',enabled:false,bossStageCount:2},{id:'d',mapIndex:0,kind:'boss',enabled:false,bossStageCount:20}];
 assert.deepEqual(M.stageIssues(maps,rows),[]);assert.equal(M.stageRows(maps,rows,0).reduce((n,s)=>n+s.count,0),4);maps[0].bossStageMode='random';
 for(const rng of [()=>0,()=>.99999,()=>.35]){const specs=M.stageRows(maps,rows,0,rng);assert.equal(specs.reduce((n,s)=>n+s.count,0),3);assert(specs.some(s=>s.kind==='boss'));assert(!specs.some(s=>s.row.id==='d'));for(const spec of specs)assert(spec.count<=spec.row.bossStageCount);}
 maps[0].bossStageRandomCount=5;assert(M.stageIssues(maps,rows).length);maps[0].bossEnabled=false;assert.deepEqual(M.stageRows(maps,rows,0),[]);
});
