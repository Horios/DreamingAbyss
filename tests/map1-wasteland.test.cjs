const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {loadRuntime}=require('./headless-runtime.cjs');

const root=path.resolve(__dirname,'..');
const doc=JSON.parse(fs.readFileSync(path.join(root,'data/balance.json'),'utf8'));
const ME=require('../js/items/material-economy-model.js');

test('Map 2 城外荒野 catalog, monsters, drops, exclusive gear, economy and artwork files',()=>{
  const maps=doc.balanceSettings.maps.catalog;
  assert.equal(maps.length,2,'two maps exist: 無名密林 and 城外荒野');
  const map1=maps[1];
  assert.equal(map1.id,'map1');
  assert.equal(map1.name,'城外荒野');
  assert.equal(map1.bossEnabled,true,'Map 2 has BOSS enabled');
  assert.equal(map1.family,2,'Map 2 family=2 produces BOSS offhand');
  assert.equal(map1.bossChance,0);
  assert.equal(map1.eliteEnabled,true);
  assert.equal(map1.recommendedGearLevel,10);

  const map1Units=doc.balanceSettings.monsters.catalog.filter(m=>m.mapIndex===1);
  assert.equal(map1Units.length,4,'Map 2 has 3 normal monsters + 1 BOSS');
  const map1Mobs=map1Units.filter(m=>m.kind==='normal');
  const map1Boss=map1Units.find(m=>m.kind==='boss');
  assert.equal(map1Mobs.length,3);
  assert(map1Boss,'Map 2 BOSS exists');
  assert.equal(map1Boss.id,'map1_boss');
  assert.equal(map1Boss.name,'廢墟石像');
  assert.equal(map1Boss.material,'魔力石塊');
  assert(map1Boss.hpMultiplier>2,'廢墟石像 has high HP');
  assert(map1Boss.attackMultiplier>1.2,'廢墟石像 has high attack');
  assert(map1Boss.timing.baseIntervalSeconds>=4,'廢墟石像 has slow attack speed');
  assert(map1Boss.skillAssignments.some(x=>x.skillId==='boss-earth-tremor'),'廢墟石像 casts 大地震顫');
  const byId=Object.fromEntries(map1Mobs.map(m=>[m.id,m]));
  assert.equal(byId.map1_mob0.name,'荒漠毒蛇');
  assert.equal(byId.map1_mob0.material,'毒蛇之牙');
  assert.equal(byId.map1_mob1.name,'商道劫匪');
  assert.equal(byId.map1_mob1.material,'劫匪銅幣');
  assert(byId.map1_mob1.timing.baseIntervalSeconds<byId.map1_mob0.timing.baseIntervalSeconds,'商道劫匪 attacks faster');
  assert.equal(byId.map1_mob2.name,'喚沙禿鷹');
  assert.equal(byId.map1_mob2.material,'裹沙之羽');

  // Exclusive gear forms & formRules
  const formRule=id=>doc.skillSystem.equipment.formRules.find(r=>r.formId===id);
  const quiver=doc.equipmentForms[4][2][2];
  assert.equal(quiver.id,'venom-quiver');
  assert.equal(quiver.name,'淬毒箭袋');
  assert.deepEqual(quiver.wearableJobs,[2],'淬毒箭袋 is archer-only offhand');
  assert.equal(formRule('venom-quiver')?.skillId,'venom-arrow');

  const gloves=doc.equipmentForms[4][3][3];
  assert.equal(gloves.id,'thief-gloves');
  assert.equal(gloves.name,'竊盜手套');
  assert.deepEqual(gloves.wearableJobs,[0,1,2,3],'竊盜手套 is universal accessory');
  assert.equal(formRule('thief-gloves')?.skillId,'pickpocket');

  const sword=doc.equipmentForms[4][0][1];
  assert.equal(sword.id,'eagle-feather-sword');
  assert.equal(sword.name,'鷹羽飾劍');
  assert.deepEqual(sword.wearableJobs,[0],'鷹羽飾劍 is warrior-only weapon');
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
  const stoneHeart=doc.equipmentForms[4][3][4];
  assert.equal(stoneHeart.id,'stone-heart');
  assert.equal(stoneHeart.name,'石之心');
  assert.deepEqual(stoneHeart.wearableJobs,[0,1,2,3]);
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

  // Zero overlap between Map 1 and Map 2 general gear drop pools
  const map0PoolKeys=new Set(doc.balanceSettings.drops.entries.filter(d=>d.type==='monsterGear'&&d.sources.some(s=>s.startsWith('map0_'))).flatMap(d=>d.pool.map(p=>p.key)));
  const map1PoolKeys=new Set(doc.balanceSettings.drops.entries.filter(d=>d.type==='monsterGear'&&d.sources.some(s=>s.startsWith('map1_'))).flatMap(d=>d.pool.map(p=>p.key)));
  assert(map1PoolKeys.size>=6,'Map 2 drops distinct Lv.10 standard gear');
  for(const k of map1PoolKeys)assert(!map0PoolKeys.has(k),'Map 2 general gear drop must not overlap Map 1: '+k);

  // Shop Lv.10 set exists and unlocks after clearing Map 1 BOSS
  const lv10Shop=doc.shopSettings.equipmentStages.find(s=>s.id==='equipment_lv10');
  assert(lv10Shop,'equipment_lv10 shop stage exists');
  assert.equal(lv10Shop.level,10);
  assert.equal(lv10Shop.initiallyUnlocked,false);
  assert.deepEqual(lv10Shop.unlockMapIds,['map0']);
  assert.equal(lv10Shop.entries.length,18);

  // All artwork files exist on disk
  const artFiles=[
    'data/art/backgrounds/map1.webp',
    'data/art/backgrounds/map1-boss.webp',
    'data/art/monsters/map1_mob0.webp',
    'data/art/monsters/map1_mob0-elite.webp',
    'data/art/monsters/map1_mob1.webp',
    'data/art/monsters/map1_mob1-elite.webp',
    'data/art/monsters/map1_mob2.webp',
    'data/art/monsters/map1_mob2-elite.webp',
    'data/art/monsters/map1_boss.webp',
    'data/art/items/mat_viper_fang.webp',
    'data/art/items/mat_bandit_coin.webp',
    'data/art/items/mat_sand_feather.webp',
    'data/art/items/mat_mana_stone.webp',
    'data/art/items/mat_mana_stone_hard.webp',
    'data/art/items/mat_mana_stone_hell.webp',
    'data/art/items/eq_form_4_2_2.webp',
    'data/art/items/eq_form_4_3_3.webp',
    'data/art/items/eq_form_4_0_1.webp',
    'data/art/items/eq_form_4_3_4.webp',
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

test('荒漠毒蛇 poison deals 1 true damage/sec ignoring DEF and guard, and 毒箭 deals 1% maxHP/sec capped at 10 for 10s',()=>{
  const r=loadRuntime(root);
  const res=r.run(`(()=>{
    start(2); // Archer
    party.map=1;
    // Equip 淬毒箭袋 and slot 毒箭 into active loadout
    const quiver=gear(2,1,2);
    quiver.formJob=4;quiver.form=2;quiver.skillId='venom-arrow';quiver.name='淬毒箭袋';
    state.bag.push(quiver);state.equipped[2]=quiver.id;
    __EMBERWILD_SKILL_REFRESH();
    state.skillLoadout.active[0]='venom-arrow';
    __EMBERWILD_SKILL_REFRESH();
    // Set up an encounter with 荒漠毒蛇 + a high-HP target to test 10-damage cap
    spawnGroup();
    const viper=makeEnemy(1,state);
    viper.id='foe-viper';viper.monsterId='map1_mob0';viper.name='荒漠毒蛇';viper.hp=500;viper.maxhp=500;viper.def=9999;viper.atk=1;viper.rewarded=false;
    const tank=makeEnemy(1,state);
    tank.id='foe-tank';tank.monsterId='map1_mob1';tank.name='商道劫匪';tank.hp=5000;tank.maxhp=5000;tank.def=9999;tank.atk=1;tank.rewarded=false;
    foes=[viper,tank];enemy=viper;
    DreamingAbyssSecondsCombat.step();

    // 1. Force 荒漠毒蛇 basic hit to proc poison (Math.random -> 0.1 < 0.5)
    const oldRand=Math.random;
    Math.random=()=>0.1;
    const h=state;
    // Give hero massive guard effect to verify true damage ignores mitigation
    effects.push({source:memberKey(h),skill:'test-guard',target:heroKey(h),kind:'guard',value:0.9,until:partyClock+999,name:'測試減傷'});
    h.hp=stats(h).hp;
    __EMBERWILD_ON_ENEMY_BASIC_HIT(viper,h);
    const heroPoison=effects.find(e=>e.target===heroKey(h)&&e.kind==='poison');
    heroPoison.secondsId='viper-fx';
    DreamingAbyssSecondsCombat.timeline.addStatus({id:'viper-fx',actorId:heroKey(h),durationSeconds:5,tickEverySeconds:1,preventsAction:false,tickPriority:0,payload:{kind:'effect',id:'viper-fx'}});
    const hpPreTick=h.hp;
    const startClock=partyClock;
    while(partyClock<startClock+1.05){DreamingAbyssSecondsCombat.step();}
    const hpAfter1s=h.hp;

    // 2. Test 毒箭 cast on 500 HP viper (5 dmg/tick) and 5000 HP tank (capped at 10 dmg/tick)
    const sk=globalThis.__EMBERWILD_SKILLS.byId('venom-arrow');
    const a=EmberwildSkillSystem.adapterFor(sk,h.job);
    const castOk=castPartySkill(h,a.index,battleStats(h));
    const viperPoison=effects.find(e=>e.target==='foe-viper'&&e.kind==='poison'&&e.skill==='venom-arrow');

    // Apply 毒箭 poison directly to 5000 HP tank and verify real timeline tick hits cap of 10
    __EMBERWILD_GEAR_SKILLS.applyPoison(tank,{name:'中毒',skill:'venom-arrow',source:memberKey(h),sourceKey:memberKey(h),sourceName:characterName(h),duration:10,maxHpPct:0.01,maxDamage:10,tickInterval:1});
    const tankPoison=effects.find(e=>e.target==='foe-tank'&&e.kind==='poison'&&e.skill==='venom-arrow');
    tankPoison.secondsId='tank-poison-fx';
    DreamingAbyssSecondsCombat.timeline.addStatus({id:'tank-poison-fx',actorId:'foe-tank',durationSeconds:10,tickEverySeconds:1,preventsAction:false,tickPriority:0,payload:{kind:'effect',id:'tank-poison-fx'}});
    const tankHpBefore=tank.hp;
    const t2=partyClock;
    while(partyClock<t2+1.05){DreamingAbyssSecondsCombat.step();}
    const tankHpAfter=tank.hp;
    const raw500=Math.min(viperPoison.maxDamage,viper.maxhp*viperPoison.maxHpPct);
    const raw5000=Math.min(tankPoison.maxDamage,tank.maxhp*tankPoison.maxHpPct);

    Math.random=oldRand;
    return {
      hasHeroPoison:!!heroPoison,
      heroPoisonFlat:heroPoison?.flatDamage,
      hpPreTick,hpAfter1s,
      castOk,
      viperPoisonPct:viperPoison?.maxHpPct,
      viperPoisonCap:viperPoison?.maxDamage,
      viperPoisonDur:viperPoison?Math.round(viperPoison.until-t2):0,
      tankTickLost:Number((tankHpBefore-tankHpAfter).toFixed(2)),
      raw500,raw5000
    };
  })()`);

  assert.equal(res.hasHeroPoison,true);
  assert.equal(res.heroPoisonFlat,1);
  assert(res.hpPreTick-res.hpAfter1s>=1,'viper poison dealt true damage of 1 despite 90% guard');
  assert.equal(res.castOk,true);
  assert.equal(res.viperPoisonPct,0.01);
  assert.equal(res.viperPoisonCap,10);
  assert.equal(res.viperPoisonDur,10);
  assert.equal(res.tankTickLost,10,'毒箭 ticks for max 10 true damage/sec on 5000 HP enemy with 9999 DEF');
  assert.equal(res.raw500,5);
  assert.equal(res.raw5000,10);
});

test('喚沙禿鷹 and 鷹羽飾劍「喚沙」 inflict 1-charge blind that nullifies the next basic attack then clears',()=>{
  const r=loadRuntime(root);
  const res=r.run(`(()=>{
    start(0); // Warrior
    party.map=1;
    const sword=gear(0,1,0);
    sword.formJob=4;sword.form=1;sword.weaponType='sword';sword.skillId='sand-call';sword.name='鷹羽飾劍';
    state.bag.push(sword);state.equipped[0]=sword.id;
    __EMBERWILD_SKILL_REFRESH();
    state.skillLoadout.active[0]='sand-call';
    __EMBERWILD_SKILL_REFRESH();

    spawnGroup();
    const vulture=makeEnemy(1,state);
    vulture.id='foe-vulture';vulture.monsterId='map1_mob2';vulture.name='喚沙禿鷹';vulture.hp=500;vulture.maxhp=500;vulture.atk=30;vulture.rewarded=false;
    foes=[vulture];enemy=vulture;
    DreamingAbyssSecondsCombat.step();

    const oldRand=Math.random;
    Math.random=()=>0.1; // < 0.3 triggers vulture blind

    // 1. Vulture hits hero -> hero becomes blinded
    __EMBERWILD_ON_ENEMY_BASIC_HIT(vulture,state);
    const heroBlindBefore=effects.some(e=>e.target===heroKey(state)&&e.kind==='blind');
    const foeHpBeforeHeroBasic=vulture.hp;
    performHeroBasic(state);
    const foeHpAfterHeroBasic=vulture.hp;
    const heroBlindAfter=effects.some(e=>e.target===heroKey(state)&&e.kind==='blind');

    // 2. Warrior casts 喚沙 -> damages vulture and blinds it for 1 basic attack
    const sk=globalThis.__EMBERWILD_SKILLS.byId('sand-call');
    const a=EmberwildSkillSystem.adapterFor(sk,state.job);
    const castOk=castPartySkill(state,a.index,battleStats(state));
    const foeBlindBefore=effects.some(e=>e.target==='foe-vulture'&&e.kind==='blind');

    // Enemy attempts basic attack -> deals 0 damage and removes blind
    const heroHpBeforeEnemyBasic=state.hp;
    performEnemyBasic(vulture);
    const heroHpAfterEnemyBasic=state.hp;
    const foeBlindAfter=effects.some(e=>e.target==='foe-vulture'&&e.kind==='blind');
    // Subsequent unblinded basic attack deals damage normally
    performEnemyBasic(vulture);
    const heroHpAfterSecondBasic=state.hp;

    Math.random=oldRand;
    return {
      heroBlindBefore,foeHpBeforeHeroBasic,foeHpAfterHeroBasic,heroBlindAfter,
      castOk,foeBlindBefore,heroHpBeforeEnemyBasic,heroHpAfterEnemyBasic,foeBlindAfter,heroHpAfterSecondBasic
    };
  })()`);

  assert.equal(res.heroBlindBefore,true);
  assert.equal(res.foeHpAfterHeroBasic,res.foeHpBeforeHeroBasic,'blinded hero basic attack deals 0 damage');
  assert.equal(res.heroBlindAfter,false,'hero blind is removed after triggering');

  assert.equal(res.castOk,true);
  assert.equal(res.foeBlindBefore,true);
  assert.equal(res.heroHpAfterEnemyBasic,res.heroHpBeforeEnemyBasic,'hero takes 0 damage from blinded enemy');
  assert.equal(res.foeBlindAfter,false,'enemy blind is removed after triggering');
  assert(res.heroHpAfterSecondBasic<res.heroHpAfterEnemyBasic,'subsequent unblinded enemy attack deals damage');
});

test('竊盜手套「順手牽羊」 grants extra gold/material on normal/elite kills and never on BOSS',()=>{
  const r=loadRuntime(root);
  const res=r.run(`(()=>{
    start(0);
    const gloves=gear(3,1,0);
    gloves.formJob=4;gloves.form=3;gloves.skillId='pickpocket';gloves.name='竊盜手套';
    state.bag.push(gloves);state.equipped[3]=gloves.id;
    __EMBERWILD_SKILL_REFRESH();

    const oldRand=Math.random;
    Math.random=()=>0.05; // triggers both 30% gold and 10% mat

    state.gold=0;state.materials['毒蛇之牙']=0;state.materials['古木年輪']=0;
    const normalFoe={id:'f1',kind:'normal',mat:'毒蛇之牙',name:'荒漠毒蛇'};
    const eliteFoe={id:'f2',kind:'elite',mat:'毒蛇之牙',name:'菁英・荒漠毒蛇'};
    const bossFoe={id:'f3',kind:'boss',mat:'古木年輪',name:'森林古樹'};
    const finalFoe={id:'f4',kind:'final',mat:'古木年輪',name:'終局首領'};

    const g1=__EMBERWILD_PICKPOCKET_LOOT(normalFoe);
    const g2=__EMBERWILD_PICKPOCKET_LOOT(eliteFoe);
    const g3=__EMBERWILD_PICKPOCKET_LOOT(bossFoe);
    const g4=__EMBERWILD_PICKPOCKET_LOOT(finalFoe);

    // Also test non-proc when Math.random=0.25 (triggers 30% gold, misses 10% mat)
    Math.random=()=>0.25;
    const g5=__EMBERWILD_PICKPOCKET_LOOT(normalFoe);

    Math.random=oldRand;
    return JSON.stringify({
      g1,g2,g3,g4,g5,
      gold:state.gold,
      fangs:state.materials['毒蛇之牙'],
      rings:state.materials['古木年輪']
    });
  })()`);
  const parsed=JSON.parse(res);

  assert.deepEqual(parsed.g1,{gold:1,material:1});
  assert.deepEqual(parsed.g2,{gold:1,material:1});
  assert.deepEqual(parsed.g3,{gold:0,material:0},'must not trigger on BOSS');
  assert.deepEqual(parsed.g4,{gold:0,material:0},'must not trigger on final BOSS');
  assert.deepEqual(parsed.g5,{gold:1,material:0},'30% gold triggers at 0.25 while 10% mat does not');
  assert.equal(parsed.gold,3);
  assert.equal(parsed.fangs,2);
  assert.equal(parsed.rings,0);
});

test('Map 2 battlefield background, monster paintings, item art and skill art resolve cleanly',()=>{
  const r=loadRuntime(root);
  const res=r.run(`(()=>{
    start(0);
    party.map=1;
    EmberwildAvatars.style='artwork';
    return {
      bg:EmberwildSecondsUI.fieldBackground(),
      mob0:EmberwildBattleSummary.artwork({monsterId:'map1_mob0',name:'荒漠毒蛇',kind:'normal'}),
      mob0Elite:EmberwildBattleSummary.artwork({monsterId:'map1_mob0',name:'菁英・荒漠毒蛇',kind:'elite'}),
      mob1:EmberwildBattleSummary.artwork({monsterId:'map1_mob1',name:'商道劫匪',kind:'normal'}),
      mob2:EmberwildBattleSummary.artwork({monsterId:'map1_mob2',name:'喚沙禿鷹',kind:'normal'}),
      eqQuiver:EmberwildItemArt.resolve('equipment','form:4:2:2'),
      eqGloves:EmberwildItemArt.resolve('equipment','form:4:3:3'),
      eqSword:EmberwildItemArt.resolve('equipment','form:4:0:1'),
      matFang:EmberwildItemArt.resolve('material','毒蛇之牙'),
      matCoin:EmberwildItemArt.resolve('material','劫匪銅幣'),
      matFeather:EmberwildItemArt.resolve('material','裹沙之羽'),
      skPoison:EmberwildSkillArt.resolve({name:'毒箭',type:'active'}),
      skPick:EmberwildSkillArt.resolve({name:'順手牽羊',type:'passive'}),
      skSand:EmberwildSkillArt.resolve({name:'喚沙',type:'active'}),
      bossArt:EmberwildBattleSummary.artwork({monsterId:'map1_boss',name:'廢墟石像',kind:'boss'}),
      eqStoneHeart:EmberwildItemArt.resolve('equipment','form:4:3:4'),
      eqBossOffhand:EmberwildItemArt.resolve('equipment','boss:1:0'),
      matManaStone:EmberwildItemArt.resolve('material','魔力石塊'),
      skStoneHeart:EmberwildSkillArt.resolve({name:'石心庇護',type:'active'}),
      skTremor:EmberwildSkillArt.resolve({name:'大地震顫',type:'active'}),
      traitCount:Object.keys(EmberwildMonsterTraits||{}).length
    };
  })()`);

  assert.equal(res.bg.key,'map1');
  assert.equal(res.bg.url,'data/art/backgrounds/map1.webp');
  assert(res.mob0.includes('data/art/monsters/map1_mob0.webp'));
  assert(res.mob0Elite.includes('data/art/monsters/map1_mob0-elite.webp'));
  assert(res.mob1.includes('data/art/monsters/map1_mob1.webp'));
  assert(res.mob2.includes('data/art/monsters/map1_mob2.webp'));
  assert(res.bossArt.includes('data/art/monsters/map1_boss.webp'));
  assert.equal(res.eqQuiver,'eq_form_4_2_2');
  assert.equal(res.eqGloves,'eq_form_4_3_3');
  assert.equal(res.eqSword,'eq_form_4_0_1');
  assert.equal(res.eqStoneHeart,'eq_form_4_3_4');
  assert.equal(res.eqBossOffhand,'eq_boss_1_0');
  assert.equal(res.matFang,'mat_viper_fang');
  assert.equal(res.matCoin,'mat_bandit_coin');
  assert.equal(res.matFeather,'mat_sand_feather');
  assert.equal(res.matManaStone,'mat_mana_stone');
  assert.equal(res.skPoison,'sk_poison_arrow');
  assert.equal(res.skPick,'sk_pickpocket');
  assert.equal(res.skSand,'sk_sand_call');
  assert.equal(res.skStoneHeart,'sk_stone_heart');
  assert.equal(res.skTremor,'sk_earth_tremor');
  assert.equal(res.traitCount,4);
});

test('廢墟石像 大地震顫 hits all living heroes, and 石之心 石心庇護 shields all living allies',()=>{
  const r=loadRuntime(root);
  const res=r.run(`(()=>{
    start(0);
    // Recruit companion 艾琳 (id 13) so we have a multi-hero party
    party.companionUnlocks=party.companionUnlocks||{unlocked:[],regions:[]};
    if(!party.companionUnlocks.unlocked.includes(13))party.companionUnlocks.unlocked.push(13);
    recruitCompanion(13);
    const comp=party.members.find(h=>h!==party.members[0]);
    if(comp&&!party.active.includes(memberKey(comp)))party.active.push(memberKey(comp));
    const team=heroes();
    for(const h of team){h.hp=stats(h).hp;h.shield=0;}

    // Equip 石之心 on protagonist and slot 石心庇護
    const sh=gear(3,2,0);
    sh.formJob=4;sh.form=4;sh.skillId='stone-heart-shield';sh.name='石之心';sh.equipmentLevel=10;
    state.bag.push(sh);state.equipped[3]=sh.id;
    __EMBERWILD_SKILL_REFRESH();
    state.skillLoadout.active[0]='stone-heart-shield';
    __EMBERWILD_SKILL_REFRESH();

    recordMapClear(0);
    party.map=1;state.map=1;
    party.bossProgress=party.bossProgress||{};
    party.bossProgress.map1={progress:0,charges:1};
    startBossChallenge();
    const boss=foes.find(f=>f.kind==='boss')||foes[0];
    enemy=boss;
    DreamingAbyssSecondsCombat.step();

    // 1. Cast 石心庇護 -> every living ally gets shield > 0
    const shieldSk=globalThis.__EMBERWILD_SKILLS.byId('stone-heart-shield');
    const shieldAdapter=EmberwildSkillSystem.adapterFor(shieldSk,state.job);
    const shieldCastOk=castPartySkill(state,shieldAdapter.index,battleStats(state));
    const shieldsAfter=heroes().map(h=>h.shield);

    // 2. Clear shields and have 廢墟石像 cast 大地震顫 -> every living hero takes damage
    for(const h of heroes()){h.shield=0;h.hp=stats(h).hp;}
    const hpBefore=heroes().map(h=>h.hp);
    const tremorCastOk=castEnemySharedSkill(boss,sharedSkillById('boss-earth-tremor'));
    const hpAfter=heroes().map(h=>h.hp);

    return JSON.stringify({
      bossName:boss.name,
      bossMat:boss.mat,
      teamSize:heroes().length,
      shieldCastOk,
      shieldsAfter,
      tremorCastOk,
      hpBefore,
      hpAfter,
      bg:EmberwildSecondsUI.fieldBackground()
    });
  })()`);
  const data=JSON.parse(res);
  assert.equal(data.bossName,'廢墟石像');
  assert.equal(data.bossMat,'魔力石塊');
  assert(data.teamSize>=2,'party has at least 2 active heroes');
  assert.equal(data.shieldCastOk,true);
  assert(data.shieldsAfter.every(s=>s>=8),'every living ally received 石心庇護 shield');
  assert.equal(data.tremorCastOk,true);
  for(let i=0;i<data.hpBefore.length;i++){
    assert(data.hpAfter[i]<data.hpBefore[i],'every living hero took AoE damage from 大地震顫');
  }
  assert.equal(data.bg.key,'map1-boss');
});

test('Map 2 BOSS offhand crafting (all 4 classes), Lv.10 monster drops, Lv.10 shop set, and Lv.10->15->20 cap progression',()=>{
  const r=loadRuntime(root);
  const res=r.run(`(()=>{
    start(0);
    // 1. Check initial level cap = 10 for both protagonist and companion
    party.companionUnlocks=party.companionUnlocks||{unlocked:[],regions:[]};
    if(!party.companionUnlocks.unlocked.includes(13))party.companionUnlocks.unlocked.push(13);
    recruitCompanion(13);
    const comp=party.members.find(h=>h!==party.members[0]);
    const capInitial=__EMBERWILD_CHARACTER_LEVEL.effectiveMaxLevel();
    __EMBERWILD_CHARACTER_LEVEL.gainCharacterXp(party.members[0],999999);
    __EMBERWILD_CHARACTER_LEVEL.gainCharacterXp(comp,999999);
    const lvInitial=[characterLevel(party.members[0]),characterLevel(comp)];

    // 2. Defeat Map 1 BOSS -> cap rises to 15 AND Lv.10 shop unlocks
    const shopBefore=(party.equipmentShopUnlocked||[]).includes('equipment_lv10');
    recordMapClear(0);
    const shopAfterMap0=(party.equipmentShopUnlocked||[]).includes('equipment_lv10');
    const capAfterMap0=__EMBERWILD_CHARACTER_LEVEL.effectiveMaxLevel();
    __EMBERWILD_CHARACTER_LEVEL.gainCharacterXp(party.members[0],999999);
    __EMBERWILD_CHARACTER_LEVEL.gainCharacterXp(comp,999999);
    const lvAfterMap0=[characterLevel(party.members[0]),characterLevel(comp)];

    // 3. Defeat Map 2 BOSS -> cap rises to 20 for protagonist and companion
    recordMapClear(1);
    const capAfterMap1=__EMBERWILD_CHARACTER_LEVEL.effectiveMaxLevel();
    __EMBERWILD_CHARACTER_LEVEL.gainCharacterXp(party.members[0],999999);
    __EMBERWILD_CHARACTER_LEVEL.gainCharacterXp(comp,999999);
    const lvAfterMap1=[characterLevel(party.members[0]),characterLevel(comp)];

    // 4. Craft Map 2 BOSS offhand for all 4 classes using 魔力石塊
    state.gold=10000;
    state.materials['魔力石塊']=50;
    const crafted=[];
    for(let j=0;j<4;j++){
      const beforeLen=state.bag.length;
      craftBoss(1,j);
      const item=state.bag[state.bag.length-1];
      crafted.push({added:state.bag.length===beforeLen+1,job:item.job,slot:item.slot,name:item.name,level:item.equipmentLevel,boss:item.boss});
    }

    // 5. Verify Map 2 small monster standard gear drop is Lv.10
    const map1MobDropRule=GAMEPLAY_SETTINGS.drops.entries.find(d=>d.id==='gear_pool_map1_mob0_normal');
    const bagBeforeDrop=state.bag.length;
    grantConfiguredDrop(map1MobDropRule,{region:1,difficulty:0,kind:'normal',monsterId:'map1_mob0'},()=>0.1);
    const droppedGear=state.bag[state.bag.length-1];

    // 6. Verify Lv.10 shop creates Lv.10 equipment
    const shopItem=createEquipmentShopGear('equipment_lv10','job0-slot0-form10a');

    return JSON.stringify({
      capInitial,lvInitial,
      shopBefore,shopAfterMap0,capAfterMap0,lvAfterMap0,
      capAfterMap1,lvAfterMap1,
      crafted,
      droppedAdded:state.bag.length===bagBeforeDrop+1,
      droppedName:droppedGear?.name,
      droppedLevel:droppedGear?.equipmentLevel,
      shopItemName:shopItem?.name,
      shopItemLevel:shopItem?.equipmentLevel
    });
  })()`);
  const d=JSON.parse(res);

  assert.equal(d.capInitial,10);
  assert.deepEqual(d.lvInitial,[10,10],'both protagonist and companion cap at Lv.10 initially');

  assert.equal(d.shopBefore,false);
  assert.equal(d.shopAfterMap0,true,'Lv.10 shop unlocks after Map 1 BOSS');
  assert.equal(d.capAfterMap0,15);
  assert.deepEqual(d.lvAfterMap0,[15,15],'both protagonist and companion reach Lv.15 after Map 1 BOSS');

  assert.equal(d.capAfterMap1,20);
  assert.deepEqual(d.lvAfterMap1,[20,20],'both protagonist and companion reach Lv.20 after Map 2 BOSS');

  assert.equal(d.crafted.length,4);
  assert.deepEqual(d.crafted.map(x=>x.slot),[2,2,2,2],'all 4 Map 2 BOSS crafts are offhands (slot 2)');
  assert.deepEqual(d.crafted.map(x=>x.level),[10,10,10,10],'all 4 Map 2 BOSS offhands are Lv.10');
  assert.deepEqual(d.crafted.map(x=>x.name),['遺跡魔石戰旗','遺跡魔石魔典','遺跡魔石箭袋','遺跡魔石聖徽']);

  assert.equal(d.droppedAdded,true);
  assert.equal(d.droppedLevel,10,'Map 2 normal monster standard gear drop is Lv.10');
  assert.equal(d.shopItemName,'荒野鋼劍');
  assert.equal(d.shopItemLevel,10);
});

test('女神恩賜－荒野 crafting (200x3 + 3), 50,000 gold upgrade cost, Map 1 drop/BOSS upgrade to Lv.10, save validation, workshop UI & tutorial',()=>{
  const r=loadRuntime(root);
  const res=r.run(`(()=>{
    openCharacterCreation();
    start(0);
    // Enable automatic tutorial popups to verify workshop first-visit tutorial trigger
    party.tutorials.auto=true;

    // 1. Crafting fails when materials are short
    state.materials['毒蛇之牙']=199;
    state.materials['劫匪銅幣']=200;
    state.materials['裹沙之羽']=200;
    state.materials['魔力石塊']=3;
    const craftShort=craftGoddessBlessingWilderness(1);

    // 2. Crafting succeeds with 200x3 + 3 (craft 3 copies)
    state.materials['毒蛇之牙']=600;
    state.materials['劫匪銅幣']=600;
    state.materials['裹沙之羽']=600;
    state.materials['魔力石塊']=9;
    const craftOk=craftGoddessBlessingWilderness(3);
    const matAfterCraft={
      blessing:materialCount('女神恩賜－荒野'),
      fang:materialCount('毒蛇之牙'),
      coin:materialCount('劫匪銅幣'),
      feather:materialCount('裹沙之羽'),
      stone:materialCount('魔力石塊')
    };

    // 3. Prepare eligible Map 1 gear (normal monster drop, exclusive monster drop, Map 1 BOSS gear)
    const map0Normal=gear(0,1,0);
    map0Normal.formJob=0;map0Normal.form=0;map0Normal.plus=3;map0Normal.affix=[{type:0,rank:1,value:2}];
    state.bag.push(map0Normal);

    const map0Exclusive=gear(1,2,0);
    map0Exclusive.formJob=4;map0Exclusive.form=ITEM_FORMS[4][1].findIndex(f=>f.id==='gel-armor');
    map0Exclusive.plus=2;map0Exclusive.skillId='gel-recovery';
    state.bag.push(map0Exclusive);

    const map0Boss=bossGear(0,0,0);
    map0Boss.plus=4;
    state.bag.push(map0Boss);

    // Prepare ineligible gear (starter, shop, Map 2 Lv.10 BOSS gear)
    const starter=gear(0,0,0);starter.starterPack={baseAttack:6};state.bag.push(starter);
    const shopGear=gear(0,0,0);shopGear.equipmentSource='shop';state.bag.push(shopGear);
    const map1Boss=bossGear(1,0,0);state.bag.push(map1Boss);

    // 4. Applying blessing fails if gold < 50,000
    state.gold=49999;
    const beforeNormalStats=gearStatBreakdown(map0Normal).total;
    const failLowGold=applyGoddessBlessingWilderness(map0Normal.id);
    const goldAfterLowFail=state.gold;
    const blessingAfterLowFail=materialCount('女神恩賜－荒野');

    // 5. Applying blessing succeeds with >= 50,000 gold and deducts exactly 50,000 gold + 1 blessing
    state.gold=160000;
    const beforeExclusiveStats=gearStatBreakdown(map0Exclusive).total;
    const beforeBossStats=gearStatBreakdown(map0Boss).total;

    const okNormal=applyGoddessBlessingWilderness(map0Normal.id);
    const okExclusive=applyGoddessBlessingWilderness(map0Exclusive.id);
    const okBoss=applyGoddessBlessingWilderness(map0Boss.id);
    const afterNormalStats=gearStatBreakdown(map0Normal).total;
    const afterExclusiveStats=gearStatBreakdown(map0Exclusive).total;
    const afterBossStats=gearStatBreakdown(map0Boss).total;

    // 6. Rejects already blessed and ineligible items
    state.materials['女神恩賜－荒野']=2;
    const rejectRepeat=applyGoddessBlessingWilderness(map0Normal.id);
    const rejectStarter=applyGoddessBlessingWilderness(starter.id);
    const rejectShop=applyGoddessBlessingWilderness(shopGear.id);
    const rejectMap1Boss=applyGoddessBlessingWilderness(map1Boss.id);

    // 7. Save & reload round-trip preserves goddessBlessing and Lv.10 stats
    const packed=packParty();
    validateParty(packed);
    loadParty(packed);
    const reloadedBoss=findGear(map0Boss.id);
    const reloadedBossStats=gearStatBreakdown(reloadedBoss).total;

    // 8. Enhancement workshop blessing tab UI + tutorial trigger
    openEnhanceWindow(null,'blessing');
    const dialogHtml=document.getElementById('enhance-window')?.innerHTML||'';
    const tutTipId=__EMBERWILD_TUTORIAL.status().tip?.id||null;
    const artKey=globalThis.EmberwildItemArt?.resolve?.('material','女神恩賜－荒野')||'';

    return JSON.stringify({
      craftShort,craftOk,matAfterCraft,
      failLowGold,goldAfterLowFail,blessingAfterLowFail,
      okNormal,okExclusive,okBoss,
      goldRemaining:state.gold,
      normalPlus:map0Normal.plus,normalAffixLen:map0Normal.affix.length,normalLv:map0Normal.equipmentLevel,normalMark:map0Normal.goddessBlessing,
      exclusiveSkill:map0Exclusive.skillId,exclusiveLv:map0Exclusive.equipmentLevel,
      bossPlus:map0Boss.plus,bossLv:map0Boss.equipmentLevel,
      beforeNormalStats,afterNormalStats,
      beforeExclusiveStats,afterExclusiveStats,
      beforeBossStats,afterBossStats,
      rejectRepeat,rejectStarter,rejectShop,rejectMap1Boss,
      reloadedBossMark:reloadedBoss?.goddessBlessing,
      reloadedBossLv:reloadedBoss?.equipmentLevel,
      reloadedBossStats,
      hasTab:dialogHtml.includes('女神恩賜'),
      hasGuide:dialogHtml.includes('女神恩賜教學'),
      hasGoldText:dialogHtml.includes('50,000'),
      tutTipId,
      artKey
    });
  })()`);
  const d=JSON.parse(res);

  assert.equal(d.craftShort,false,'crafting rejects missing materials');
  assert.equal(d.craftOk,true,'crafting succeeds with 200x3 + 3');
  assert.deepEqual(d.matAfterCraft,{blessing:3,fang:0,coin:0,feather:0,stone:0});

  assert.equal(d.failLowGold,false,'blessing rejects gold < 50,000');
  assert.equal(d.goldAfterLowFail,49999,'gold untouched on low-gold rejection');
  assert.equal(d.blessingAfterLowFail,3,'blessing item untouched on low-gold rejection');

  assert.equal(d.okNormal,true);
  assert.equal(d.okExclusive,true);
  assert.equal(d.okBoss,true);
  assert.equal(d.goldRemaining,10000,'3 applications cost exactly 150,000 gold (50,000 each)');

  assert.equal(d.normalLv,10);
  assert.equal(d.normalMark,'wilderness');
  assert.equal(d.normalPlus,3,'preserves +N enhancement');
  assert.equal(d.normalAffixLen,1,'preserves random affixes');
  assert(d.afterNormalStats.atk>d.beforeNormalStats.atk,'weapon attack increased to Lv.10 tier');

  assert.equal(d.exclusiveLv,10);
  assert.equal(d.exclusiveSkill,'gel-recovery','preserves equipment skill');
  assert(d.afterExclusiveStats.hp>d.beforeExclusiveStats.hp&&d.afterExclusiveStats.def>d.beforeExclusiveStats.def,'armor HP & DEF increased to Lv.10 tier');

  assert.equal(d.bossLv,10);
  assert.equal(d.bossPlus,4);
  assert(d.afterBossStats.atk>d.beforeBossStats.atk,'Map 1 BOSS weapon attack increased to Lv.10 tier');

  assert.equal(d.rejectRepeat,false,'cannot apply twice');
  assert.equal(d.rejectStarter,false,'rejects starter gear');
  assert.equal(d.rejectShop,false,'rejects shop gear');
  assert.equal(d.rejectMap1Boss,false,'rejects Map 2 Lv.10 BOSS gear');

  assert.equal(d.reloadedBossMark,'wilderness');
  assert.equal(d.reloadedBossLv,10);
  assert.deepEqual(d.reloadedBossStats,d.afterBossStats);

  assert.equal(d.hasTab,true);
  assert.equal(d.hasGuide,true);
  assert.equal(d.hasGoldText,true);
  assert.equal(d.tutTipId,'goddess_blessing','opening blessing tab triggers goddess_blessing tutorial popup');
  assert.equal(d.artKey,'mat_goddess_blessing_wilderness','material art registered');
  assert.equal(fs.existsSync(path.join(root,'data/art/items/mat_goddess_blessing_wilderness.webp')),true,'material art file exists');
});

test('browser published-loader boot initializes all modules cleanly and registers DreamingAbyssSecondsCombat',()=>{
  const vm=require('node:vm');
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  const eager=scripts.filter(m=>!m[1].includes('data-balance-src'));
  const lazy=scripts.filter(m=>m[1].includes('data-balance-src'));
  class Element {
    constructor(id=''){this.id=id;this.style={};this.dataset={};this.innerHTML='';this.textContent='';this.open=false;this.value='';this.children=[];this.attributes={};this.classList={add(){},remove(){},toggle(){},contains(){return false;}};this.content={firstElementChild:new Proxy({innerHTML:''},{get:(target,key)=>target[key]})};}
    get lastElementChild(){return this.children.at(-1)||new Element();}
    querySelector(){return null;}querySelectorAll(){return [];}addEventListener(){}removeEventListener(){}appendChild(x){this.children.push(x);return x;}append(x){this.children.push(x);}remove(){}insertAdjacentHTML(_pos,h){this.innerHTML+=h;}setAttribute(k,v){this.attributes[k]=String(v);}getAttribute(k){return this.attributes[k]??null;}removeAttribute(k){delete this.attributes[k];}hasAttribute(k){return k in this.attributes;}showModal(){this.open=true;}close(){this.open=false;}focus(){}scrollIntoView(){}matches(){return false;}closest(){return null;}getBoundingClientRect(){return {width:1440,height:900,top:0,left:0,bottom:900,right:1440};}
  }
  const elements=new Map(),vals=new Map();
  const node=id=>{if(!elements.has(id))elements.set(id,new Element(id));return elements.get(id);};
  const document={getElementById:node,querySelector:s=>s.startsWith('#')?node(s.slice(1)):null,querySelectorAll:()=>[],createElement:()=>new Element(),addEventListener(){},removeEventListener(){},body:new Element('body'),head:new Element('head'),documentElement:new Element('html'),activeElement:null,readyState:'complete'};
  const ctxObj={console:{log(){},warn(){},error(){}},document,Date,structuredClone,URL,Blob,TextEncoder,TextDecoder,Buffer,atob,btoa,
    localStorage:{getItem:k=>vals.get(k)||null,setItem:(k,v)=>vals.set(k,String(v)),removeItem:k=>vals.delete(k),clear:()=>vals.clear()},
    sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}},location:{href:'http://localhost:3000/',origin:'http://localhost:3000',pathname:'/',hash:'',search:'',reload(){}},navigator:{userAgent:'test'},
    HTMLElement:Element,HTMLDialogElement:Element,HTMLInputElement:Element,HTMLSelectElement:Element,HTMLTextAreaElement:Element,
    MutationObserver:class{observe(){}disconnect(){}takeRecords(){return [];}},ResizeObserver:class{observe(){}disconnect(){}},
    setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},requestAnimationFrame:()=>1,cancelAnimationFrame(){},queueMicrotask:()=>{},
    addEventListener(){},removeEventListener(){},matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}}),getComputedStyle:()=>({lineHeight:'20px',fontSize:'16px',getPropertyValue:()=>''}),
    performance:{now:()=>0},crypto:{randomUUID:()=>'1'},innerWidth:1440,innerHeight:900,scrollX:0,scrollY:0,alert(){},confirm:()=>true,prompt:()=>null};
  ctxObj.window=ctxObj;ctxObj.self=ctxObj;ctxObj.globalThis=ctxObj;
  const ctx=vm.createContext(ctxObj);
  for(const m of eager){
    const src=m[1].match(/\bsrc="([^"]+)"/);if(!src)continue;
    const f=src[1].split('?')[0];if(f.includes('startup-guard')||f.includes('published-loader'))continue;
    vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
  }
  ctx.__EMBERWILD_PUBLISHED_BALANCE=structuredClone(doc);
  ctx.__EMBERWILD_BALANCE_SOURCE=structuredClone(doc);
  ctx.__EMBERWILD_BALANCE_FINAL_APPLY_PENDING=true;
  for(const m of lazy){
    const src=m[1].match(/data-balance-src="([^"]+)"/);
    const f=src[1].split('?')[0];
    vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
  }
  vm.runInContext('try{applyBalanceConfig(globalThis.__EMBERWILD_BALANCE_SOURCE,{persist:false});}finally{globalThis.__EMBERWILD_BALANCE_FINAL_APPLY_PENDING=false;}',ctx,{filename:'final-apply'});
  assert.equal(ctx.DreamingAbyssSecondsCombat?.active,true,'DreamingAbyssSecondsCombat is registered and active');
  assert.equal(ctx.EmberwildSecondsCombat,undefined,'legacy EmberwildSecondsCombat global is retired');
});


