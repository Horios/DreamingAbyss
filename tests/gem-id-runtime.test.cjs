'use strict';
// 寶石 id（gem-speed-1）在掉落、說明、圖示與規則驗證上都要對到同一顆寶石。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const Gems=require('../js/items/gem-ids.js'),Drops=require('../js/world/drop-rework-model.js'),doc=require('../data/balance.json');
const gems=doc.skillSystem.gems;

test('寶石掉落池抽到的就是池內設定的寶石',()=>{
 const pools=doc.balanceSettings.drops.entries.filter(r=>r.type==='gemPool');assert.ok(pools.length);
 for(const r of pools){
  const seen=new Set();for(let i=0;i<200;i++)seen.add(Gems.idOf(Drops.pickGem(r.pool,()=>i/200)));
  assert.deepEqual([...seen].sort(),r.pool.map(p=>p.key).sort(),r.id);
 }
});
test('寶石效果以種類 id 查找，每顆都有數值；自動產生的說明寫出實際數值',()=>{
 for(let i=0;i<Gems.COUNT;i++){
  const s=Gems.statOf(gems,i),id=Gems.idOf(i),base=gems.find(g=>id.startsWith('gem-'+g.kind+'-')).base;
  assert.deepEqual(s,{stat:base.stat,unit:base.unit,value:base.values[Number(id.slice(-1))-1]});
  assert.ok(Gems.describe(gems,i).includes('+'+(s.unit==='ratio'?Math.round(s.value*1e4)/100+'%':s.value)),id);
 }
 assert.equal(Gems.statOf(gems,99),null);
});
test('隨機寶石涵蓋全部五種',()=>{
 assert.deepEqual([...new Set(Array.from({length:50},(_,i)=>Gems.randomKind(()=>i/50)))],[0,1,2,3,4]);assert.equal(Gems.randomKind(()=>1),4);
});
test('寶石與 BOSS 裝備的圖示各自對應，沒有落到預設圖',()=>{
 const ctx={EmberwildGemIds:Gems,EmberwildDropRework:{formKey:()=>null},GAMEPLAY_SETTINGS:doc.balanceSettings,CLASSES:doc.classes};ctx.globalThis=ctx;
 vm.createContext(ctx);vm.runInContext(read('js/ui/item-art.js'),ctx);const art=ctx.EmberwildItemArt.resolve;
 assert.deepEqual(Gems.ids().map(id=>art('gem',id)),Gems.ids().map((_,i)=>'gem_'+i));assert.equal(art('gem','7'),'gem_7');
 const bosses=doc.balanceSettings.maps.catalog.flatMap((m,region)=>doc.classes.map((c,job)=>[art('equipment','boss:'+m.id+':'+c.id),art('equipment','',{id:'x',boss:0,region,job})]));
 for(const [byKey,byGear] of bosses){assert.match(byKey,/^eq_boss_/);assert.equal(byKey,byGear);}
 assert.equal(new Set(bosses.map(b=>b[0])).size,bosses.length);
});
test('程式不再用位置比對寶石種類，也不把寶石 key 直接轉數字',()=>{
 const bad=[];(function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(p.endsWith('.js')&&!p.endsWith('gem-ids.js'))fs.readFileSync(p,'utf8').split('\n').forEach((l,i)=>{if(/\.kind===(id|i|gem|type)%\d/.test(l)||/pick\([^)]*\)\.key\)\|\|0/.test(l)||/GemSellPrice\(Number\(/.test(l))bad.push(path.relative(root,p)+':'+(i+1));});}})(path.join(root,'js'));
 assert.deepEqual(bad,[]);
});
