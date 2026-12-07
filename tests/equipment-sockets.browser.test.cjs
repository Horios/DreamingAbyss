const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {openRuntime}=require('./runtime.cjs');
const root=path.resolve(__dirname,'..');

test('equipment sockets: horizontal icons, icon gem choices, stat gems and inventory indicators on desktop/mobile',async()=>{
 const r=await openRuntime(root),p=r.page;
 // Socket edits redraw the panel asynchronously; read the UI only after it reflects the edit.
 const eventually=async(read,expected,message)=>{for(let i=0;i<100&&await read()!==expected;i++)await p.waitForTimeout(50);assert.equal(await read(),expected,message);};
 try{
  // Starting a save can asynchronously settle offline rewards. Its receipt
  // is a real blocking dialog, so complete/acknowledge it before testing sockets.
  await p.evaluate(()=>{selectSaveSlot(1);start(0);closeModal();});
  await p.waitForFunction(()=>globalThis.EmberwildOffline&&!EmberwildOffline.busy,{},{timeout:60000});
  assert.equal(await p.evaluate(()=>EmberwildOffline.failed),false,'offline settlement must complete successfully');
  const settlement=p.locator('#offline-settlement');
  const retry=settlement.locator('[onclick="retryOfflineExploration()"]');
  assert.equal(await retry.count(),0,'offline settlement must not fail before socket interactions');
  const receipt=settlement.locator('[onclick="acknowledgeOfflineExploration()"]');
  if(await receipt.count())await receipt.click();
  await settlement.waitFor({state:'hidden',timeout:30000});
  await p.evaluate(()=>{
   const h=playerHero(),g=gear(3,0,h.job);
   Object.assign(g,{id:'socket-ui',skillId:'tutorial_echo',skillSockets:{version:1,count:3,gems:[null,null,null]}});
   state.bag.push(g);h.gems=Array(15).fill(0);h.gems[0]=h.gems[1]=h.gems[12]=3;equipSharedGear(g.id,memberKey(h),3);
   moveToWorkshop(g.id);
  });
  // v0.263: moveToWorkshop opens the unified gear modal; sockets are edited in its socket drawer.
  const [GEMNAME0,GEMNAME1,GEMNAME12]=await p.evaluate(()=>[GEMS[0].name,GEMS[1].name,GEMS[12].name]);
  const drawer=p.locator('#modal [data-gear-drawer="socket"]');
  const slots=drawer.locator('.gear-modal-socket-row').nth(0).locator('button');
  const gems=drawer.locator('.gear-modal-socket-row').nth(1).locator('button');
  const sock=()=>p.evaluate(()=>JSON.stringify(findGear('socket-ui').skillSockets.gems));
  for(const width of [1280,390]){
   await p.setViewportSize({width,height:900});
   await drawer.waitFor();await p.evaluate(()=>{document.querySelector('#modal [data-gear-drawer="socket"]').open=true;});
   assert.equal(await slots.count(),3,'the drawer lists the three sockets');
   assert.equal(await gems.count(),3,'only owned gems are offered');
   assert(await drawer.evaluate(el=>{const b=el.getBoundingClientRect();return b.left>=-1&&b.right<=innerWidth+1;}),'socket drawer fits viewport');
   assert.equal(await drawer.locator('select').count(),0);
   await slots.nth(0).click();await gems.filter({hasText:GEMNAME0}).click();
   await eventually(sock,'[0,null,null]');
   assert.equal(await p.evaluate(()=>playerHero().gems[0]),2);
   await p.evaluate(()=>document.querySelector('#modal [data-gear-drawer="socket"]').open=true);
   await gems.filter({hasText:GEMNAME1}).click();
   await eventually(sock,'[1,null,null]');
   assert.equal(await p.evaluate(()=>playerHero().gems[0]),3,'replacing refunds prior gem');
   assert.equal(await p.evaluate(()=>playerHero().gems[1]),2);
   await p.evaluate(()=>document.querySelector('#modal [data-gear-drawer="socket"]').open=true);
   await slots.nth(2).click();await gems.filter({hasText:GEMNAME12}).click();
   await eventually(sock,'[1,null,12]');
   await p.evaluate(()=>document.querySelector('#modal [data-gear-drawer="socket"]').open=true);
   await drawer.locator('button:has-text("免費拆除")').click();
   await slots.nth(0).click();await drawer.locator('button:has-text("免費拆除")').click();
   await eventually(sock,'[null,null,null]');
   assert.equal(await p.evaluate(()=>playerHero().gems[1]),3);
  }
  await p.evaluate(()=>closeModal());
  await p.evaluate(()=>{
   const g=findGear('socket-ui');socketEquipmentGem(g.id,1,0);
   // v0.211 grid bag: worn gear stays off the bag grid, so take it off to read its bag slot.
   const h=playerHero();h.equipped[h.equipped.indexOf(g.id)]=null;
   for(let n=0;n<3;n++){
    const item=gear(1,3,0,playerHero().job);
    Object.assign(item,{id:'socket-count-'+n,skillSockets:{version:1,count:n,gems:Array(n).fill(null)}});
    addGear(item);
   }
   setTab('equipment');setInventoryCategory('equipment');setGearInventoryFilter('worn','all');/* v0.184: worn gear is hidden by default */
  });
  for(const width of [1280,390]){
   await p.setViewportSize({width,height:900});
   // v0.211 grid bag: the bag slot carries the same socket badge.
   for(let n=0;n<3;n++)assert.equal(await p.locator('.bag-cell[data-bag-ref="g:socket-count-'+n+'"] .equipment-socket-badge svg').count(),n);
   const badge=p.locator('.bag-cell[data-bag-ref="g:socket-ui"] .equipment-socket-badge');
   assert.equal(await badge.locator('svg').count(),3);
   assert.match(await badge.getAttribute('aria-label'),/第 2 孔：赤焰石/);
   assert.equal(await badge.locator('circle').nth(0).getAttribute('fill'),'none');
   assert.equal(await badge.locator('circle').nth(1).getAttribute('fill'),await p.evaluate(()=>GEMS[0].color));
   assert(await badge.evaluate(el=>el.getBoundingClientRect().right<=innerWidth+1));
  }
  assert.deepEqual(r.errors,[]);
 }finally{await r.browser.close();}
});
