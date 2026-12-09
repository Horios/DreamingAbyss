const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {loadRuntime,ADD_TEST_MAP,ADD_TEST_FINAL,ADD_HIDDEN_TEST_COMPANIONS}=require('./headless-runtime.cjs'),A=require('../js/character/achievement-model.js');
const root=path.resolve(__dirname,'..'),json=(r,s)=>JSON.parse(r.run('JSON.stringify('+s+')'));
// v0.179: achievement and shop tickets are off in the game; these mechanics tests switch them back on.
// v0.228: since v0.222 the game ships one map and two companions. Tests add a second map (1), a final map (2) and
// skill-less companions 11／12／14 (formerly 15／16／17 雷昂 and others).
function game(doc){const r=loadRuntime(root);if(doc){r.ctx.doc=doc;r.run('applyBalanceConfig(doc)');}r.run(ADD_TEST_MAP);r.run(ADD_TEST_FINAL);r.run(ADD_HIDDEN_TEST_COMPANIONS);r.run('__EMBERWILD_SET_EXTRA_TICKET_SOURCES(true);selectSaveSlot(1);start(0);closeModal()');return r;}
function bind(r,id,achievementIds){r.ctx.ids=achievementIds;r.run(`{const d=exportableBalance(),p=d.companions.find(p=>p.id===${id});p.availability='visible';p.unlockCondition={type:'achievement',achievementIds:ids};applyBalanceConfig(d);claimAllMailboxAttachments();}`);}
function kill(r,kind,region=0){r.ctx.killKind=kind;r.ctx.killRegion=region;r.run('globalThis.last=makeEnemy(killRegion,playerHero(),()=>.5);last.kind=killKind;last.hp=0;rewardGroupKill(last);claimAllMailboxAttachments()');}
test('Every eligible region has open achievements and exactly 20 stages per kill category at 50..1000',()=>{
 const c=A.catalog([{name:'草原',mapType:'normal',eliteEnabled:true,bossEnabled:true},{name:'終局',mapType:'final',eliteEnabled:false},{name:'安全区',mapType:'normal',eliteEnabled:false,bossEnabled:false}]);
 assert.equal(c.length,63);assert.deepEqual(c.filter(x=>x.mapIndex===0&&x.kind==='elite').map(x=>x.count),Array.from({length:20},(_,i)=>(i+1)*50));assert.equal(c.filter(x=>x.mapIndex===1&&x.kind==='elite').length,0);assert.equal(c.filter(x=>x.mapIndex===1&&x.kind==='boss').length,20);assert.equal(c.filter(x=>x.mapIndex===2).length,1);
 for(const id of ['region-0-elite-0','region-0-boss-1050','region-0-elite-55','bad'])assert.equal(A.parse(id),null);
});

test('Real kills count their own region and category once; staged achievements stop at 1000 and include final bosses',()=>{
 const r=game();r.run('party.achievements.eliteKills[0]=49;party.achievements.bossKills[0]=49;');kill(r,'normal');assert.equal(r.run('party.achievements.eliteKills[0]'),49);kill(r,'elite',1);assert.equal(r.run('party.achievements.eliteKills[0]'),49);
 kill(r,'elite');assert.equal(r.run('party.achievements.completed.includes("region-0-elite-50")'),true);r.run('rewardGroupKill(last)');assert.equal(r.run('party.achievements.eliteKills[0]'),50);assert.equal(r.run('party.achievements.bossKills[0]'),49);
 kill(r,'boss');assert.equal(r.run('party.achievements.completed.includes("region-0-boss-50")'),true);
 r.run('party.achievements.eliteKills[0]=999');kill(r,'elite');assert.equal(r.run('party.achievements.completed.includes("region-0-elite-1000")'),true);assert.equal(r.run('party.achievements.completed.filter(id=>id.startsWith("region-0-elite-")).length'),20);
 r.run('party.achievements.bossKills[2]=49;setCharacterLevel(30,playerHero());syncParty()');kill(r,'final',2);assert.equal(r.run('party.achievements.completed.includes("region-2-boss-50")'),true);assert.deepEqual(r.errors,[]);
});
test('Achievement awards a named ticket once, not immediate unlock; actual inventory use unlocks and later stages do not award again',()=>{
 const r=game();bind(r,11,['region-0-elite-50','region-0-elite-100']);r.run('party.achievements.eliteKills[0]=49');kill(r,'elite');
 assert.equal(r.run('companionUnlocked(11)'),false);assert.equal(r.run('companionTicketCount(11)'),1);assert.equal(r.run('party.achievements.rewardCompanions.includes(11)'),true);assert.match(r.run('accountItemsView()'),/夥伴招募券 - 測試夥伴11/);assert.match(r.elements.get('toast').textContent,/已領取.*道具已放入背包/);
 r.run('acquireCompanion(11)');assert.equal(r.run('partyMember(11)'),undefined);
 r.run('party.achievements.eliteKills[0]=99');kill(r,'elite');assert.equal(r.run('companionTicketCount(11)'),1);
 assert.equal(r.run('useCompanionRecruitmentTicket(11)'),true);assert.equal(r.run('companionUnlocked(11)'),true);assert.equal(r.run('!!partyMember(11)'),true,'v0.178: the ticket brings the companion');assert.equal(r.run('companionTicketCount(11)'),0);assert.equal(r.run('useCompanionRecruitmentTicket(11)'),false);
 r.run('recruitCompanion(11);closeModal();save();loadParty(structuredClone(packParty()));save()');assert.equal(r.run('partyMember(11).name'),'測試夥伴11');assert.equal(r.run('companionTicketCount(11)'),0);
 const reload=loadRuntime(root,'index.html',Object.fromEntries(r.values));assert.equal(reload.run('party.achievements.eliteKills[0]'),100);assert.equal(reload.run('companionTicketCount(11)'),0);assert.equal(reload.run('partyMember(11).name'),'測試夥伴11');assert.deepEqual(reload.errors,[]);
});
test('Region completion and retroactive linking issue tickets; hidden companions wait, owned companions keep their unlocks',()=>{
 const r=game();bind(r,11,['region-2-open']);assert.equal(r.run('companionTicketCount(11)'),0);r.run('for(let i=0;i<2;i++)playerHero().kills[MAPS[i].boss[2]]=1;syncParty();save();claimAllMailboxAttachments()');assert.equal(r.run('companionTicketCount(11)'),1);assert.equal(r.run('companionUnlocked(11)'),false);
 bind(r,12,['region-0-open']);assert.equal(r.run('companionTicketCount(12)'),1);
 r.run("{const d=exportableBalance(),p=d.companions.find(p=>p.id===14);p.unlockCondition={type:'achievement',achievementIds:['region-0-open']};applyBalanceConfig(d)}");assert.equal(r.run('companionTicketCount(14)'),0);
 r.run("{const d=exportableBalance();d.companions.find(p=>p.id===14).availability='visible';applyBalanceConfig(d);claimAllMailboxAttachments()}");assert.equal(r.run('companionTicketCount(14)'),1);
 r.run('acquireCompanion(10);closeModal()');bind(r,10,['region-0-boss-1000']);assert.equal(r.run('companionUnlocked(10)'),true);assert.equal(r.run('companionTicketCount(10)'),0);
});
test('Shop tickets enter inventory, pending tickets stop refresh, failed purchase/use do not consume gold or tickets',()=>{
 const r=game();r.run("{const d=exportableBalance(),p=d.companions.find(p=>p.id===11);p.availability='visible';p.unlockCondition={type:'ticket',chance:1,price:100};applyBalanceConfig(d);}playerHero().gold=100;globalThis.offer=party.market.offers.find(o=>o.ruleId==='companion-recruit-11');globalThis.saved=save;save=()=>false;buyMarketOffer(offer.id);save=saved");assert.equal(r.run('playerHero().gold'),100);assert.equal(r.run('companionTicketCount(11)'),0);assert.equal(r.run('offer.sold'),false);
 r.run('buyMarketOffer(offer.id);buyMarketOffer(offer.id)');assert.equal(r.run('companionTicketCount(11)'),1);assert.equal(r.run('companionUnlocked(11)'),false);assert.equal(r.run('playerHero().gold'),0);assert.equal(r.run('generateMarket().offers.some(o=>o.ruleId==="companion-recruit-11")'),false);
 r.run('save=()=>false');assert.equal(r.run('useCompanionRecruitmentTicket(11)'),false);assert.equal(r.run('companionTicketCount(11)'),1);assert.equal(r.run('companionUnlocked(11)'),false);r.run('save=saved');bind(r,11,['region-0-open']);assert.equal(r.run('companionTicketCount(11)'),1);assert.equal(r.run('party.achievements.rewardCompanions.includes(11)'),true);assert.equal(r.run('useCompanionRecruitmentTicket(11)'),true);
});
test('Claimed mail persists without duplicate prizes on reload; invalid data fails atomically and player saves are isolated',()=>{
 const r=game(),initialMail=r.run('party.mailbox.messages.length');
 bind(r,11,['region-0-open']);r.run('save()');
 const reload=loadRuntime(root,'index.html',Object.fromEntries(r.values));
 assert.equal(reload.run('party.mailbox.messages.length'),initialMail+1,'exactly one new companion reward mail');
 assert.equal(reload.run('companionTicketCount(11)'),1);
 assert.equal(reload.run("party.mailbox.messages.filter(m=>m.rewardKey==='companion-11').length"),1,'reward mail is unique');
 assert.equal(reload.run("party.mailbox.messages.find(m=>m.rewardKey==='companion-11')?.claimed"),true);
 const other=game();assert.equal(other.run('companionTicketCount(11)'),0);
 const before=r.run('JSON.stringify(packParty())');r.run('globalThis.bad=structuredClone(packParty());bad.achievements.bossKills[0]=-1');assert.throws(()=>r.run('loadParty(bad)'),/成就與招募券存檔無效/);assert.equal(r.run('JSON.stringify(packParty())'),before);
 const balance=r.run('JSON.stringify(exportableBalance())');r.run("globalThis.bad=exportableBalance();bad.companions[0].unlockCondition={type:'achievement',achievementIds:['region-0-elite-1050']}");assert.throws(()=>r.run('applyBalanceConfig(bad)'),/成就/);assert.equal(r.run('JSON.stringify(exportableBalance())'),balance);
});
test('Legacy elite counters migrate into achievements without losing counts; existing unlocks are retained and boss counters start at zero',()=>{
 const r=game();r.run('globalThis.old=structuredClone(packParty());delete old.achievements;old.companionUnlocks.eliteKills[0]=150;loadParty(old);save()');assert.equal(r.run('party.achievements.eliteKills[0]'),150);assert.equal(r.run('party.achievements.completed.includes("region-0-elite-150")'),true);assert.deepEqual(json(r,'party.achievements.bossKills'),{});
 const c=r.run("EmberwildCompanionSkills.unlockCondition({id:11,unlockCondition:{type:'elite',mapIndex:0,count:50}})");assert.equal(c.type,'achievement');assert.deepEqual(Array.from(c.achievementIds),['region-0-elite-50']);assert.equal(r.run('companionUnlocked(10)'),true);
});



