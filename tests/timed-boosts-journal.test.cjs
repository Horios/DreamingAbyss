const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {openRuntime}=require('./runtime.cjs');
const root=path.resolve(__dirname,'..');
const startTime=new Date('2026-10-01T01:00:00Z');

test('Timed consumables, independent reward sources, real clocks and classified journal',async t=>{
  const game=await openRuntime(root,'index.html',{}, {clockTime:startTime});
  let defaults,initialSave;
  async function reset(){await game.page.clock.runFor(0);await game.page.evaluate(({cfg,save})=>{applyBalanceConfig(cfg,{persist:false});loadParty(save);closeModal();setTab('battle');state.gold=100000;logs=[];battleLogGeneration++;render();}, {cfg:defaults,save:initialSave});}
  try{
    await game.page.evaluate(()=>{selectSaveSlot(1);start(1);closeModal();});
    await game.page.clock.runFor(100);
    await game.page.evaluate(()=>{closeModal();setCharacterLevel(20);state.hp=stats().hp;recruitCompanion(11);recruitCompanion(13);closeModal();setPartyCharacterLevel(20);for(const h of party.members)h.hp=stats(h).hp;;});
    defaults=await game.page.evaluate(()=>exportableBalance());initialSave=await game.page.evaluate(()=>packParty());
    
    await t.test('Battle speed controls and speed tickets no longer exist',async()=>{
      await reset();const result=await game.page.evaluate(()=>({rate:battleRate,controls:document.querySelectorAll('.battle-speed-buttons').length,fns:['setBattleSpeed','toggleBattleRate','battleSpeedButtons'].map(n=>typeof globalThis[n]),items:SHOP.filter(i=>/^speed/.test(i.id)).length}));
      assert.deepEqual(result,{rate:1,controls:0,fns:['undefined','undefined','undefined'],items:0});
    });
    // v0.258: the level cap is Lv.10 and the setup raises the party to it, so the XP checks start again from Lv.1.
    await t.test('Arbitrary positive percentages and minutes drive real character XP, drop probabilities and durations',async()=>{
      await reset();const outcomes=await game.page.evaluate(()=>{
        const cfg=exportableBalance(),pairs=[[10,5],[35,10],[50,30],[75,60],[100,120],[150,7]];
        for(const [p,m] of pairs)for(const kind of ['exp','drop'])cfg.items.push({id:kind+'_'+p+'_custom',type:'timedBoost',boostType:kind,bonusPercent:p,durationMinutes:m,duration:0,cost:23,sellPrice:5,name:EmberwildTimedBoosts.itemName(kind,p,m),description:'任意數值測試',shopEnabled:false});applyBalanceConfig(cfg,{persist:false});
        return pairs.map(([p,m])=>{party.timedBoosts=[];state.consumables['exp_'+p+'_custom']=1;state.consumables['drop_'+p+'_custom']=1;useSupply('exp_'+p+'_custom');useSupply('drop_'+p+'_custom');const xp=(setCharacterLevel(1,playerHero()),__EMBERWILD_CHARACTER_LEVEL.gainCharacterXp(playerHero(),100));return {p,m,xp,chance:effectiveDropChance({chanceByDifficulty:[.05,.05,.05]},{difficulty:0}),left:party.timedBoosts.map(b=>b.remainingMs)};});
      });for(const o of outcomes){assert.equal(o.xp,100+o.p);assert(Math.abs(o.chance-.05*(1+o.p/100))<1e-12);assert.deepEqual(o.left,[o.m*60000,o.m*60000]);}
    });
    await t.test('Different EXP names add percentages once and same-name use extends time without duplicating strength',async()=>{
      await reset();const result=await game.page.evaluate(()=>{const cfg=exportableBalance(),other={...cfg.items.find(x=>x.id==='exp_100_30m'),id:'exp_35_custom',name:'經驗值＋35％ 10分鐘',bonusPercent:35,durationMinutes:10};cfg.items.push(other);applyBalanceConfig(cfg,{persist:false});state.consumables.exp_100_30m=2;state.consumables.exp_35_custom=1;useSupply('exp_100_30m');useSupply('exp_35_custom');party.timedBoosts.find(b=>b.itemId==='exp_100_30m').remainingMs=600000;useSupply('exp_100_30m');const gain=(setCharacterLevel(1,playerHero()),__EMBERWILD_CHARACTER_LEVEL.gainCharacterXp(playerHero(),100));return {bonus:EmberwildTimedBoosts.bonus(party,'exp'),gain,count:party.timedBoosts.length,left:party.timedBoosts.find(b=>b.itemId==='exp_100_30m').remainingMs};});assert.deepEqual(result,{bonus:135,gain:235,count:2,left:2400000});
    });
    await t.test('50% + 60% + 70% drop sources turn 5% into 14%, including a real drop roll',async()=>{
      await reset();const result=await game.page.evaluate(()=>{const cfg=exportableBalance();for(const p of [60,70])cfg.items.push({...cfg.items.find(x=>x.id==='drop_50_30m'),id:'drop_'+p+'_test',bonusPercent:p,name:EmberwildTimedBoosts.itemName('drop',p,30)});const source=cfg.balanceSettings.monsters.catalog.find(x=>x.kind==='normal'&&x.mapIndex===0);cfg.balanceSettings.drops.entries=[{id:'probe',name:'機率測試',enabled:true,type:'material',key:'機率測試',chanceByDifficulty:[.05,.05,.05],quantityMin:1,quantityMax:1,kinds:['normal'],sources:[source.id]}];applyBalanceConfig(cfg,{persist:false});for(const id of ['drop_50_30m','drop_60_test','drop_70_test']){state.consumables[id]=1;useSupply(id);}const e=makeEnemy(0,state,()=>.9);e.monsterId=source.id;e.kind='normal';e.lv=1;const chance=effectiveDropChance(GAMEPLAY_SETTINGS.drops.entries[0],e),yes=rollConfiguredDrops(e,()=>.139).length,no=rollConfiguredDrops(e,()=>.14).length;return {bonus:partyDropRateBonus(),chance,yes,no,quantity:state.materials['機率測試']};});assert(Math.abs(result.bonus-1.8)<1e-12);assert(Math.abs(result.chance-.14)<1e-12);assert.equal(result.yes,1);assert.equal(result.no,0);assert.equal(result.quantity,1);
    });
    await t.test('Drop tickets combine additively with real equipment affixes and cap probability at 100%',async()=>{
      await reset();const result=await game.page.evaluate(()=>{/* v0.228: a new game wears no gear; put one piece on. */let g=equipment(state)[0];if(!g){g=gear(0,0,state.job);addGear(g);equipGear(g.id);g=equipment(state)[0];}g.affix=[{type:17,rank:1,value:60}];state.consumables.drop_50_30m=1;useSupply('drop_50_30m');return {total:partyDropRateBonus(),chance:effectiveDropChance({chanceByDifficulty:[.05,.05,.05]},{difficulty:0}),cap:effectiveDropChance({chanceByDifficulty:[.9,.9,.9]},{difficulty:0})};});assert(Math.abs(result.total-1.1)<1e-12);assert(Math.abs(result.chance-.105)<1e-12);assert.equal(result.cap,1);
    });
    await t.test('Different item IDs with the same drop name extend one source and consume one item each',async()=>{
      await reset();const result=await game.page.evaluate(()=>{const cfg=exportableBalance(),source=cfg.items.find(x=>x.id==='drop_50_30m');cfg.items.push({...source,id:'same_name'});applyBalanceConfig(cfg,{persist:false});state.consumables.drop_50_30m=1;state.consumables.same_name=1;useSupply('drop_50_30m');party.timedBoosts[0].remainingMs=600000;useSupply('same_name');return {count:party.timedBoosts.length,bonus:EmberwildTimedBoosts.bonus(party,'drop'),left:party.timedBoosts[0].remainingMs,items:state.consumables.same_name||0/* v0.204 stacks drop used-up items */};});assert.deepEqual(result,{count:1,bonus:50,left:2400000,items:0});
    });
    await t.test('Both kinds coexist and their countdown/status totals match effective effects',async()=>{
      await reset();const result=await game.page.evaluate(()=>{for(const i of SHOP.filter(i=>EmberwildTimedBoosts.isItem(i))){state.consumables[i.id]=1;useSupply(i.id);}return {rate:battleRate,buffs:party.timedBoosts.length,exp:EmberwildTimedBoosts.bonus(party,'exp'),drop:partyDropRateBonus(),status:$('journalRealtimeStatus').textContent};});assert.equal(result.rate,1);assert.equal(result.buffs,2);assert.equal(result.exp,100);assert.equal(result.drop,.5);assert(result.status.includes('30:00'));assert(result.status.includes('＋100%'));assert(result.status.includes('＋50%'));
      // The status line refreshes once per second on its own phase; refresh now and read the exact countdown.
      await game.page.clock.runFor(2000);await game.page.evaluate(()=>__EMBERWILD_TIMED_BOOST_TEST.refreshJournalRealtime(true));assert((await game.page.locator('#journalRealtimeStatus').innerText()).includes('29:58'));
    });
    await t.test('The real timer accrues ten seconds while actions progress',async()=>{
      const outcomes=[];
      for(const rate of [1]){await reset();await game.page.evaluate(rate=>{toggleBattle();foes=[{...makeEnemy(0,state,()=>.9),id:'durable',hp:1e8,maxhp:1e8,atk:1,def:0}];enemy=foes[0];for(const h of heroes())h.shield=1e6;},rate);await game.page.clock.runFor(10000);outcomes.push(await game.page.evaluate(()=>({ms:party.combatSession.idleTimeMs,events:logs.filter(x=>['playerDamage','enemyDamage'].includes(x.type)).length})));}
      for(const o of outcomes)assert.equal(o.ms,10000);assert(outcomes[0].events>0);
    });
    await t.test('Pausing combat freezes its iterator, damage, rewards and clock; resuming continues',async()=>{
      await reset();await game.page.evaluate(()=>toggleBattle());await game.page.clock.runFor(200);
      await game.page.evaluate(()=>toggleBattle());const before=await game.page.evaluate(()=>({hp:heroes().map(h=>h.hp),xp:heroes().map(h=>characterXp(h)),gold:state.gold,ms:party.combatSession.idleTimeMs,log:logs}));await game.page.clock.runFor(10000);const after=await game.page.evaluate(()=>({hp:heroes().map(h=>h.hp),xp:heroes().map(h=>characterXp(h)),gold:state.gold,ms:party.combatSession.idleTimeMs,log:logs}));assert.deepEqual(after,before);
      await game.page.evaluate(()=>toggleBattle());await game.page.clock.runFor(1000);assert.equal(await game.page.evaluate(()=>party.combatSession.idleTimeMs),before.ms+1000);
    });
    await t.test('Opening a modal stops actual exploration time and closing it resumes the same encounter',async()=>{
      await reset();await game.page.evaluate(()=>toggleBattle());await game.page.clock.runFor(200);await game.page.evaluate(()=>{$('modal').innerHTML='<button onclick="closeModal()">關閉</button>';$('modal').showModal();});const before=await game.page.evaluate(()=>({ms:party.combatSession.idleTimeMs}));await game.page.clock.runFor(3000);assert.deepEqual(await game.page.evaluate(()=>({ms:party.combatSession.idleTimeMs})),before);await game.page.evaluate(()=>closeModal());await game.page.clock.runFor(1000);assert.equal(await game.page.evaluate(()=>party.combatSession.idleTimeMs),before.ms+1000);
    });
    await t.test('Report pause keeps real combat, EXP, loot and clock running, with no display backlog on resume',async()=>{
      // v0.161: no level rules; map 0 (the only open map in a fresh save) pays gold.
      await reset();await game.page.evaluate(()=>{selectExplorationMap(0);startSelectedExploration();toggleBattleReport();});const before=await game.page.evaluate(()=>({html:$('liveLog').innerHTML,logs:logs.length,ms:party.combatSession.idleTimeMs,xp:characterXp(state),gold:state.gold,kills:state.totalKills}));await game.page.clock.runFor(1000);
      await game.page.evaluate(()=>{foes[0].hp=0;rewardGroupKill(foes[0]);note('paused synthetic exp','exp');});const paused=await game.page.evaluate(()=>({html:$('liveLog').innerHTML,logs:logs.length,ms:party.combatSession.idleTimeMs,xp:characterXp(state),gold:state.gold,kills:state.totalKills,running}));assert.equal(paused.html,before.html);assert.equal(paused.logs,before.logs);assert.equal(paused.ms,before.ms+1000);assert(paused.xp>=before.xp);assert(paused.gold>before.gold);assert(paused.kills>before.kills);assert.equal(paused.running,true);
      await game.page.evaluate(()=>{toggleBattleReport();note('fresh after resume','item');});const resumed=await game.page.evaluate(()=>({text:$('liveLog').textContent,count:logs.length}));assert.equal(resumed.count,before.logs+1);assert(resumed.text.includes('fresh after resume'));assert(!resumed.text.includes('paused synthetic'));
    });
    await t.test('Five actual filter controls select explicit types even when messages contain misleading keywords',async()=>{
      await reset();await game.page.evaluate(()=>{logs=[];battleLogGeneration++;for(const [type,text] of [['system','EXP 獲得 造成'],['playerDamage','甲'],['enemyDamage','乙'],['exp','丙'],['item','丁']])note(text,type);render();});
      for(const type of ['all','playerDamage','enemyDamage','exp','item']){await game.page.locator('[aria-label="戰報篩選"]').selectOption(type);const events=await game.page.locator('#liveLog [data-event-type]').evaluateAll(rows=>rows.map(x=>x.dataset.eventType));assert.deepEqual(events,type==='all'?['system','playerDamage','enemyDamage','exp','item']:[type]);}
    });
    await t.test('Real player/enemy basic and shared skill damage, EXP and item grants carry the correct types',async()=>{
      await reset();const result=await game.page.evaluate(()=>{toggleBattle();const e={...makeEnemy(0,state,()=>.9),id:'type_target',hp:1e6,maxhp:1e6,def:0,atk:10};foes=[e];enemy=e;for(const h of heroes())h.shield=1000;logs=[];performHeroBasic(state);const player=logs.some(x=>x.type==='playerDamage');/* skill system v1: cast the skill actually equipped in the first active slot */const equipped=__EMBERWILD_SKILLS.byId(state.skillLoadout.active.find(Boolean)).adapter.index;state.mp=1e6;logs=[];castPartySkill(state,equipped,battleStats(state));const skill=logs.some(x=>x.type==='playerDamage');logs=[];performEnemyBasic(e);const foe=logs.some(x=>x.type==='enemyDamage');logs=[];castEnemySharedSkill(e,sharedCoreSkillPool().find(x=>x.job===1&&x.index===0));const foeSkill=logs.some(x=>x.type==='enemyDamage');logs=[];grantConfiguredDrop({type:'material',key:'分類測試',quantityMin:1,quantityMax:1},e);return {player,skill,foe,foeSkill,types:logs.map(x=>x.type)};});assert.deepEqual(result,{player:true,skill:true,foe:true,foeSkill:true,types:['item']});
    });
    await t.test('Support follow-up damage keeps source-side classification',async()=>{
      await reset();const result=await game.page.evaluate(()=>{toggleBattle();const e={...makeEnemy(0,state,()=>.9),id:'dot_target',hp:1e6,maxhp:1e6,def:0,atk:1};foes=[e];enemy=e;/* Turn-based dotAttack effects no longer tick on enemy actions; seconds combat deals periodic damage through statuses (checked below). */effects.push({source:state.job,sourceKey:memberKey(state),skill:0,target:e.id,kind:'followup',value:.3,until:partyClock+3,name:'追打'});logs=[];triggerFollowupDebuffs(e);const followup=logs.some(x=>x.type==='playerDamage');effects=[];return {followup};});assert.deepEqual(result,{followup:true});
    });
    await t.test('Every filter leaves real rewards, quest kill progress and item drops identical',async()=>{
      const outcomes=[];for(const filter of ['all','playerDamage','enemyDamage','exp','item']){await reset();outcomes.push(await game.page.evaluate(filter=>{setBattleLogFilter(filter);const e=makeEnemy(0,state,()=>.9);e.lv=20;e.kind='normal';e.hp=0;foes=[e];enemy=e;const rng=Math.random;Math.random=()=>.9999;try{rewardGroupKill(e);grantConfiguredDrop({type:'material',key:'篩選獎勵',quantityMin:2,quantityMax:2},e);}finally{Math.random=rng;}return {xp:heroes().map(h=>characterXp(h)),kills:heroes().map(h=>h.totalKills),gold:state.gold,material:state.materials['篩選獎勵']};},filter));}for(const o of outcomes)assert.deepEqual(o,outcomes[0]);
    });
    
    await t.test('Each default ticket appears through the existing configurable random shop and can be bought',async()=>{
      for(const id of ['exp_100_30m','drop_50_30m']){await reset();const result=await game.page.evaluate(id=>{const cfg=exportableBalance(),rule=cfg.shopSettings.randomOffers.entries.find(x=>x.key===id);rule.weight=17;cfg.shopSettings.randomOffers.offerCount=1;cfg.shopSettings.randomOffers.entries=[rule];applyBalanceConfig(cfg,{persist:false});setTab('shop');const offer=party.market.offers[0],before=state.consumables[id]||0;buyMarketOffer(offer.id);return {key:offer.key,gain:(state.consumables[id]||0)-before,cost:offer.price,expected:SHOP.find(x=>x.id===id).cost,text:document.querySelector('.random-shop-row [data-item-extra]')?.dataset.itemExtra||''};},id);assert.equal(result.key,id);assert.equal(result.gain,1);assert.equal(result.cost,result.expected);/* shop rows are item slots; description and effect show in the slot tooltip */assert(result.text.length>10&&/分鐘|％|%/.test(result.text),result.text);}
    });
    await t.test('Invalid boost values reject atomically without changing existing effective configuration',async()=>{
      await reset();const outcomes=await game.page.evaluate(()=>{const prior=JSON.stringify(exportableBalance().items),changes=[x=>x.bonusPercent=0,x=>x.bonusPercent=-1,x=>x.bonusPercent=1.5,x=>x.durationMinutes=0,x=>x.durationMinutes=1.5,x=>x.durationMinutes=Infinity,x=>x.boostType='bad',x=>x.duration=30,x=>x.cost=-1];return changes.map(change=>{const cfg=exportableBalance();change(cfg.items.find(x=>x.id==='exp_100_30m'));let rejected=false;try{applyBalanceConfig(cfg,{persist:false});}catch{rejected=true;}return {rejected,unchanged:JSON.stringify(exportableBalance().items)===prior};});});for(const o of outcomes)assert.deepEqual(o,{rejected:true,unchanged:true});
    });
    await t.test('Save validation restores live buffs, exact deadlines, idle time and filter without offline accrual',async()=>{
      await reset();await game.page.evaluate(()=>{for(const i of SHOP.filter(i=>EmberwildTimedBoosts.isItem(i))){state.consumables[i.id]=2;useSupply(i.id);}toggleBattle();});await game.page.clock.runFor(1000);const saved=await game.page.evaluate(()=>{toggleBattle();setBattleLogFilter('item');save();return JSON.parse(localStorage.getItem(KEY));});assert.equal(saved.combatSession.idleTimeMs,1000);assert.equal('speed' in saved.combatSession,false);
      // Timers store remaining wall time; the deadline is the save's last settlement plus that remainder.
      const deadline=saved.offlineExploration.lastAt+saved.timedBoosts[0].remainingMs;
      await game.page.clock.setSystemTime(deadline-1200000);await game.page.evaluate(doc=>loadParty(doc),saved);const loaded=await game.page.evaluate(()=>({buffs:party.timedBoosts,session:party.combatSession,rate:battleRate,running,filter:battleLogFilter}));assert.deepEqual(loaded.buffs,saved.timedBoosts);assert.equal(loaded.session.idleTimeMs,1000);assert.equal(loaded.rate,1);assert.equal(loaded.running,false);assert.equal(loaded.filter,'item');
      await game.page.evaluate(()=>save());await game.page.reload();await game.page.evaluate(()=>{continueFromTitle();closeModal();});assert.equal(await game.page.evaluate(()=>party.combatSession.idleTimeMs),1000);assert.equal(await game.page.evaluate(()=>battleRate),1);assert.equal(await game.page.evaluate(()=>party.timedBoosts.length),2);
      await game.page.clock.setSystemTime(deadline+1);await game.page.evaluate(doc=>loadParty(doc),saved);await game.page.clock.runFor(100);/* elapsed wall time settles on the next tick */assert.equal(await game.page.evaluate(()=>battleRate),1);/* expired timers stay as disabled 0 ms rows and grant nothing */assert.deepEqual(await game.page.evaluate(()=>[EmberwildTimedBoosts.available(party).length,EmberwildTimedBoosts.bonus(party,'exp'),EmberwildTimedBoosts.bonus(party,'drop'),party.timedBoosts.every(b=>b.remainingMs===0&&!b.enabled)]),[0,0,0,true]);assert.equal(await game.page.evaluate(()=>party.combatSession.idleTimeMs),1000);
    });
    await t.test('Malformed saved timers and duplicate names are rejected; legacy saves receive safe defaults',async()=>{
      await reset();const result=await game.page.evaluate(()=>{const good=packParty(),changes=[p=>p.combatSession.idleTimeMs=-1,p=>p.combatSession.filter='bogus',p=>p.timedBoosts=[{itemId:'x',name:'bad',boostType:'drop',bonusPercent:50,durationMinutes:5,expiresAt:Infinity}]];const rejected=changes.map(change=>{const p=structuredClone(good);change(p);try{validateParty(p);return false;}catch{return true;}});const legacy=structuredClone(good);delete legacy.timedBoosts;delete legacy.combatSession;loadParty(legacy);return {rejected,session:party.combatSession,buffs:party.timedBoosts};});assert(result.rejected.every(Boolean));assert.deepEqual(result.session,{idleTimeMs:0,reportPaused:false,filter:'all'});assert.deepEqual(result.buffs,[]);
    });
    assert.deepEqual(game.errors,[]);
  }finally{await game.browser.close();}
});
