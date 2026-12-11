'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {openRuntime}=require('./runtime.cjs'),root=path.resolve(__dirname,'..');

// v0.285: desktop keeps a fixed left column (總覽 by default); its pages open there without moving the centre page.
test('left column stays in place, opens pages beside the battle and returns to 總覽 when a page moves to the centre',async()=>{
 const g=await openRuntime(root,'index.html',{},{journalFolded:true}),p=g.page;
 try{
  await p.setViewportSize({width:1366,height:768});
  await p.evaluate(()=>{selectSaveSlot(1);start(0);clearInterval(timer);closeModal();setTab('battle');});
  assert.deepEqual(await p.evaluate(()=>getSideDocks()),{left:'overview',right:''});
  const left=()=>p.evaluate(()=>{const r=document.querySelector('main.side-dock').getBoundingClientRect();return [Math.round(r.left),Math.round(r.width)];});
  const start=await left();
  await p.evaluate(()=>{openFromShortcut('equipment');openFromShortcut('shop');});
  assert.equal(await p.evaluate(()=>tab),'battle');
  assert.equal(await p.evaluate(()=>getSideDocks().left),'shop');
  await p.evaluate(()=>{setTab('town');openTownHub('shop');});
  assert.equal(await p.evaluate(()=>currentTownSubMode()),'shop','a shop opened from the town page opens in the centre');
  assert.equal(await p.evaluate(()=>getSideDocks().left),'overview','the column showing the same page returns to 總覽');
  await p.evaluate(()=>setTab('battle'));
  assert.deepEqual(await left(),start,'the column keeps its place and width');
  await p.evaluate(()=>{openFromShortcut('worn');moveSideDockToCentre('left');});
  assert.equal(await p.evaluate(()=>tab),'worn');
  assert.equal(await p.evaluate(()=>getSideDocks().left),'overview');
  assert.deepEqual(await left(),start);
  assert.equal(await p.locator('.dock-return-bar').count(),1);
  await p.evaluate(()=>setTab('equipment'));
  assert.equal(await p.evaluate(()=>tab),'equipment','sub-pages of an expanded page stay in the centre');
  await p.evaluate(()=>returnToExploration());
  assert.equal(await p.evaluate(()=>tab),'battle');
  await p.setViewportSize({width:1000,height:768});
  await p.evaluate(()=>{setTab('worn');});
  assert.equal(await p.evaluate(()=>tab),'worn','narrow screens open the page in the centre');
  assert.equal(await p.locator('main.side-dock').count(),0);
  assert.deepEqual(g.errors,[]);
 }finally{await g.browser.close();}
});

test('stackable items can be tracked up to the limit, show their count in 總覽 and survive a reload',async()=>{
 const g=await openRuntime(root,'index.html',{},{journalFolded:true}),p=g.page;
 try{
  await p.setViewportSize({width:1366,height:768});
  await p.evaluate(()=>{selectSaveSlot(1);start(0);clearInterval(timer);closeModal();setTab('battle');openFromShortcut('equipment');setInventoryCategory('materials');document.querySelector('main.side-dock .bag-cell[data-bag-ref]').click();});
  await p.locator('#modal .item-track-button').click();
  assert.match(await p.locator('#modal .item-track-button').innerText(),/取消追蹤/);
  const id=await p.evaluate(()=>party.trackedItems[0]);
  await p.evaluate(()=>{closeModal();setSideDock('left','overview');});
  assert.equal(await p.locator(`.tracked-items [data-tracked-count="${id}"]`).innerText(),await p.evaluate(i=>EmberwildItems.count(i).toLocaleString(),id));
  const max=await p.evaluate(()=>trackedItemsMax());
  assert.equal(await p.evaluate(m=>{for(let i=0;i<m+3;i++)toggleItemTracking('material:test-'+i);return party.trackedItems.length;},max),max);
  await p.evaluate(()=>save());await p.reload();await p.evaluate(()=>selectSaveSlot(1));
  assert.equal(await p.evaluate(()=>party.trackedItems.length),max);
  assert.equal(await p.evaluate(i=>party.trackedItems.includes(i),id),true);
  assert.deepEqual(g.errors,[]);
 }finally{await g.browser.close();}
});

test('the column offers 角色能力 and 技能, folds 每日委託 and tracks quests in 總覽',async()=>{
 const g=await openRuntime(root,'index.html',{},{journalFolded:true}),p=g.page;
 try{
  await p.setViewportSize({width:1366,height:768});
  await p.evaluate(()=>{selectSaveSlot(1);start(0);clearInterval(timer);closeModal();setTab('battle');});
  const tabs=await p.locator('main.side-dock .side-dock-tabs button').allInnerTexts();
  assert.deepEqual(tabs,['總覽','裝備','背包','角色能力','技能','商店']);
  assert.equal(await p.evaluate(()=>setSideDock('left','skills')),true);
  assert.equal(await p.evaluate(()=>setSideDock('left','quests')),false);
  await p.evaluate(()=>setSideDock('left','overview'));
  const fold=p.locator('main.side-dock details.dock-fold[data-fold="daily"]');
  assert.equal(await fold.evaluate(e=>e.open),true);
  await fold.locator('summary').click();
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('dreamingAbyss.dockFolds')||'{}').daily===true);
  await p.evaluate(()=>render());
  assert.equal(await fold.evaluate(e=>e.open),false,'the fold stays closed after a redraw');
  const id=await p.evaluate(()=>{const ids=Object.entries(party.story.quests).filter(([,r])=>!r.done).map(([id])=>id);return ids[0];});
  assert.ok(id,'a running quest exists');
  assert.equal(await p.evaluate(i=>toggleQuestTracking(i),id),true);
  await p.evaluate(()=>render());
  assert.equal(await p.locator(`main.side-dock [data-tracked-quest="${id}"]`).count(),1);
  await p.evaluate(()=>save());await p.reload();await p.evaluate(()=>selectSaveSlot(1));
  assert.deepEqual(await p.evaluate(()=>party.trackedQuests),[id]);
  assert.deepEqual(g.errors,[]);
 }finally{await g.browser.close();}
});
