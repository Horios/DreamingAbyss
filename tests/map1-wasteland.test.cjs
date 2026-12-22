const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const root=path.resolve(__dirname,'..');
const doc=JSON.parse(fs.readFileSync(path.join(root,'data/balance.json'),'utf8'));

test('Map 2 城外荒野 keeps its monsters, exclusive gear skills, shop stage and artwork files',()=>{
  const map=doc.balanceSettings.maps.catalog.find(m=>m.id==='map-outer-wilds');assert(map);
  const units=doc.balanceSettings.monsters.catalog.filter(m=>m.mapId===map.id);
  for(const id of ['desert-viper','road-bandit','sand-vulture'])assert.equal(units.find(m=>m.id===id)?.kind,'normal',id);
  const boss=units.find(m=>m.id==='ruin-golem');assert.equal(boss?.kind,'boss');
  assert(boss.skillAssignments.some(x=>x.skillId==='boss-earth-tremor'));

  // 專屬裝備的外型、規則與技能互相對得上
  const forms=new Set(Object.values(doc.equipmentForms).flat(2).map(f=>f.id)),skills=new Map(doc.skillSystem.definitions.map(s=>[s.id,s]));
  for(const [form,skill,effect] of [['venom-quiver','venom-arrow','poison'],['thief-gloves','pickpocket'],['eagle-feather-sword','sand-call','blind'],['stone-heart','stone-heart-shield','partyShield']]){
    assert(forms.has(form),form);assert.equal(doc.skillSystem.equipment.formRules.find(r=>r.formId===form)?.skillId,skill);
    assert(skills.has(skill),skill);assert.equal(skills.get(skill).systemEffect,effect,skill);
  }
  assert.equal(skills.get('boss-earth-tremor').usageScope,'boss');
  const shop=doc.shopSettings.equipmentStages.find(s=>s.id==='equipment_lv10');
  assert(shop&&shop.entries.length>0&&shop.entries.every(e=>forms.has(e.formId)));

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
