const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {openRuntime}=require('./runtime.cjs'),{ADD_TEST_COMPANIONS}=require('./headless-runtime.cjs');const root=path.resolve(__dirname,'..');
test('Chromium: token UI, normal player equipment, enhancement, reserves and real reload',async()=>{
 const g=await openRuntime(root),p=g.page;
 try{
  /* v0.228: 12 is a skill-less test companion (the game ships 洛恩 and 艾琳). */await p.evaluate(ADD_TEST_COMPANIONS);
  await p.evaluate(()=>{selectSaveSlot(1);start(0);});await p.waitForTimeout(40);
  const ids=await p.evaluate(()=>{closeModal();clearInterval(timer);recruitCompanion(10);closeModal();recruitCompanion(12);closeModal();const a=__EMBERWILD_TOKEN_TEST.makeToken('arcane',2),b=__EMBERWILD_TOKEN_TEST.makeToken('berserk',1);state.bag.push(a,b);setTab('worn');return [a.id,b.id];});await p.waitForTimeout(40);await p.evaluate(()=>closeModal());
  assert.equal(await p.locator('.worn-character-item').count(),0);assert.equal(await p.locator('.worn-player-equipment').count(),1);assert.equal(await p.locator('.worn-slot').count(),5);assert.equal(await p.locator('.token-slot').count(),2);
  await p.locator('[data-token-owner="10"]').getByRole('button',{name:'更換信物',exact:true}).click();await p.locator('[data-token-id="'+ids[0]+'"]').click();assert.equal(await p.evaluate(()=>partyMember(10).tokenId),ids[0]);
  await p.locator('[data-token-owner="10"]').getByRole('button',{name:'更換信物',exact:true}).click();assert.match(await p.locator('#modal').innerText(),/換裝比較/);await p.locator('[data-token-id="'+ids[1]+'"]').click();assert.equal(await p.evaluate(()=>partyMember(10).tokenId),ids[1]);
  await p.locator('[data-token-owner="10"]').getByRole('button',{name:'卸下',exact:true}).click();assert.equal(await p.evaluate(()=>partyMember(10).tokenId),null);
  await p.evaluate(()=>setTab('equipment'));await p.locator('[data-bag-tab="tokens"]').click();await p.locator('.bag-panel[data-bag-category="tokens"]').waitFor();/* v0.211 grid bag */
  // The bag lists tokens as item slots; equipping happens in 裝備與信物.
  assert.deepEqual(await p.locator('main [data-item-kind="token"]').evaluateAll(n=>n.map(e=>e.dataset.itemKey).sort()),['arcane','berserk']);
  await p.evaluate(()=>setTab('worn'));await p.locator('[data-token-owner="12"]').getByRole('button',{name:'更換信物',exact:true}).click();await p.locator('[data-token-id="'+ids[0]+'"]').click();assert.equal(await p.evaluate(()=>partyMember(12).tokenId),ids[0]);
  await p.evaluate(()=>{party.active=[0,10];setPartnerEnlisted(12,false);state.ore=10000;state.dust=10000;state.materials['以太鍛鐵']=1000;party.mapClears={...party.mapClears,map0:true};openEnhanceWindow(partyMember(12).tokenId);});await p.locator('#enhance-window .enhance-go button').click();assert.equal(await p.evaluate(()=>__EMBERWILD_TOKEN_TEST.item(partyMember(12)).plus),1);await p.evaluate(()=>closeModal());
  const before=await p.evaluate(()=>{save();return {stats:stats(partyMember(12)),id:partyMember(12).tokenId,plus:__EMBERWILD_TOKEN_TEST.item(partyMember(12)).plus,bag:state.bag.map(g=>g.id).sort(),hero:playerHero().equipped.slice()};});await p.reload();await p.evaluate(()=>{continueFromTitle();closeModal();clearInterval(timer);});await p.waitForTimeout(40);await p.evaluate(()=>closeModal());const after=await p.evaluate(()=>({stats:stats(partyMember(12)),id:partyMember(12).tokenId,plus:__EMBERWILD_TOKEN_TEST.item(partyMember(12)).plus,bag:state.bag.map(g=>g.id).sort(),hero:playerHero().equipped.slice()}));assert.deepEqual(after,before);
  for(const tab of ['roster','partnerRoster','character','skills','battle']){await p.evaluate(t=>setTab(t),tab);assert.equal(await p.locator('.companion-token-panel').count(),0);assert.equal(await p.locator('[data-token-owner]').count(),0);}
  await p.setViewportSize({width:390,height:844});await p.evaluate(()=>setTab('worn'));await p.locator('[data-token-owner="12"]').getByRole('button',{name:'更換信物',exact:true}).click();await p.locator('#modal').getByRole('button',{name:'關閉',exact:true}).click();assert.equal(await p.locator('.worn-character-item').count(),0);assert.equal(await p.locator('.worn-slot').count(),5);assert.deepEqual(g.errors,[]);
 }finally{await g.browser.close();}
});

