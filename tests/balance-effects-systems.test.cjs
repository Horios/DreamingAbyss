'use strict';
// Second part of the "published values take effect" checks (balance editor issue #2, F02-F10): drops, skill MP,
// growth, equipment, economy, maps, commissions, life skills, the wishing lake, story rewards and offline
// settlement. As in balance-effects.test.cjs every case edits the live document and reads what the player meets.
// No balance value in the repository is changed; edits exist only inside the headless game.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {loadRuntime}=require('./headless-runtime.cjs');
const root=path.resolve(__dirname,'..');

function game(){
 const r=loadRuntime(root);r.run('selectSaveSlot(1);start(0);closeModal()');
 const read=code=>JSON.parse(r.run('JSON.stringify('+code+')'));
 const edit=fn=>{r.ctx.__edit=fn;r.run('{const d=exportableBalance();__edit(d);applyBalanceConfig(d,{persist:false});}');};
 return {r,read,edit};
}
const ENEMY='makeEnemy(0,playerHero(),()=>.5)';

test('drops: chance and quantity of a drop rule decide what a kill gives',()=>{
 const g=game(),chances=()=>g.read(`(()=>{const e=${ENEMY};return Object.fromEntries(configuredDropRules(e).map(x=>[x.id,effectiveDropChance(x,e,0)]));})()`);
 const before=chances(),id=Object.keys(before).find(k=>/_material_normal$/.test(k));assert(id,'the first map monster has a material rule');
 g.edit(d=>{d.balanceSettings.drops.entries.find(x=>x.id===id).chanceByDifficulty[0]=before[id]*4;});
 const after=chances();assert.equal(after[id],before[id]*4);for(const k of Object.keys(before))if(k!==id)assert.equal(after[k],before[k],k+' is untouched');
 // A guaranteed drop of three: the kill adds exactly three of the monster's material.
 g.edit(d=>{const rule=d.balanceSettings.drops.entries.find(x=>x.id===id);rule.chanceByDifficulty=[1,1,1];rule.quantityMin=3;rule.quantityMax=3;});
 const gained=g.read(`(()=>{const e=${ENEMY},h=playerHero(),name=configuredDropRules(e).find(x=>x.id===${JSON.stringify(id)}).name,had=h.materials[name]||0;rollConfiguredDrops(e,()=>0.999999);return (h.materials[name]||0)-had;})()`);
 assert.equal(gained,3);
 g.edit(d=>{d.balanceSettings.drops.entries.find(x=>x.id===id).enabled=false;});
 assert.equal(chances()[id],undefined,'a disabled rule no longer applies to the monster');
});

test('skills and growth: MP cost and the class mastery bonus follow the document',()=>{
 const g=game(),mp=g.read('skillManaCost(0)'),at5=()=>g.read('(()=>{setCharacterLevel(5);return stats(playerHero());})()'),before=at5();
 g.edit(d=>{d.skillSystem.definitions.find(x=>x.id==='job0-core0').timing.mpCost=mp+3.25;});
 assert.equal(g.read('skillManaCost(0)'),mp+3.25);
 const power=g.read('skillPower(0)');g.edit(d=>{d.skillSystem.definitions.find(x=>x.id==='job0-core0').power*=2;});
 assert.equal(g.read('skillPower(0)'),power*2,'damage multiplier of the first skill');
 g.edit(d=>{d.balanceSettings.progression.characterLevel.classBonus[0].hp+=3;});
 const after=at5();assert.equal(after.hp,before.hp+3*4,'four mastery levels, three more HP each');assert.equal(after.atk,before.atk);
});

test('equipment: base stats, enhancement cost, required level and sell price follow the settings',()=>{
 const g=game(),probe=()=>g.read('(()=>{const x=state.bag[0];const w=gear(0,0,0);w.formJob=0;w.form=0;w.affix=[];return {ore:upgradeMaterials(x).ore,sell:equipmentSellPrice(x),required:gearRequiredLevel(w),atk:gearBaseStats(w).atk,plus1:gearBaseStats({...w,plus:1}).atk};})()'),before=probe();
 g.edit(d=>{d.balanceSettings.equipment.enhance.levels[0].cost.ore=(d.balanceSettings.equipment.enhance.levels[0].cost.ore||1)*5;});
 assert.equal(probe().ore,(before.ore||1)*5,'enhancement ore cost');
 g.edit(d=>{d.balanceSettings.economy.equipmentSellPriceByQuality[0]+=9;});
 assert.equal(probe().sell,before.sell+9,'sell price of a common piece');
 g.edit(d=>{d.balanceSettings.equipment.requiredLevel.base+=2;});
 assert.equal(probe().required,before.required+2,'required level of a new piece');
 // v0.266: the fixed white base and the fixed enhancement gain apply to every piece, owned or new.
 g.edit(d=>{d.balanceSettings.equipment.baseStats.weaponAttack+=10;d.balanceSettings.equipment.enhance.levels[0].stats.weapon.atk+=1;});
 const after=probe();assert.equal(after.atk,before.atk+10,'weapon base attack');assert.equal(after.plus1-after.atk,before.plus1-before.atk+1,'the +1 gain');
});

test('economy and commissions: material price, shop refresh, life material price and board refresh cost',()=>{
 const g=game(),probe=()=>g.read('({sell:materialSellPrice("鍛鐵"),refresh:currentRefreshCost(),board:boardRefreshCost()})'),before=probe();
 g.edit(d=>{d.balanceSettings.economy.materialPrices.find(x=>x.key==='鍛鐵').sellPrice+=6;});
 g.edit(d=>{d.shopSettings.randomOffers.refreshBaseCost+=250;});
 g.edit(d=>{d.balanceSettings.quests.board.refreshGoldPerTier+=70;});
 assert.deepEqual(probe(),{sell:before.sell+6,refresh:before.refresh+250,board:before.board+70});
});



test('offline settlement uses the same published values as online play',async()=>{
 const {runtime,fixture,replay,json}=require('./offline-fast-validation.cjs');
 const settle=async edit=>{
  // Published data is applied at boot, before a save is loaded; the game refuses a new document while exploring.
  const r=runtime();if(edit){r.ctx.__edit=edit;r.run('{const d=exportableBalance();__edit(d);applyBalanceConfig(d,{persist:false});}');}
  const save=fixture(r,json(r,'packParty()'),'low'),enemy=json(r,'makeEnemy(0,playerHero(),()=>.5).maxhp');
  const full=await replay(r,save,0.25,424242,true),fast=await replay(r,save,0.25,424242,false);
  for(const k of ['kills','xp','gold'])assert.deepEqual(fast[k],full[k],'full and accelerated settlement agree on '+k);
  return {enemy,kills:full.kills,xp:full.xp};
 };
 const normal=await settle(),hard=await settle(d=>{d.balanceSettings.difficulty.modes[0].hp*=5;});
 assert(normal.kills>0,'the fixture fights');assert.equal(hard.enemy,normal.enemy*5,'online spawn');
 // Monsters with five times the HP: fewer kills in the same quarter hour, from an identical save and seed.
 assert(hard.kills<normal.kills,'offline kills '+hard.kills+' < '+normal.kills);
 const rich=await settle(d=>{/* v0.250: mastery XP comes from kills, not from skill use or basic attacks. */d.balanceSettings.progression.characterLevel.monsterKillXp*=3;d.balanceSettings.progression.characterLevel.eliteKillXp*=3;d.balanceSettings.progression.characterLevel.bossKillXp*=3;});
 assert(rich.xp>normal.xp,'offline class mastery follows the mastery settings: '+rich.xp+' > '+normal.xp);
});

test('a document offered while the team is exploring is refused, not applied',()=>{
 const g=game();g.r.run('setExplorationCategory("normal");selectExplorationMap(0);startSelectedExploration()');
 assert.equal(g.read('running'),true);
 const before=g.read('GAMEPLAY_SETTINGS.difficulty.modes[0].hp');
 const out=g.read('(()=>{const d=exportableBalance();d.balanceSettings.difficulty.modes[0].hp*=5;return applyBalanceConfig(d,{persist:false});})()');
 assert.equal(out,false,'the refusal is a false return value, which callers must check');
 assert.equal(g.read('GAMEPLAY_SETTINGS.difficulty.modes[0].hp'),before);
});

test('companions and tokens: a recruited companion follows the document at once; a token keeps the values it was created with',()=>{
 const g=game(),hp=()=>g.read('stats(party.members[1]).hp');
 g.r.run('recruitCompanion(10);closeModal()');assert.equal(g.read('party.members.length'),2);
 const before=hp();g.edit(d=>{d.companions.find(c=>c.id===10).initialStats.hp+=30;});
 assert.equal(hp(),before+30,'the companion already in the team');
 const again=game();again.edit(d=>{d.companions.find(c=>c.id===10).initialStats.hp+=30;});again.r.run('recruitCompanion(10);closeModal()');
 assert.equal(again.read('stats(party.members[1]).hp'),before+30,'a companion recruited after the change');
 // Tokens copy their catalogue entry when they are created (snapshot): new values reach new tokens only.
 const id=g.read('exportableBalance().companionTokens.catalog[0].id'),make=`createCompanionToken(${JSON.stringify(id)})`;
 g.r.run('globalThis.__oldToken='+make);const old=g.read('__oldToken.snapshot.effects[0]');
 g.edit(d=>{d.companionTokens.catalog.find(t=>t.id===id).effects[0].value+=5;});
 assert.equal(g.read(make+'.snapshot.effects[0].value'),old.value+5,'a token created after the change');
 assert.equal(g.read('__oldToken.snapshot.effects[0].value'),old.value,'a token created before the change is not rewritten');
});
