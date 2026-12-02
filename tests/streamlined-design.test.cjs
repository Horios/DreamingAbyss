const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadRuntime } = require('./headless-runtime.cjs');

const root = path.resolve(__dirname, '..');
const json = (r, code) => JSON.parse(r.run(`JSON.stringify(${code})`));

test('streamlined design: all 5 sections work end-to-end with zero runtime errors', () => {
  const r = loadRuntime(root);
  r.run('selectSaveSlot(1);start(0);closeModal();');

  // --- Section 1: 4-tab navigation, Town Hub & Battlefield Stats Modal ---
  const navGroups = json(r, 'EmberwildNavigation.design.groups.map(g=>({id:g.id,label:g.label,pages:g.pages}))');
  assert.deepEqual(
    navGroups.map(g => g.id),
    ['explore', 'team', 'town', 'codex'],
    'top navigation should have exactly 4 primary groups'
  );
  assert.deepEqual(
    navGroups.map(g => g.label),
    ['探索', '整備', '城鎮', '圖鑑']
  );

  // Stage 1 initial state: Stage 2, 3, 4 locked
  const s1 = json(r, 'EmberwildStages.status()');
  assert.equal(s1.currentStage, 1);
  assert.equal(s1.stage1, true);
  assert.equal(s1.stage2, false);
  assert.equal(s1.stage3, false);
  assert.equal(s1.stage4, false);

  // Town Hub shows unified cards, single names, and puts locked features at the end
  const townHtml = r.run('townView()');
  assert.match(townHtml, /素材製作/);
  assert.match(townHtml, /BOSS 素材鍛造/);
  assert.match(townHtml, /許願湖/);
  assert.match(townHtml, /城鎮商店/);
  assert.match(townHtml, /冒險信箱/);
  assert.match(townHtml, /data-stage-lock="bossCraft"/);
  assert.match(townHtml, /data-stage-lock="wishingLake"/);
  const townOrder = [...townHtml.matchAll(/data-town-card="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(townOrder, ['materials', 'shop', 'mailbox', 'boss', 'wishingLake'], 'locked Town Hub features must appear after unlocked ones');

  // Battlefield hides inline contribution panel and moves statistics into top-right button modal
  const bHtml = r.run('battleView()');
  assert.match(bHtml, /openBattleStatisticsModal\(\)/);
  assert.match(bHtml, /戰鬥統計/);
  assert.equal(r.run('combatContributionPanel()'), '');
  assert.equal(r.run('openBattleStatisticsModal()'), true);
  const statsModalHtml = r.run('$("modal").innerHTML');
  assert.match(statsModalHtml, /戰鬥統計/);
  r.run('closeModal();');

  // --- Section 2: Character Level, Minimalist Native Skills, Equipment Skill Slot Cap, Zero-Penalty BOSS ---
  const classInitCounts = json(r, '__EMBERWILD_SKILLS.system().classRules.map(c=>({init:c.initial.length,adv:c.advanced.length}))');
  assert.deepEqual(classInitCounts, [
    { init: 2, adv: 0 },
    { init: 2, adv: 0 },
    { init: 2, adv: 0 },
    { init: 2, adv: 0 }
  ], 'each protagonist class should keep exactly 2 iconic native skills and 0 advanced skills');

  // Character Level UI replaces Mastery
  const charGrowthHtml = r.run('characterView()');
  assert.match(charGrowthHtml, /人物等級與裝備構築上限/);
  assert.match(charGrowthHtml, /Lv\.1 → 裝備技能格 1 格/);
  assert.match(charGrowthHtml, /Lv\.10 → 裝備技能格 2 格/);
  assert.match(charGrowthHtml, /Lv\.20 → 裝備技能格 3 格/);

  // Equipment skill slot cap: Lv1 -> 1, Lv10 -> 2, Lv20 -> 3
  assert.equal(r.run('EmberwildStages.characterLevel(playerHero())'), 1);
  assert.equal(r.run('EmberwildStages.equipmentSkillSlotCap(playerHero())'), 1);

  // Add two unique skill gears (gel-charm & vine-staff) and equip them
  r.run(`
    const g1 = gear(1, 3, 1, 0);
    g1.formJob = 4; g1.form = 2; g1.skillId = 'gel-recovery';
    const g2 = gear(1, 0, 1, 0);
    g2.formJob = 4; g2.form = 0; g2.skillId = 'living-core-renewal';
    addGear(g1); addGear(g2);
    globalThis.__u1 = g1; globalThis.__u2 = g2;
  `);

  // Auto-lock protection on monster unique skill gear
  assert.equal(r.run('__u1.locked'), true, 'unique skill gear should be auto-locked on drop');
  assert.equal(r.run('__u2.locked'), true, 'unique skill gear should be auto-locked on drop');

  // Stage 2 unlocked once player holds unique skill gear
  const s2 = json(r, 'EmberwildStages.status()');
  assert.equal(s2.stage2, true);
  assert.equal(s2.stage3, false);

  // Equip both unique gears on protagonist; Lv.1 cap allows only 1 active equipment skill slot
  r.run(`(()=>{
    const h = playerHero();
    h.equipped[3] = __u1.id;
    h.equipped[0] = __u2.id;
    __EMBERWILD_SKILLS.refreshAll();
  })()`);
  assert.equal(r.run('__EMBERWILD_SKILLS.gearSkillSlots(playerHero()).length'), 1);
  assert.equal(r.run('toggleGearSkillSlot("gel-recovery")'), false, 'cannot activate 2nd gear skill at Lv.1');

  // Advance protagonist to Lv.10 -> cap becomes 2
  r.run(`(()=>{
    const h = playerHero();
    let xp = 0;
    for (let i = 0; i < 9; i++) xp += __EMBERWILD_MASTERY.masteryStepCost(i);
    __EMBERWILD_MASTERY.gainMastery(h, 'sword', xp);
    __EMBERWILD_SKILLS.refreshAll();
  })()`);
  assert.equal(r.run('EmberwildStages.characterLevel(playerHero())'), 10);
  assert.equal(r.run('EmberwildStages.equipmentSkillSlotCap(playerHero())'), 2);
  assert.equal(r.run('__EMBERWILD_SKILLS.gearSkillSlots(playerHero()).length'), 2);
  assert.equal(r.run('toggleGearSkillSlot("gel-recovery")'), true, 'can unequip 2nd gear skill at Lv.10');
  assert.equal(r.run('__EMBERWILD_SKILLS.gearSkillSlots(playerHero()).length'), 1);
  assert.equal(r.run('toggleGearSkillSlot("gel-recovery")'), true, 'can re-equip 2nd gear skill at Lv.10');
  assert.equal(r.run('__EMBERWILD_SKILLS.gearSkillSlots(playerHero()).length'), 2);

  // Zero-penalty BOSS challenge: start does NOT deduct, retreat does NOT deduct, victory deducts 1
  r.run(`(()=>{
    const bp = bossProgressEntry(0);
    bp.charges = 2;
    party.map = 0;
  })()`);
  r.run('startBossChallenge()');
  assert.equal(r.run('party.bossChallenge.active'), true);
  assert.equal(r.run('bossProgressEntry(0).charges'), 2, 'starting boss fight must not deduct charge');
  r.run('leaveBossChallenge();');
  assert.equal(r.run('party.bossChallenge'), null);
  assert.equal(r.run('bossProgressEntry(0).charges'), 2, 'retreating from boss fight must not deduct charge');
  assert.equal(r.run('setBossDefeatAction("retry")'), true);
  assert.equal(r.run('party.bossDefeatAction'), 'retry');
  r.run('setExplorationCategory("boss");');
  const bossBattleHtml = r.run('battleView()');
  assert.match(bossBattleHtml, /戰敗時（不消耗次數）/);
  assert.match(bossBattleHtml, /自動退回一般探索/);
  assert.match(bossBattleHtml, /自動重試 BOSS/);
  r.run('setExplorationCategory("explore");');
  assert.equal(r.run('setBossDefeatAction("explore")'), true);

  // Victory deducts 1 charge and unlocks Stage 3 (Map 1 cleared)
  r.run(`(()=>{
    startBossChallenge();
    EmberwildBossEncounter.complete();
  })()`);
  assert.equal(r.run('bossProgressEntry(0).charges'), 1, 'defeating boss deducts exactly 1 charge');

  // --- Section 3: Bestiary Build Guide & Companion Token Extraction Badges ---
  const bestiaryBefore = r.run('bestiaryView()');
  assert.match(bestiaryBefore, /凝膠復原/);
  assert.match(bestiaryBefore, /未萃取/);

  // Create a companion token and extract gel-recovery onto it
  r.run(`(()=>{
    const tk = createCompanionToken(exportableBalance().companionTokens.catalog[0].id);
    addGear(tk);
    globalThis.__tk = tk;
    const origConfirm = confirm;
    confirm = () => true;
    const h = playerHero();
    h.equipped[3] = null;
    extractSkillToToken(__u1.id, tk.id);
    confirm = origConfirm;
  })()`);
  assert.equal(r.run('EmberwildStages.isSkillExtractedToToken("gel-recovery")'), true);
  const bestiaryAfter = r.run('bestiaryView()');
  assert.match(bestiaryAfter, /已萃取至夥伴信物/);

  // --- Section 4: Background Auto-Dismantle Protects Unique Skill Gear ---
  r.run(`(()=>{
    state.dust = 0;
    state.gold = 0;
    const ord = gear(1, 1, 0, 0);
    ord.locked = false;
    delete ord.skillId;
    ord.formJob = 0;
    state.bag.push(ord);
    globalThis.__ord = ord;
    globalThis.__sweepRes = __EMBERWILD_AUTO_DISMANTLE.sweepLowTierOrdinary({ maxQuality: 0 });
  })()`);
  const sweep = json(r, '__sweepRes');
  assert.ok(sweep.count >= 1, 'ordinary low-tier gear should be auto-dismantled');
  assert.ok(sweep.dust > 0 && sweep.gold > 0, 'auto-dismantle should grant dust and gold');
  assert.equal(r.run('state.bag.some(x => x.id === __u2.id)'), true, 'unique skill gear must remain protected');
  assert.equal(r.run('state.bag.some(x => x.id === __ord.id)'), false, 'ordinary gear should be removed');

  // --- Section 5: Single-Affix Reforge, +5 Enhance Cap, Unified Gear Modal & Stage 4 ---
  assert.equal(r.run('GAMEPLAY_SETTINGS.equipment.enhance.maxLevel'), 5, 'enhance cap must be +5');
  assert.equal(r.run('GAME_BALANCE.affixes.rerollCost.dustPerRoll'), 20);
  assert.equal(r.run('GAME_BALANCE.affixes.rerollCost.goldPerTier'), 120);
  assert.equal(r.run('rollAffixes(gear(1,0,1,0)).length'), 1, 'every rolled gear should have exactly 1 reforgeable affix');

  // Unlock Stage 3 & Stage 4 via Map 1 clear + gem
  r.run('party.mapClears.map0 = 1; state.gems[0] = 1; state.dust = 0; state.ore = 0; state.gold = 0;');
  const s4 = json(r, 'EmberwildStages.status()');
  assert.equal(s4.stage3, true);
  assert.equal(s4.stage4, true);

  // Unified Gear Modal opens and renders muted drawers when materials are 0, then lit when materials exist
  assert.equal(r.run('openUnifiedGearModal(__u2.id)'), true);
  const modalZeroMat = r.run('$("modal").innerHTML');
  assert.match(modalZeroMat, /gear-op-drawer is-muted/);
  assert.match(modalZeroMat, /裝備強化（\+0 \/ \+5）/);
  assert.match(modalZeroMat, /單條屬性洗鍊/);
  assert.match(modalZeroMat, /夥伴信物萃取（跨職業）/);

  r.run('state.dust = 200; state.ore = 200; state.gold = 50000; openUnifiedGearModal(__u2.id);');
  const modalReady = r.run('$("modal").innerHTML');
  assert.match(modalReady, /gear-op-drawer is-ready/);

  assert.deepEqual(r.errors, [], 'no runtime errors across entire streamlined workflow');
});

test('UI button allocation: every feature has a single entry point with zero duplicates', () => {
  const r = loadRuntime(root);
  r.run(`
    selectSaveSlot(1); start(0); closeModal();
    party.mapClears.map0 = 1;
    state.gems[0] = 2;
    state.gold = 9999;
    state.potions = 5;
    const tk = createCompanionToken(exportableBalance().companionTokens.catalog[0].id);
    addGear(tk);
    const g1 = gear(1, 0, 1, 0);
    addGear(g1);
    playerHero().equipped[0] = g1.id;
    render();
  `);

  // 1. Header utility bar has strictly 4 unique global tools and NO mailbox
  const utilHtml = r.run('$("utilityNavigation").innerHTML');
  assert.match(utilHtml, /utilityButton-achievements/);
  assert.match(utilHtml, /utilityButton-options/);
  assert.match(utilHtml, /utilityButton-save/);
  assert.match(utilHtml, /utilityButton-guide/);
  assert.doesNotMatch(utilHtml, /utilityButton-mailbox/, 'mailbox must not be duplicated in top header');

  // 2. Town Hub owns the sole mailbox entry, sole shop entry, sole crafting entries, and strips redundant inner crafting tabs
  const townHubHtml = r.run('(setTab("town"), openTownHub(""), townView())');
  assert.match(townHubHtml, /openUtilityPanel\('mailbox'\)/);
  assert.match(townHubHtml, /openTownHub\('shop'\)/);
  const townMaterialsHtml = r.run('(openTownHub("materials"), townView())');
  assert.doesNotMatch(townMaterialsHtml, /setCraftingSection\(/, 'inner crafting section tabs must not duplicate Town Hub cards');
  const townShopHtml = r.run('(openTownHub("shop"), townView())');
  assert.doesNotMatch(townShopHtml, /showTestCodes\(/, 'redeem code button must not be duplicated in shop');

  // 3. Battlefield removes duplicate difficulty-panel, combat guide button, and inline auto-heal panel
  const battleHtml = r.run('(setTab("battle"), battleView())');
  assert.match(battleHtml, /openBattleStatisticsModal\(\)/);
  assert.match(battleHtml, /openAdventureConfig\(\)/);
  assert.doesNotMatch(battleHtml, /class="panel difficulty-panel"/);
  assert.doesNotMatch(battleHtml, /class="panel heal-auto-panel"/);
  assert.doesNotMatch(battleHtml, /openHealingSettings\(\)/, 'auto-heal config belongs inside Adventure Config modal only');
  assert.doesNotMatch(battleHtml, /class="pace-controls"/, 'duplicate pace-controls combat guide button must be removed');

  // 4. Adventure Config modal holds the sole auto-heal settings button and NO duplicate buy/drink potion buttons
  const advHtml = r.run('(openAdventureConfig(), $("modal").innerHTML)');
  assert.match(advHtml, /openHealingSettings\(\)/);
  assert.doesNotMatch(advHtml, /buyPotion\(/, 'potion purchasing belongs in Town Shop only');
  assert.doesNotMatch(advHtml, /onclick="potion\(\)"/, 'manual drink button removed from Adventure Config');
  r.run('closeModal();');

  // 5. Team & Gear subtabs have zero duplicate cross-tab jumps or legacy moveToWorkshop buttons
  const rosterHtml = r.run('(setTab("roster"), rosterView())');
  assert.doesNotMatch(rosterHtml, /setTab\('partnerRoster'\)/);
  const partnerHtml = r.run('(setTab("partnerRoster"), partnerRosterView())');
  assert.doesNotMatch(partnerHtml, /setTab\('roster'\)/);
  const wornHtml = r.run('(setTab("worn"), wornEquipmentView())');
  assert.doesNotMatch(wornHtml, /moveToWorkshop\(/);
  assert.doesNotMatch(wornHtml, /setTab\('skills'\)/);
  const skillsHtml = r.run('(setTab("skills"), setSkillPage("loadout"), skillsView())');
  assert.doesNotMatch(skillsHtml, /data-skill-page="growth"/, 'character growth belongs exclusively in 角色能力 subtab');

  // 6. Inventory sub-categories have zero duplicate auto-heal / skill-socket / moveToWorkshop jumps
  const invGemsHtml = r.run('(setTab("equipment"), setInventoryCategory("gems"), equipmentView())');
  assert.doesNotMatch(invGemsHtml, /前往技能鑲嵌/);
  const invItemsHtml = r.run('(setInventoryCategory("items"), equipmentView())');
  assert.doesNotMatch(invItemsHtml, /自動喝水設定/);
  const invEquipHtml = r.run('(setInventoryCategory("equipment"), equipmentView())');
  assert.doesNotMatch(invEquipHtml, /moveToWorkshop\(/);

  // 7. Options: Save tab has NO duplicate manual save button; Other tab holds the sole redeem code entry
  const optSaveHtml = r.run('(setTab("options"), setOptionsTab("save"), optionsView())');
  assert.doesNotMatch(optSaveHtml, /save\(true\)/, 'manual save button belongs in top header only');
  const optOtherHtml = r.run('(setOptionsTab("other"), optionsView())');
  assert.match(optOtherHtml, /showTestCodes\(\)/);

  // 8. All primary nav and subtab labels use clean single names (no slash compounds)
  const navLabels = json(r, 'EmberwildNavigation.design.groups.flatMap(g=>[g.label,...g.pages.map(p=>p.label)])');
  assert.ok(navLabels.every(label => !/[\/／]/.test(label)), 'navigation buttons should not use compound slash names: ' + navLabels.join(', '));
  assert.doesNotMatch(invEquipHtml, /強化／洗鍊/, 'gear modal action button should use a single concise name');
  assert.match(invEquipHtml, /裝備改造/);

  // 9. Active team plan is highlighted with ★ star marker and active badge
  assert.match(rosterHtml, /team-plan-card current"[^>]*data-team-plan-active="true"/);
  assert.match(rosterHtml, /team-plan-star[^>]*>★<\/span>/);
  assert.match(rosterHtml, /team-plan-active-badge">使用中<\/span>/);

  assert.deepEqual(r.errors, [], 'no runtime errors during full UI button audit');
});

