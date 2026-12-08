/* Four-stage progression gating, character-level milestones, and visual decluttering helpers. */
(() => {
  'use strict';

  const getParty = () => (typeof party !== 'undefined' ? party : globalThis.party);
  const getState = () => (typeof state !== 'undefined' ? state : globalThis.state);
  const getSettings = () => (typeof GAMEPLAY_SETTINGS !== 'undefined' ? GAMEPLAY_SETTINGS : globalThis.GAMEPLAY_SETTINGS);

  function isUniqueSkillGear(g) {
    if (!g || typeof g !== 'object') return false;
    if (globalThis.EmberwildTokens?.isToken?.(g)) return false;
    return !!(g.skillId || Number(g.formJob) === 4 || g.boss !== undefined);
  }

  function characterLevel(h) {
    const hero = h || (typeof playerHero === 'function' ? playerHero() : getState());
    if (!hero) return 1;
    if (typeof globalThis.characterLevel === 'function') return Math.max(1, Number(globalThis.characterLevel(hero)) || 1);
    return Math.max(1, Number(hero.lv) || 1);
  }

  function characterLevelProgress(h) {
    const hero = h || (typeof playerHero === 'function' ? playerHero() : getState());
    if (!hero) return { level: 1, maxLevel: 10, current: 0, next: 120, capped: false, pct: 0 };
    const xp = typeof characterXp === 'function' ? characterXp(hero) : 0;
    const p = globalThis.__EMBERWILD_CHARACTER_LEVEL?.levelProgress?.(xp) || { level: 1, max: 10, current: 0, next: 120 };
    const maxLevel = Math.max(1, Number(p.max ?? 10));
    const level = Math.min(maxLevel, Math.max(1, Number(p.level) || 1));
    const capped = p.level >= p.max || level >= maxLevel;
    const next = capped ? 1 : Math.max(1, Number(p.next) || 1);
    const current = capped ? 1 : Math.min(next, Math.max(0, Number(p.current) || 0));
    return {
      level,
      maxLevel,
      current: Math.floor(p.current || 0),
      next: Math.floor(p.next || 0),
      capped,
      pct: Math.max(0, Math.min(100, (current / next) * 100))
    };
  }

  function equipmentSkillSlotCap(h) {
    const lv = characterLevel(h);
    if (lv >= 20) return 3;
    if (lv >= 10) return 2;
    return 1;
  }

  function allOwnedGear(p = getParty()) {
    const bag = p?.sharedGear?.items || p?.members?.[0]?.bag || getState()?.bag || [];
    return Array.isArray(bag) ? bag : [];
  }

  function hasAnyBossCharge(p = getParty()) {
    const bp = p?.bossProgress;
    if (!bp || typeof bp !== 'object') return false;
    return Object.values(bp).some(entry => (Number(entry?.charges) || 0) >= 1);
  }

  function hasClearedMap1(p = getParty()) {
    if (!p) return false;
    const clears = p.mapClears || {};
    const firstMapId = getSettings()?.maps?.catalog?.[0]?.id || 'map0';
    if (clears[firstMapId] || clears.map0) return true;
    const maxMap = Math.max(
      Number(p.map) || 0,
      Number(p.unlockedMap) || 0,
      Number(p.members?.[0]?.unlocked) || 0
    );
    return maxMap >= 1;
  }

  function hasAnyGem(p = getParty()) {
    const h = p?.members?.[0] || getState();
    if (Array.isArray(h?.gems) && h.gems.some(n => Number(n) > 0)) return true;
    if (allOwnedGear(p).some(g => Array.isArray(g?.skillSockets?.gems) && g.skillSockets.gems.some(x => x !== null && x !== undefined))) {
      return true;
    }
    return false;
  }

  function hasAnyUniqueGearOrExtracted(p = getParty()) {
    const items = allOwnedGear(p);
    return items.some(g => isUniqueSkillGear(g) || (globalThis.EmberwildTokens?.isToken?.(g) && !!g.extractedSkillId));
  }

  function status(p = getParty()) {
    const clearedMap1 = hasClearedMap1(p);
    const stage1 = true;
    const stage2 = clearedMap1 || hasAnyUniqueGearOrExtracted(p) || hasAnyBossCharge(p);
    const stage3 = clearedMap1;
    const lv = characterLevel(p?.members?.[0]);
    const totalKills = Number(p?.members?.[0]?.totalKills || getState()?.totalKills || 0);
    const inMap2Plus = (Number(p?.map) || 0) >= 1 || clearedMap1;
    const stage4 = hasAnyGem(p) || (inMap2Plus && (lv >= 10 || totalKills >= 200));
    const currentStage = stage4 ? 4 : stage3 ? 3 : stage2 ? 2 : 1;
    return {
      stage1,
      stage2,
      stage3,
      stage4,
      currentStage,
      clearedMap1
    };
  }

  const FEATURE_RULES = {
    gearSkillSlot: {
      stage: 2,
      title: '裝備技能格切換',
      requirement: '獲得第一件怪物專屬裝備或累積滿 1 次 BOSS 挑戰進度解鎖'
    },
    tokenExtraction: {
      stage: 2,
      title: '夥伴信物萃取',
      requirement: '獲得第一件怪物專屬裝備或累積滿 1 次 BOSS 挑戰進度解鎖'
    },
    enhance: {
      stage: 3,
      title: '裝備強化（上限 +5）',
      requirement: '通關地圖一 BOSS 或開啟第二張地圖後解鎖'
    },
    bossCraft: {
      stage: 3,
      title: 'BOSS 素材鍛造',
      requirement: '通關地圖一 BOSS 或開啟第二張地圖後解鎖'
    },
    wishingLake: {
      stage: 3,
      title: '許願湖',
      requirement: '通關地圖一 BOSS 後解鎖'
    },
    reforge: {
      stage: 4,
      title: '單條屬性洗鍊',
      requirement: '進入地圖二且人物達 Lv.10，或獲得第一顆寶石後解鎖'
    },
    socket: {
      stage: 4,
      title: '寶石鑲嵌',
      requirement: '進入地圖二且人物達 Lv.10，或獲得第一顆寶石後解鎖'
    }
  };

  function isUnlocked(feature, p = getParty()) {
    const rule = FEATURE_RULES[feature];
    if (!rule) return true;
    if (feature === 'wishingLake' && p?.wishingLake?.unlocked) return true;
    const s = status(p);
    return !!s['stage' + rule.stage];
  }

  function requirementText(feature) {
    return FEATURE_RULES[feature]?.requirement || '隨冒險進度解鎖';
  }

  function lockIconSVG(size = 14) {
    if (globalThis.__EMBERWILD_SKILL_ICONS?.svgFor) {
      return globalThis.__EMBERWILD_SKILL_ICONS.svgFor('lucide:lock', [], { size });
    }
    return '<span aria-hidden="true">🔒</span>';
  }

  function lockBadgeHTML(feature, { compact = false } = {}) {
    const req = requirementText(feature);
    const safe = typeof esc === 'function' ? esc(req) : req;
    return `<span class="stage-lock-badge ${compact ? 'is-compact' : ''}" data-stage-lock="${feature}">${lockIconSVG(compact ? 12 : 14)}<span>${safe}</span></span>`;
  }

  function hasMaterialsFor(action, g) {
    const h = typeof playerHero === 'function' ? playerHero() : getState();
    if (!h) return false;
    const dust = typeof materialCount === 'function' ? materialCount('粉塵') : Number(h.dust) || 0;
    const ore = typeof materialCount === 'function' ? materialCount('鍛鐵') : Number(h.ore) || 0;
    const gold = Number(h.gold) || 0;
    const gemsCount = Array.isArray(h.gems) ? h.gems.reduce((sum, n) => sum + Math.max(0, Number(n) || 0), 0) : 0;

    if (action === 'enhance') {
      if (!g) return dust > 0 || ore > 0;
      if (typeof canEnhance === 'function' && !canEnhance(g)) return false;
      const mat = typeof upgradeMaterials === 'function' ? upgradeMaterials(g) : { dust: 1, ore: 0 };
      const costGold = typeof upgradeCost === 'function' ? upgradeCost(g) : 0;
      const enoughDust = (mat.dust || 0) <= dust;
      const enoughOre = (mat.ore || 0) <= ore;
      const enoughEther = !mat.etherIron || (typeof materialCount === 'function' ? materialCount('以太鍛鐵') : 0) >= mat.etherIron;
      return enoughDust && enoughOre && enoughEther && gold >= costGold;
    }
    if (action === 'reforge') {
      if (!g) return dust > 0;
      const c = typeof rerollCostFor === 'function' ? rerollCostFor(g) : { dust: 1, gold: 0 };
      return dust >= (c.dust || 0) && gold >= (c.gold || 0);
    }
    if (action === 'socket') {
      const hasSocketed = Array.isArray(g?.skillSockets?.gems) && g.skillSockets.gems.some(x => x !== null && x !== undefined);
      return gemsCount > 0 || hasSocketed;
    }
    if (action === 'extract') {
      if (!g || !isUniqueSkillGear(g)) return false;
      const tokens = allOwnedGear().filter(item => globalThis.EmberwildTokens?.isToken?.(item));
      return tokens.length > 0;
    }
    return true;
  }

  function isSkillExtractedToToken(skillId, p = getParty()) {
    if (!skillId) return false;
    return allOwnedGear(p).some(item => globalThis.EmberwildTokens?.isToken?.(item) && item.extractedSkillId === skillId);
  }

  globalThis.EmberwildStages = Object.freeze({
    FEATURE_RULES,
    status,
    isUnlocked,
    requirementText,
    lockBadgeHTML,
    lockIconSVG,
    isUniqueSkillGear,
    characterLevel,
    characterLevelProgress,
    equipmentSkillSlotCap,
    hasMaterialsFor,
    isSkillExtractedToToken
  });
})();
