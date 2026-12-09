'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {openRuntime}=require('./runtime.cjs'),root=path.resolve(__dirname,'..');

// v0.280: wide screens open 裝備/背包 in a left dock and 任務/委託/商店 in a right dock, keeping the centre page.
test('side docks open beside the battle on wide screens and fall back to the centre when narrow',async()=>{
 const g=await openRuntime(root,'index.html',{},{journalFolded:true}),p=g.page;
 try{
  await p.setViewportSize({width:1900,height:918});
  await p.evaluate(()=>{selectSaveSlot(1);start(0);clearInterval(timer);closeModal();setTab('battle');});
  await p.evaluate(()=>{setTab('equipment');openTownHub('shop');});
  assert.equal(await p.evaluate(()=>tab),'battle');
  assert.deepEqual(await p.evaluate(()=>getSideDocks()),{left:'equipment',right:'shop'});
  assert.equal(await p.locator('main.side-dock[data-dock="left"] .side-dock-body').count(),1);
  const box=await p.evaluate(()=>{const m=document.querySelector('#app>.layout>main:not(.side-dock)').getBoundingClientRect(),l=document.querySelector('main.side-dock[data-dock="left"]').getBoundingClientRect(),r=document.querySelector('main.side-dock[data-dock="right"]').getBoundingClientRect();return {m:[m.left,m.right],l:[l.left,l.right],r:[r.left,r.right]};});
  assert(box.l[1]<=box.m[0]+1&&box.r[0]>=box.m[1]-1,JSON.stringify(box));
  await p.evaluate(()=>moveSideDockToCentre('left'));
  assert.equal(await p.evaluate(()=>tab),'equipment');
  assert.equal(await p.evaluate(()=>getSideDocks().left),'');
  await p.setViewportSize({width:1280,height:800});
  await p.evaluate(()=>{setTab('battle');setTab('worn');});
  assert.equal(await p.evaluate(()=>tab),'worn');
  assert.deepEqual(await p.evaluate(()=>getSideDocks()),{left:'',right:''});
  assert.deepEqual(g.errors,[]);
 }finally{await g.browser.close();}
});
