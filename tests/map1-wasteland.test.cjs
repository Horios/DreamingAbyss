const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const root=path.resolve(__dirname,'..');
const doc=JSON.parse(fs.readFileSync(path.join(root,'data/balance.json'),'utf8'));
const ME=require('../js/items/material-economy-model.js');

test('Map 2 城外荒野 catalog, monsters, drops, exclusive gear, economy and artwork files',()=>{
  const maps=doc.balanceSettings.maps.catalog;
  assert.equal(maps.length,2,'two maps exist: 無名密林 and 城外荒野');
  const map1=maps[1];
  assert.equal(map1.id,'map-outer-wilds');
  assert.equal(map1.name,'城外荒野');
  assert.equal(map1.bossEnabled,true,'Map 2 has BOSS enabled');
  assert.equal(map1.family,'dusk-hex','Map 2 uses the dusk-hex family (BOSS offhand)');
  assert.equal(map1.bossChance,0);
  assert.equal(map1.eliteEnabled,true);
  assert.equal(map1.recommendedGearLevel,10);

  const map1Units=doc.balanceSettings.monsters.catalog.filter(m=>m.mapId==='map-outer-wilds');
  assert.equal(map1Units.length,4,'Map 2 has 3 normal monsters + 1 BOSS');
  const map1Mobs=map1Units.filter(m=>m.kind==='normal');
  const map1Boss=map1Units.find(m=>m.kind==='boss');
  assert.equal(map1Mobs.length,3);
  assert(map1Boss,'Map 2 BOSS exists');
  assert.equal(map1Boss.id,'ruin-golem');
  assert.equal(map1Boss.name,'廢墟石像');
  assert.equal(map1Boss.material,'魔力石塊');
  assert(map1Boss.hpMultiplier>2,'廢墟石像 has high HP');
  assert(map1Boss.attackMultiplier>1.2,'廢墟石像 has high attack');
  assert(map1Boss.timing.baseIntervalSeconds>=4,'廢墟石像 has slow attack speed');
  assert(map1Boss.skillAssignments.some(x=>x.skillId==='boss-earth-tremor'),'廢墟石像 casts 大地震顫');
  const byId=Object.fromEntries(map1Mobs.map(m=>[m.id,m]));
  assert.equal(byId['desert-viper'].name,'荒漠毒蛇');
  assert.equal(byId['desert-viper'].material,'毒蛇之牙');
  assert.equal(byId['road-bandit'].name,'商道劫匪');
  assert.equal(byId['road-bandit'].material,'劫匪銅幣');
  assert(byId['road-bandit'].timing.baseIntervalSeconds<byId['desert-viper'].timing.baseIntervalSeconds,'商道劫匪 attacks faster');
  assert.equal(byId['sand-vulture'].name,'喚沙禿鷹');
  assert.equal(byId['sand-vulture'].material,'裹沙之羽');

  // Exclusive gear forms & formRules
  const formRule=id=>doc.skillSystem.equipment.formRules.find(r=>r.formId===id);
  const quiver=doc.equipmentForms.shared[2][2];
  assert.equal(quiver.id,'venom-quiver');
  assert.equal(quiver.name,'淬毒箭袋');
  assert.deepEqual(quiver.wearableJobs,['archer'],'淬毒箭袋 is archer-only offhand');
  assert.equal(formRule('venom-quiver')?.skillId,'venom-arrow');

  const gloves=doc.equipmentForms.shared[3][3];
  assert.equal(gloves.id,'thief-gloves');
  assert.equal(gloves.name,'竊盜手套');
  assert.deepEqual(gloves.wearableJobs,['warrior','mage','archer','priest'],'竊盜手套 is universal accessory');
  assert.equal(formRule('thief-gloves')?.skillId,'pickpocket');

  const sword=doc.equipmentForms.shared[0][1];
  assert.equal(sword.id,'eagle-feather-sword');
  assert.equal(sword.name,'鷹羽飾劍');
  assert.deepEqual(sword.wearableJobs,['warrior'],'鷹羽飾劍 is warrior-only weapon');
  assert.equal(sword.weaponType,'sword');
  assert.equal(formRule('eagle-feather-sword')?.skillId,'sand-call');

  // Skill definitions
  const sk=id=>doc.skillSystem.definitions.find(s=>s.id===id);
  const venom=sk('venom-arrow');
  assert.equal(venom.name,'毒箭');
  assert.equal(venom.systemEffect,'poison');
  assert.equal(venom.duration,10);
  assert.equal(venom.timing.initialCooldownSeconds,1);
  assert.equal(venom.timing.cooldownSeconds,15);
  assert.equal(venom.timing.durationSeconds,10);
  assert.equal(venom.timing.tickIntervalSeconds,1);

  const pick=sk('pickpocket');
  assert.equal(pick.name,'順手牽羊');
  assert.equal(pick.type,'passive');
  assert.equal(pick.effects.find(e=>e.key==='killBonusGoldChance').value,30);
  assert.equal(pick.effects.find(e=>e.key==='killBonusMaterialChance').value,10);

  const sand=sk('sand-call');
  assert.equal(sand.name,'喚沙');
  assert.equal(sand.systemEffect,'blind');
  assert.equal(sand.timing.initialCooldownSeconds,2);
  assert.equal(sand.timing.cooldownSeconds,12);

  // 石之心 & 大地震顫 & BOSS offhand affix
  const stoneHeart=doc.equipmentForms.shared[3][4];
  assert.equal(stoneHeart.id,'stone-heart');
  assert.equal(stoneHeart.name,'石之心');
  assert.deepEqual(stoneHeart.wearableJobs,['warrior','mage','archer','priest']);
  assert.equal(formRule('stone-heart')?.skillId,'stone-heart-shield');

  const shieldSk=sk('stone-heart-shield');
  assert.equal(shieldSk.name,'石心庇護');
  assert.equal(shieldSk.systemEffect,'partyShield');
  assert.equal(shieldSk.timing.initialCooldownSeconds,3);
  assert.equal(shieldSk.timing.cooldownSeconds,20);

  const tremorSk=sk('boss-earth-tremor');
  assert.equal(tremorSk.name,'大地震顫');
  assert.equal(tremorSk.usageScope,'boss');
  assert.equal(tremorSk.target,'enemies');
  assert(tremorSk.maxTargets>=99);

  // Material economy calibration
  assert.equal(ME.expected(doc,0).dust,100);
  assert.equal(ME.expected(doc,1).dust,200);

  const onMap=(id,mapId)=>doc.balanceSettings.monsters.catalog.find(m=>m.id===id)?.mapId===mapId;
  // Zero overlap between Map 1 and Map 2 general gear drop pools
  const map0PoolKeys=new Set(doc.balanceSettings.drops.entries.filter(d=>d.type==='monsterGear'&&d.sources.some(s=>onMap(s,'map-nameless-forest'))).flatMap(d=>d.pool.map(p=>p.key)));
  const map1PoolKeys=new Set(doc.balanceSettings.drops.entries.filter(d=>d.type==='monsterGear'&&d.sources.some(s=>onMap(s,'map-outer-wilds'))).flatMap(d=>d.pool.map(p=>p.key)));
  assert(map1PoolKeys.size>=6,'Map 2 drops distinct Lv.10 standard gear');
  for(const k of map1PoolKeys)assert(!map0PoolKeys.has(k),'Map 2 general gear drop must not overlap Map 1: '+k);

  // Shop Lv.10 set exists and unlocks after clearing Map 1 BOSS
  const lv10Shop=doc.shopSettings.equipmentStages.find(s=>s.id==='equipment_lv10');
  assert(lv10Shop,'equipment_lv10 shop stage exists');
  assert.equal(lv10Shop.level,10);
  assert.equal(lv10Shop.initiallyUnlocked,false);
  assert.deepEqual(lv10Shop.unlockMapIds,['map-nameless-forest']);
  assert.equal(lv10Shop.entries.length,18);

  // All artwork files exist on disk
  const artFiles=[
    'data/art/backgrounds/map1.webp',
    'data/art/backgrounds/map1-boss.webp',
    'data/art/monsters/desert-viper.webp',
    'data/art/monsters/desert-viper-elite.webp',
    'data/art/monsters/road-bandit.webp',
    'data/art/monsters/road-bandit-elite.webp',
    'data/art/monsters/sand-vulture.webp',
    'data/art/monsters/sand-vulture-elite.webp',
    'data/art/monsters/ruin-golem.webp',
    'data/art/items/mat_viper_fang.webp',
    'data/art/items/mat_bandit_coin.webp',
    'data/art/items/mat_sand_feather.webp',
    'data/art/items/mat_mana_stone.webp',
    'data/art/items/mat_mana_stone_hard.webp',
    'data/art/items/mat_mana_stone_hell.webp',
    'data/art/items/eq_venom-quiver.webp',
    'data/art/items/eq_thief-gloves.webp',
    'data/art/items/eq_eagle-feather-sword.webp',
    'data/art/items/eq_stone-heart.webp',
    'data/art/items/eq_boss_1_0.webp',
    'data/art/items/eq_boss_1_1.webp',
    'data/art/items/eq_boss_1_2.webp',
    'data/art/items/eq_boss_1_3.webp',
    'data/art/skills/sk_poison_arrow.webp',
    'data/art/skills/sk_pickpocket.webp',
    'data/art/skills/sk_sand_call.webp',
    'data/art/skills/sk_stone_heart.webp',
    'data/art/skills/sk_earth_tremor.webp'
  ];
  for(const rel of artFiles){
    const full=path.join(root,rel);
    assert(fs.existsSync(full),'missing artwork: '+rel);
    assert(fs.statSync(full).size>1000,'artwork unexpectedly tiny: '+rel);
  }
});
