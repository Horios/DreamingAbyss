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
  assert.equal(await w.locator('.enhance-stars').count(),0,'no star row');
  assert.match(await w.locator('.enhance-step').innerText(),/\+2[\s\S]*\+3/);
  assert.match(await w.locator('.enhance-delta').innerText(),/攻擊\s*\+\d+/);
  assert.match(await w.locator('.enhance-rate').innerText(),/成功\s*100\.00%[\s\S]*失敗\s*0\.00%/);
  assert.equal(await w.locator('.enhance-go button').isDisabled(),true,'no materials, no 強化');
  await p.evaluate(()=>{state.ore=1e5;state.dust=1e5;state.materials['以太鍛鐵']=1e5;render();});
  await w.locator('.enhance-go button').click();
  assert.equal(await p.evaluate(id=>findGear(id).plus,id),3);
  assert.match(await w.locator('.enhance-step').innerText(),/\+3[\s\S]*\+4/,'the window follows the result');
  // v0.302: only the item's own numbers, no hero totals or worn list.
  assert.match(await w.locator('.enhance-gear-stats').innerText(),/攻擊/);
  assert.equal(await w.locator('.enhance-side-block').count(),0);
  assert.equal(await w.locator('.enhance-picker select').count(),0,'no dropdown picker');
  // The other operations are tabs of this window.
  await w.locator('.enhance-menu button',{hasText:'單條洗鍊'}).click();
  assert.equal(await w.isVisible(),true);
  assert.equal(await p.evaluate(()=>document.getElementById('modal').open),false,'the gear window stays closed');
  assert.match(await w.locator('.enhance-op-reforge').innerText(),/洗鍊|解鎖/);
  await w.locator('.enhance-menu button',{hasText:'寶石鑲嵌'}).click();assert.equal(await w.locator('.enhance-item-frame').count(),1,'socket tab shows an item frame (empty when nothing has sockets)');
  await w.locator('.enhance-menu button',{hasText:'信物萃取'}).click();assert.equal(await w.locator('.enhance-main').count(),1);
  // Clicking the item frame opens the picker with 背包 / 裝備欄.
  await w.locator('.enhance-menu button',{hasText:'裝備強化'}).click();
  const other=await p.evaluate(()=>{const x=gear(0,0,playerHero().job);addGear(x);return x.id;});
  await w.locator('.enhance-item-frame').click();
  const pk=p.locator('#enhance-picker');await pk.waitFor();
  await pk.locator('.enhance-pick-tabs button',{hasText:'裝備欄'}).click();
  assert.equal(await pk.locator(`[data-gear-id="${id}"]`).count(),1,'worn item in 裝備欄');
  await pk.locator('.enhance-pick-tabs button',{hasText:'背包'}).click();
  await pk.locator(`[data-gear-id="${other}"]`).click();
  assert.equal(await pk.isVisible(),false);
  assert.match(await w.locator('.enhance-step').innerText(),/\+0/);
  await p.evaluate(id=>openEnhanceWindow(id),id);
  // The town has a 強化工坊 card that opens the window.
  await p.evaluate(()=>{closeEnhanceWindow();openTownHub('');});
  await p.locator('[data-town-card="enhance"] button').click();
  assert.equal(await w.isVisible(),true);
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

test('v0.303: hint, hover data, gem icons socket into the chosen hole, extraction picks its token in the picker',async()=>{
 const g=await openRuntime(root),p=g.page;
 try{
  const id=await p.evaluate(()=>{selectSaveSlot(1);start(0);closeModal();clearInterval(timer);EmberwildStages.isUnlocked=()=>true;const h=playerHero(),x=gear(3,0,h.job);x.skillSockets={count:2,gems:[null,null]};x.skillId=__EMBERWILD_SKILLS.system().definitions.find(s=>s.sources?.some(q=>q.type==='equipment')).id;addGear(x);h.gems[0]=2;h.gems[1]=3;state.bag.push(__EMBERWILD_TOKEN_TEST.makeToken('arcane',1));return x.id;});
  await p.evaluate(id=>openEnhanceWindow(id,'socket'),id);const w=p.locator('#enhance-window');
  assert.match(await w.locator('.enhance-hint').first().innerText(),/點擊中央裝備格/);
  assert.match(await w.locator('.enhance-gear-stats').innerText(),/鑲嵌孔\s*0 \/ 2/);
  const gems=w.locator('.enhance-gem-grid .enhance-gem');assert.equal(await gems.count(),2);
  assert.equal(await gems.first().getAttribute('data-item-kind'),'gem');assert.match(await gems.first().innerText(),/I[\s\S]*2/);
  await w.locator('.enhance-socket').nth(1).click();await gems.nth(1).click();
  assert.deepEqual(await p.evaluate(id=>findGear(id).skillSockets.gems,id),[null,1]);
  await w.locator('.enhance-item-frame').first().click();
  assert.equal(await p.locator('#enhance-picker .enhance-pick').first().getAttribute('data-item-kind'),'equipment','picker cells carry hover data');
  await p.evaluate(()=>enhanceWindowClosePicker());
  await w.locator('.enhance-menu button',{hasText:'信物萃取'}).click();
  assert.match(await w.locator('.enhance-warning').innerText(),/技能裝備會被破壞/);
  await w.locator('.enhance-target-frame').click();
  await p.locator('#enhance-picker .enhance-pick').first().click();
  p.on('dialog',d=>d.accept());await w.locator('.enhance-op-extract .enhance-go button').click();
  assert.equal(await p.evaluate(id=>!!findGear(id),id),false,'the skill gear is consumed');
  assert.equal(await w.isVisible(),true);
  assert.deepEqual(g.errors,[]);
 }finally{await g.browser.close();}
});
