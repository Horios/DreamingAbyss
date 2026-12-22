'use strict';
// 地圖改用字串 id 後，以通關紀錄與地圖 id 查表的地方不可再使用 map0、map1。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),P=require('../js/balance/progression-model.js');
const doc=JSON.parse(fs.readFileSync(path.join(root,'data/balance.json'),'utf8')),maps=doc.balanceSettings.maps.catalog.map(m=>m.id);

test('clearing a map by its id raises the character level cap',()=>{
  assert.equal(P.levelCap(10,{}),10);
  assert.equal(P.levelCap(10,null),10);
  assert.equal(P.levelCap(10,{'map-nameless-forest':true}),15);
  assert.equal(P.levelCap(10,{'map-nameless-forest':true,'map-outer-wilds':true}),20);
  for(const r of P.LEVEL_CAP_CLEARS)assert.ok(maps.includes(r.mapId),r.mapId);
});
test('battlefield backgrounds are looked up by existing map ids and point at existing pictures',()=>{
  const src=fs.readFileSync(path.join(root,'js/ui/seconds-battle.js'),'utf8'),css=fs.readFileSync(path.join(root,'css/tabletop-paper.css'),'utf8');
  const table=new Function('return '+src.match(/FIELD_BACKGROUNDS=Object\.freeze\((\{[\s\S]*?\n \})\)/)[1])();
  for(const [id,art] of Object.entries(table)){
    assert.ok(maps.includes(id),id);
    for(const key of [art.normal,art.boss]){assert.ok(fs.existsSync(path.join(root,'data/art/backgrounds',key+'.webp')),key);assert.ok(css.includes('data-field-bg="'+key+'"'),key);}
  }
});
test('no script reads the old positional map keys',()=>{
  const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):e.name.endsWith('.js')?[path.join(d,e.name)]:[]);
  for(const file of walk(path.join(root,'js')))assert.doesNotMatch(fs.readFileSync(file,'utf8'),/\.map\d\b|'map'\+/,file);
});
