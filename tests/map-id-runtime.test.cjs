'use strict';
// 程式以地圖 id 決定等級上限；發布資料的地圖改 id 時必須同步修改 LEVEL_CAP_CLEARS。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),P=require('../js/balance/progression-model.js');
const doc=JSON.parse(fs.readFileSync(path.join(root,'data/balance.json'),'utf8')),maps=doc.balanceSettings.maps.catalog.map(m=>m.id);

test('clearing a map by its id raises the character level cap',()=>{
  assert.equal(P.levelCap(10,{}),10);
  assert.equal(P.levelCap(10,null),10);
  const clears={};let cap=10;
  for(const r of P.LEVEL_CAP_CLEARS){assert.ok(maps.includes(r.mapId),'地圖不存在：'+r.mapId);clears[r.mapId]=true;cap=Math.max(cap,r.level);assert.equal(P.levelCap(10,clears),cap);}
  assert.ok(cap>10);assert.equal(P.levelCap(99,clears),99,'an own higher cap is kept');
});
