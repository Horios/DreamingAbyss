'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{openRuntime}=require('./runtime.cjs');
const root=require('node:path').resolve(__dirname,'..');

test('v0.211 grid bag: a worn token is not a bag slot; the worn page manages it',async()=>{
 const g=await openRuntime(root),p=g.page;
 try{
  const shown=await p.evaluate(()=>{selectSaveSlot(1);start(0);closeModal();recruitCompanion(10);closeModal();clearInterval(timer);running=false;
   const t=__EMBERWILD_TOKEN_TEST.makeToken('berserk');state.bag.push(t);equipCompanionToken(t.id,10);closeModal();
   setTab('equipment');setInventoryCategory('tokens');return [!!document.querySelector(`.bag-cell[data-bag-ref="g:${t.id}"]`),EmberwildItems.slots().tabs.token.used];});
  assert.deepEqual(shown,[false,0]);assert.deepEqual(g.errors,[]);
 }finally{await g.browser.close();}
});
// v0.276: the bag has no fixed token detail pane; a tap opens the gear window, whose 穿戴給 button equips the token.
test('backpack token: a tap opens the gear window and 穿戴給 equips the companion without consuming the token',async()=>{
 const g=await openRuntime(root),p=g.page;
 try{
  for(const width of [1280,390]){
   await p.setViewportSize({width,height:900});
   const id=await p.evaluate(()=>{if(!state){selectSaveSlot(1);start(0);closeModal();recruitCompanion(10);closeModal();}clearInterval(timer);running=false;
    const t=__EMBERWILD_TOKEN_TEST.makeToken('berserk');state.bag.push(t);closeModal();
    setTab('equipment');setInventoryCategory('tokens');return t.id;});
   await p.locator(`.bag-cell[data-bag-ref="g:${id}"]`).click();
   const button=p.locator('#modal[open] button',{hasText:'穿戴給'});
   assert.equal(await button.count(),1);
   assert.equal(await button.isDisabled(),false,'穿戴 must not be disabled');
   await button.click();
   await p.waitForFunction(id=>gearWearer(id)?.companionId===10,id);
   assert.equal(await p.evaluate(id=>!!findGear(id),id),true,'wearing never consumes the token');
   await p.evaluate(()=>closeModal());
  }
  assert.deepEqual(g.errors,[]);
 }finally{await g.browser.close();}
});
