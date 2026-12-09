const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {loadRuntime}=require('./headless-runtime.cjs'),root=path.resolve(__dirname,'..'),editorRoot=require('./runtime.cjs').balanceRoot(root);
const json=(r,s)=>JSON.parse(r.run('JSON.stringify('+s+')'));
function game(){const r=loadRuntime(root);r.ctx.setTimeout=fn=>setImmediate(fn);r.run('selectSaveSlot(1);start(0);closeModal();Math.random=()=>.99;');assert.deepEqual(r.errors,[]);assert.deepEqual(r.warnings,[]);return r;}
const ids=['heal_small','heal_small_vip','heal_greater','heal_greater_vip','heal_supreme','heal_supreme_vip'];
const heals=[20,30,200,250,500,600],prices=[20,20,200,200,500,500],vips=[0,1,0,2,0,3],open=[true,true,true,false,true,false];
test('v0.280: fixed healing without cooldown, thresholds, shared inventory and original settings',()=>{
 const r=game();r.run('globalThis.originalBattleStats=battleStats;globalThis.mockMax=10000;battleStats=h=>({...originalBattleStats(h),hp:mockMax});state.autoPotion=true;state.autoPotionThresholdPct=99;');
 assert.deepEqual(json(r,'healPotionItems().map(x=>[x.id,x.healAmount,x.cost,x.requiredVip,x.shopAvailable,x.timing.cooldownSeconds])'),ids.map((id,i)=>[id,heals[i],prices[i],vips[i],open[i],0]));
 for(const [i,id]of ids.entries())for(const max of [100,10000]){
  r.ctx.id=id;r.ctx.max=max;r.run('mockMax=max;state.hp=1;state.shield=0;state.autoPotionId=id;setHealPotionCount(id,3);useAutoHealingPotion(state)');
  assert.equal(r.run('state.hp'),Math.min(max,1+heals[i]));assert.equal(r.run('state.shield'),0);assert.equal(r.run('healPotionCount(id)'),2);
  // No cooldown: the next call drinks again at once.
  r.run('state.hp=1;useAutoHealingPotion(state)');assert.equal(r.run('healPotionCount(id)'),1);
 }
 r.run("mockMax=100;state.hp=36;state.autoPotionId='heal_small';state.autoPotionThresholdPct=35;setHealPotionCount('heal_small',5)");assert.equal(r.run('useAutoHealingPotion(state)'),false);
 assert.equal(r.run('useAutoHealingPotion(state,{ignoreThreshold:true})'),true);assert.equal(r.run('state.hp'),56);
 r.run('state.hp=35');assert.equal(r.run('useAutoHealingPotion(state)'),true);assert.equal(r.run('state.hp'),55);
 r.run('state.hp=1;state.autoPotion=false');assert.equal(r.run('useAutoHealingPotion(state)'),false);
 r.run("recruitCompanion(10);closeModal();globalThis.ally=partyMember(10);ally.autoPotion=true;ally.autoPotionId='heal_small';ally.autoPotionThresholdPct=50;ally.hp=1;");const stock=r.run("healPotionCount('heal_small')");assert.equal(r.run('useAutoHealingPotion(ally)'),true);assert.equal(r.run("healPotionCount('heal_small')"),stock-1);
 assert.match(r.run("supplyDetail(SHOP.find(x=>x.id==='heal_small'))"),/恢復 20 HP/);r.run('openHealingSettings()');const html=r.elements.get('modal').innerHTML;assert.doesNotMatch(html,/恢復最大生命|冷卻剩餘/);assert.match(html,/戰鬥中 HP/);assert.match(html,/戰鬥外喝到/);
});
test('every fixed, random, legacy and direct purchase entrance enforces VIP/status and current price',()=>{
 const r=game();r.ctx.ids=ids;r.run(`globalThis.d=exportableBalance();for(const id of ids)d.shopSettings.randomOffers.entries.push({id:'test_'+id,type:'item',key:id,enabled:true,quantityMin:1,quantityMax:1,weight:1,selection:'extra',chance:1,unitPrice:1,quantityScalesWithTier:false,priceScalesWithTier:false});applyBalanceConfig(d,{persist:false});`);
 for(const vip of [0,1,2,9])for(const [i,id]of ids.entries()){
  r.ctx.vip=vip;r.ctx.id=id;r.run('party.story.vip=vip;state.gold=100000;setHealPotionCount(id,0);party.market=generateMarket()');const allowed=open[i]&&vip>=vips[i];
  for(const action of [`buyHealingPotion(id)`,`buySupply(id)`,`buyFixedShopOffer(id)`,`buyMarketOffer(party.market.offers.find(x=>x.key===id).id)`,`purchaseShopOffer({kind:'item',key:id,qty:2,price:1},'test')`]){
   r.run('state.gold=100000;setHealPotionCount(id,0);party.market.offers.forEach(o=>o.sold=false)');
   // Since v0.067 potions charge the shop rule's price: market offers carry it, and the shared
   // purchaseShopOffer charges the offer price it is given. Fixed-shop entrances use the item price rule.
   const listed=action.startsWith('buyMarketOffer')?r.run('party.market.offers.find(x=>x.key===id).price'):action.startsWith('purchaseShopOffer')?1:null;r.run(action);
   const qty=action.startsWith('purchaseShopOffer')?2:1,cost=listed??prices[i]*qty,paid=vip?Math.max(1,Math.floor(cost*.95)):cost;
   assert.equal(r.run('healPotionCount(id)'),allowed?qty:0,`${vip} ${id} ${action}`);assert.equal(r.run("state.gold"),100000-(allowed?paid:0),`gold ${vip} ${id} ${action}`);
  }
 }
 r.run("party.story.vip=0;state.gold=100000;setHealPotionCount('heal_small',0);buyPotion()");assert.equal(r.run("healPotionCount('heal_small')"),1);
 r.run("setShopCategory('fixed');party.story.vip=0");assert.match(r.run('shopView()'),/銅級 VIP 解鎖/);assert.match(r.run('shopView()'),/尚未開放購買/);
 r.run('party.story.vip=1');assert.doesNotMatch(r.run('shopView()'),/銅級 VIP 解鎖/);
 assert.deepEqual(json(r,'healPotionItems().map(x=>x.sellPrice)'),[2,2,7,7,12,12]);
});
test('v0.206: monsters drop no healing potions at any level or kind; shop and alchemy remain the sources',()=>{
 const r=game();
 for(const lv of [1,19,20,39,40,59,60,61])for(const kind of ['normal','elite','boss','final']){
  r.ctx.lv=lv;r.ctx.kind=kind;r.run("globalThis.e={lv,kind,monsterId:kind==='final'?'map6_boss':kind==='boss'?'map0_boss':'map0_mob0',region:0,difficulty:0};");
  assert.deepEqual(json(r,'configuredDropRules(e).filter(r=>r.type==="item"||r.type==="potion").map(r=>r.id)'),[],`${lv} ${kind}`);
  r.run('for(const x of healPotionItems())setHealPotionCount(x.id,0);rollConfiguredDrops(e,()=>0)');assert.deepEqual(json(r,'healPotionItems().filter(x=>healPotionCount(x.id)).map(x=>x.id)'),[]);
 }
 assert(r.run("exportableBalance().shopSettings.fixedOffers.entries.filter(x=>x.enabled&&healPotionItems().some(h=>h.id===x.key)).length")>=6,'every healing potion stays in the shop');
});
test('old design migrates once; heal_small_vip becomes heal_small_vip in balance files and saves; fresh grant is simple',()=>{
 const r=game();assert.equal(r.run("healPotionCount('heal_small')"),5);assert.equal(r.run('state.autoPotionId'),'heal_small');
 const legacy=structuredClone(require('../data/balance.json'));const old=[['heal_small',20,15],['heal_small_vip',50,200],['heal_greater',200,500],['heal_supreme',500,2000]];legacy.items=legacy.items.filter(x=>x.type!=='healPotion');for(const [i,[id,,cost]] of old.entries())legacy.items.push({id,type:'healPotion',cost,sellPrice:2,duration:0,cooldown:i+2,name:id,healFraction:[.25,.45,.7,1][i],statEffects:{}});const oldIcon=k=>({heal_small_vip:'heal_small_vip'})[k]??k;legacy.inventoryIcons=legacy.inventoryIcons.filter(x=>!['heal_greater_vip','heal_supreme_vip'].includes(x.key)).map(x=>x.kind==='item'?{...x,key:oldIcon(x.key)}:x);legacy.shopSettings.fixedOffers.entries=legacy.shopSettings.fixedOffers.entries.filter(x=>!['heal_greater_vip','heal_supreme_vip'].includes(x.key)).map(x=>({...x,id:oldIcon(x.id),key:oldIcon(x.key)}));legacy.balanceSettings.drops.entries.push({id:'potion_all',type:'potion',name:'治療藥水',enabled:true,key:'',kinds:['normal','elite','boss','final'],sources:legacy.balanceSettings.monsters.catalog.map(m=>m.id),chanceByDifficulty:[.08,.08,.08],quantityMin:1,quantityMax:1});r.ctx.legacy=legacy;r.run('applyBalanceConfig(legacy,{persist:false})');
 assert.deepEqual(json(r,'healPotionItems().map(x=>x.id).sort()'),[...ids].sort());assert.deepEqual(json(r,"healPotionItems().find(x=>x.id==='heal_small_vip').healAmount"),30);assert.equal(r.run('healPotionItems().every(x=>x.timing.cooldownSeconds===0)'),true);
 assert.equal(r.run("GAMEPLAY_SETTINGS.drops.entries.some(x=>x.type==='potion'||x.id==='potion_all')"),false);
 r.run("applyBalanceConfig(require_balance,{persist:false})".replace('require_balance','legacy'));
 r.run("state.healingPotions={heal_small:7,heal_small_vip:8,heal_greater:9,heal_supreme:10};state.autoPotion=false;state.autoPotionId='heal_small_vip';state.autoPotionPriority=['heal_small_vip','heal_greater'];state.autoPotionThresholdPct=27;party.story.vip=2;party.story.unlocks.shop_vip_bronze=true;save()");const storage=Object.fromEntries(r.values),reload=loadRuntime(root,'index.html',storage);assert.equal(reload.run('globalThis.__EMBERWILD_BOOT_SAVE_ERROR'),null);assert.deepEqual(json(reload,'healingInventory()'),{heal_small:7,heal_small_vip:8,heal_greater:9,heal_supreme:10});assert.deepEqual(json(reload,'[state.autoPotion,state.autoPotionId,state.autoPotionPriority,state.autoPotionThresholdPct,state.recoveryPotionThresholdPct,party.story.vip]'),[false,'heal_small_vip',['heal_small_vip','heal_greater'],27,50,2]);
});
/* v0.228: monsters have dropped no potions since v0.206, so drop bounds are checked on an independent ore rule. */
test('game/editor JSON cycle retains fixed healing, sale locks, VIP and drop bounds, quantities and chances',async()=>{
 const g=game(),e=loadRuntime(editorRoot,'balance-editor.html');e.ctx.importText=JSON.stringify(json(g,'exportableBalance()'));
 await e.elements.get('fileInput').onchange({target:{files:[{name:'potion-test.json',text:async()=>e.ctx.importText}],value:'test'}});
 assert.deepEqual(json(e,'validateData()'),[]);
 e.run("globalThis.E=__EMBERWILD_INVENTORY_ICON_EDITOR;E.open('inventoryIcons','all','item:heal_small_vip');E.selectTab('effects');E.stage('item:heal_small_vip','object.healAmount',57);E.stage('item:heal_small_vip','object.cost',215);E.stage('item:heal_small_vip','sellPrice',6);E.stage('item:heal_small_vip','object.requiredVip',2);E.stage('item:heal_small_vip','object.shopAvailable',true);if(!E.save('item:heal_small_vip'))throw Error('manager save failed');Object.assign(data.balanceSettings.drops.entries.find(x=>x.id==='cultivation_dust_normal_map0'),{minLevel:21,maxLevel:38,quantityMin:2,quantityMax:2,chanceByDifficulty:[.006,.006,.006]});selected.potion=1;currentSection='potions';render();");
 g.ctx.doc=json(e,'__EMBERWILD_LEVEL_EDITOR.cleanExport()');g.run('applyBalanceConfig(doc);save()');const re=loadRuntime(root,'index.html',Object.fromEntries(g.values)),d=json(re,'exportableBalance()');assert.equal(d.items.find(x=>x.id==='heal_small_vip').healAmount,57);assert.equal(d.items.find(x=>x.id==='heal_small_vip').requiredVip,2);const drop=d.balanceSettings.drops.entries.find(x=>x.id==='cultivation_dust_normal_map0');assert.deepEqual([drop.minLevel,drop.maxLevel,drop.quantityMin,drop.chanceByDifficulty[0],drop.independent],[21,38,2,.006,true]);
 for(const mutate of ["d.items.find(x=>x.id==='heal_small').healAmount=0","d.items.find(x=>x.id==='heal_small').requiredVip=-1","d.balanceSettings.drops.entries.find(x=>x.independent).maxLevel=-1"]){assert.equal(g.run(`(()=>{const d=exportableBalance();${mutate};try{applyBalanceConfig(d);return false;}catch{return true;}})()`),true);}
 assert.deepEqual(e.errors,[]);assert.deepEqual(g.errors,[]);
});
