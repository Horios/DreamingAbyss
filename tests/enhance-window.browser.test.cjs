'use strict';
// v0.277: the shared floating enhancement window replaces the workshop page and the gear window's enhance section.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {openRuntime}=require('./runtime.cjs'),root=path.resolve(__dirname,'..');

test('the gear window opens the shared enhancement window: stars, next stat, rates, materials, enhance; locked before map one',async()=>{
 const g=await openRuntime(root),p=g.page;
 try{
  const id=await p.evaluate(()=>{selectSaveSlot(1);start(0);closeModal();clearInterval(timer);const h=playerHero(),x=gear(0,0,h.job);addGear(x);equipSharedGear(x.id,memberKey(h));x.plus=2;state.ore=0;state.dust=0;return x.id;});
  await p.evaluate(id=>openUnifiedGearModal(id),id);
  assert.equal(await p.locator('#modal [data-gear-drawer="enhance"]').count(),0,'the old enhance section is gone');
  assert.equal(await p.locator('#modal .gear-open-enhance').count(),0,'item details carry no enhance button');
  await p.evaluate(()=>{closeModal();setTab('equipment');});
  const open=p.locator('.bag-enhance-open');assert.equal(await open.count(),1,'the bag has one 強化 button');
  await open.click();await p.evaluate(id=>openEnhanceWindow(id),id);
  const w=p.locator('#enhance-window');await w.waitFor();
  // Before map one is cleared the window explains the lock and offers no 強化.
  assert.match(await w.innerText(),/通關地圖一/);assert.equal(await w.locator('.enhance-go button').count(),0);
  await p.evaluate(()=>{party.mapClears={map0:true};render();});
  assert.equal(await w.locator('.enhance-stars span.is-on').count(),2);
  assert.equal(await w.locator('.enhance-stars span').count(),await p.evaluate(()=>__EMBERWILD_ENHANCE.max));
  assert.match(await w.locator('.enhance-step').innerText(),/\+2[\s\S]*\+3/);
  assert.match(await w.locator('.enhance-delta').innerText(),/攻擊\s*\+\d+/);
  assert.match(await w.locator('.enhance-rate').innerText(),/成功\s*100\.00%[\s\S]*失敗\s*0\.00%/);
  assert.equal(await w.locator('.enhance-go button').isDisabled(),true,'no materials, no 強化');
  await p.evaluate(()=>{state.ore=1e5;state.dust=1e5;state.materials['以太鍛鐵']=1e5;render();});
  await w.locator('.enhance-go button').click();
  assert.equal(await p.evaluate(id=>findGear(id).plus,id),3);
  assert.equal(await w.locator('.enhance-stars span.is-on').count(),3,'the window follows the result');
  // The other operations open the gear window at that section.
  await w.locator('.enhance-menu button',{hasText:'單條洗鍊'}).click();
  assert.equal(await w.isVisible(),false);
  assert.equal(await p.evaluate(()=>document.querySelector('#modal [data-gear-drawer="reforge"]')?.open),true);
  // Phones: the window fits the screen.
  await p.evaluate(id=>{closeModal();openEnhanceWindow(id);},id);await p.setViewportSize({width:320,height:640});
  assert(await w.evaluate(el=>{const b=el.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth+1;}));
  // Phones: the four operation tabs share one full-width row and each label stays on one line.
  const tabs=await w.locator('.enhance-menu button').evaluateAll(bs=>bs.map(b=>{const r=b.getBoundingClientRect();return {top:Math.round(r.top),h:r.height,lh:parseFloat(getComputedStyle(b).lineHeight)||16};}));
  assert.equal(new Set(tabs.map(t=>t.top)).size,1,'one row');assert(tabs.every(t=>t.h<t.lh*2+14),'labels do not wrap');
  // Without an id the window starts on an item that can be enhanced.
  await p.evaluate(()=>closeEnhanceWindow());assert.equal(await p.evaluate(()=>openEnhanceWindow()),true);
  assert.deepEqual(g.errors,[]);
 }finally{await g.browser.close();}
});
