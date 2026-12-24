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
test('寶石各有自己的圖示；BOSS 裝備以圖鑑引用或實際裝備查到同一張圖',()=>{
 const ctx={EmberwildGemIds:Gems,EmberwildDropRework:{formKey:()=>null},GAMEPLAY_SETTINGS:doc.balanceSettings,CLASSES:doc.classes,__EMBERWILD_INVENTORY_ICON:()=>''};ctx.globalThis=ctx;ctx.EmberwildSteps=require('../js/core/steps.js').create({},ctx);
 vm.createContext(ctx);vm.runInContext(read('js/ui/item-art.js'),ctx);const art=ctx.EmberwildItemArt.resolve;
 assert.deepEqual(Gems.ids().map(id=>art('gem',id)),Gems.ids().map((_,i)=>'gem_'+i));assert.equal(art('gem','7'),'gem_7');
 ctx.GAMEPLAY_SETTINGS=structuredClone(doc.balanceSettings);ctx.GAMEPLAY_SETTINGS.maps.catalog.unshift({...ctx.GAMEPLAY_SETTINGS.maps.catalog[0],id:'map-without-art'});
 const bosses=ctx.GAMEPLAY_SETTINGS.maps.catalog.flatMap((m,region)=>doc.classes.map((c,job)=>[art('equipment','boss:'+m.id+':'+c.id),art('equipment','',{id:'x',boss:0,region,job})]));
 for(const [byKey,byGear] of bosses){assert.match(byKey,/^eq_boss_/);assert.equal(byKey,byGear);}
});
