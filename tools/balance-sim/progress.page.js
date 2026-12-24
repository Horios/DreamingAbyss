/* In-page progression run: plays from level 1 to the second boss with real drops and income. Adds SIM.progress. */
SIM.progress = function (c) {
  // {job,weapon,route:'early'|'late',maxH,potions,tal}
  const LV1 = c.P.g1,
    LV10 = c.P.g10,
    ACTS = c.P.acts;
  const log = [];
  let T = 0;
  const SIMF = SIM;
  SIM.build({
    job: c.job,
    level: 1,
    gear: [
      { f: LV1.weapon, plus: 0 },
      { f: 'journey-charm', gems: [0, 0] },
    ],
    potions: 0,
  });
  SIM.setXpFrozen(false);
  // The calendar follows the simulated time (start 20:00 Taipei), so daily drop tiers reset at midnight. T is updated after each
  // stretch and partyClock restarts with it.
  const realNow = Date.now;
  Date.now = () => Math.round(Date.parse('2026-12-22T20:00:00+08:00') + (T + partyClock) * 1000);
  SIM.xpMul = c.xpMul2 || 1;
  if (c.golem)
    Object.assign(
      GAMEPLAY_SETTINGS.monsters.catalog.find((x) => x.id === 'ruin-golem'),
      { attackMultiplier: 1.3, hpMultiplier: 2.5, ...c.golem },
    );
  const h = party.members[0];
  h.gold = 150;
  state.gold = 150;
  state.dust = 12;
  state.ore = 0;
  party.story ??= { version: 1, quests: {}, flags: {}, unlocks: {}, vip: 0, autoBuy: false };
  party.members[0].claimed ??= [];
  party.market = generateMarket();
  // 新手武器：基礎攻擊 +1、+5、附加攻擊 2
  const w0 = findGear(h.equipped.find((id) => findGear(id)?.slot === 0));
  {
    h.equipped[h.equipped.indexOf(w0.id)] = null;
    h.bag.splice(h.bag.indexOf(w0), 1);
    const n = h.bag.length;
    grantStarterPackDirect(c.job, __EMBERWILD_STARTER_PACK.rows(c.job));
    const sw = h.bag.find((g) => g.starterPack || g.slot === 0);
    if (!sw) throw Error('starter');
    sw.__starter = 1;
    h.equipped[0] = sw.id;
  }
  var starterInfo = (() => {
    const g = findGear(h.equipped[0]);
    return [itemForm(g)?.id, g.plus, JSON.stringify(g.affix).slice(0, 120), JSON.stringify(gearStatBreakdown(g).total)];
  })();
  const q = () => {};
  let gold0 = 0,
    market = 0,
    wipes = 0,
    b1 = 0,
    b2 = 0,
    b1T = null,
    b2T = null,
    lvT = {},
    stage = [0, 0],
    tried = '';
  const spent = { gear: 0, market: 0, refresh: 0, potion: 0 };
  const S = () => {
    const s = stats(h),
      b = battleStats(h);
    return s.atk * (1 + s.crit * (s.critDamage - 1)) * (1 + b.speedPct / 100) * Math.sqrt(s.hp * (1 + s.def / 20));
  };
  const doEnh = (g) => {
    if (!canEnhance(g)) return false;
    const c = upgradeMaterials(g);
    state.dust -= c.dust;
    state.ore -= c.ore;
    if (c.ether) state.materials['以太鍛鐵'] -= c.ether;
    if (c.exclusive) state.materials[c.exclusive.material] -= c.exclusive.quantity;
    g.plus = (g.plus || 0) + 1;
    enh++;
    return true;
  };
  let enh = 0;
  const doQuest = (d) => {
    const setMat = (k, n) => (state.materials[k] = (state.materials[k] || 0) - n);
    for (const o of d.objectives)
      if (o.consume) {
        if (o.type === 'material') setMat(o.key, o.quantity);
        else if (o.type === 'potion') SIM.setPotions(Math.max(0, healPotionCount(o.key) - o.quantity));
      }
    const r = d.rewards;
    state.gold += r.gold;
    state.ore += r.ore;
    state.dust += r.dust;
    for (let i = 0; i < r.randomGems; i++) h.gems[EmberwildGemIds.randomKind()]++;
    h.claimed.push(d.id);
  };
  const wear = () => h.equipped.map((id) => findGear(id)).filter(Boolean);
  function tryEquip(g) {
    const pos = gearEquipPositions(g);
    let best = S(),
      bi = -1,
      old = [...h.equipped];
    for (const p of pos) {
      const cur = findGear(old[p]);
      if (cur && itemForm(cur)?.id === 'journey-charm') continue;
      h.equipped = [...old];
      h.equipped[p] = g.id;
      try {
        const v = S();
        if (v > best * 1.005) {
          best = v;
          bi = p;
        }
      } catch (e) {}
    }
    h.equipped = [...old];
    if (bi >= 0) h.equipped[bi] = g.id;
    return bi >= 0;
  }
  function buy(stage, id, cost) {
    if (state.gold < cost) return false;
    const g = SIM.mkGear({ f: id }, c.job);
    state.gold -= cost;
    spent.gear += cost;
    addGear(g);
    return g;
  }
  const PR = { 0: [90, 240], 1: [80, 210], 2: [60, 170], 3: [60, 170] };
  function manage() {
    const bt = party.cleared || b1T !== null;
    const set = bt ? LV10 : LV1,
      tier = bt ? 1 : 0;
    // 掉落裝備與信物
    for (const g of [...h.bag]) {
      if (h.equipped.includes(g.id) || party.members.some((m) => m.tokenId === g.id)) continue;
      if (g.unidentified) g.unidentified = false;
      if (EmberwildTokens.isToken(g)) {
        for (const m of party.members.slice(1)) {
          const cur = findGear(m.tokenId);
          if (!cur || (g.rar || 0) > (cur.rar || 0)) {
            m.tokenId = g.id;
            break;
          }
        }
        continue;
      }
      if (gearWearableJobs(g).includes(c.job)) tryEquip(g);
    }
    // 商店裝
    for (const [k, slot] of [
      ['weapon', 0],
      ['armor', 1],
      ['off', 2],
      ['ring', 3],
    ]) {
      if (k === 'weapon' && !tier) continue;
      const id = set[k];
      if (h.bag.some((g) => itemForm(g)?.id === id)) continue;
      const cost = PR[slot][tier];
      if (state.gold >= cost) {
        const g = buy(tier, id, cost);
        const p = gearEquipPositions(g).find((p) => {
          const cur = findGear(h.equipped[p]);
          return !cur || itemForm(cur)?.id !== 'journey-charm';
        });
        if (k === 'weapon' || !findGear(h.equipped[p])) h.equipped[p] = g.id;
        else tryEquip(g) || (h.equipped[p] = g.id);
      } else break;
    }
    // 強化：先全身 +3，再 +4/+5（荒野套優先）
    const setIds = () => new Set(Object.values(bt ? LV10 : LV1));
    const order = () =>
      [
        ...new Set([
          ...(bt ? wear().filter((g) => itemForm(g)?.id === 'journey-charm' || (g.affix?.length && !g.__starter)) : wear()),
          ...h.bag.filter((g) => !EmberwildTokens.isToken(g) && setIds().has(itemForm(g)?.id)),
        ]),
      ]
        .filter((g) => !g.__starter)
        .sort((a, b) => (a.plus || 0) - (b.plus || 0) || a.slot - b.slot);
    let moved = true,
      n = 0;
    while (moved && n++ < 60) {
      moved = false;
      for (const g of order()) {
        if ((g.plus || 0) >= 5) continue;
        if (!bt && (g.plus || 0) >= 3 && itemForm(g)?.id !== 'journey-charm') continue;
        if (doEnh(g)) {
          moved = true;
          break;
        }
      }
    }
    for (const m of party.members.slice(1)) {
      const t = findGear(m.tokenId);
      while (
        t &&
        bt &&
        wear()
          .filter((g) => !g.__starter)
          .every((g) => (g.plus || 0) >= 3) &&
        (t.plus || 0) < 5 &&
        doEnh(t)
      );
    }
    // 分解未使用裝備
    for (const g of [...h.bag]) {
      if (
        h.equipped.includes(g.id) ||
        party.members.some((m) => m.tokenId === g.id) ||
        EmberwildTokens.isToken(g) ||
        g.locked ||
        g.__starter ||
        setIds().has(itemForm(g)?.id)
      )
        continue;
      try {
        salvage(g.id);
      } catch (e) {
        const i = h.bag.indexOf(g);
        if (i >= 0) h.bag.splice(i, 1);
      }
    }
    // 寶石
    for (const g of wear()) {
      const s = g.skillSockets;
      if (!s) continue;
      for (let i = 0; i < s.count; i++)
        if (s.gems[i] == null) {
          const k = [0, 3, 4, 2, 1].find((k) => h.gems[k] > 0);
          if (k !== undefined) {
            h.gems[k]--;
            s.gems[i] = k;
          }
        }
    }
    // 支線
    for (const d of __EMBERWILD_QUESTS.design().side)
      if (!h.claimed.includes(d.id)) {
        const pn = d.objectives.find((o) => o.type === 'potion');
        if (pn && healPotionCount(pn.key) < pn.quantity && state.gold >= 60) {
          state.gold -= 40;
          SIM.setPotions(healPotionCount(pn.key) + 2);
        }
        if (__EMBERWILD_QUESTS.sideReady(d)) doQuest(d);
      }
    try {
      document.getElementById('modal')?.close();
    } catch (e) {}
    // 市集
    const need = ['weapon', 'armor', 'off', 'ring'].reduce(
      (n, k, i) => n + (h.bag.some((g) => itemForm(g)?.id === set[k]) || (!tier && k === 'weapon') ? 0 : PR[i][tier]),
      0,
    );
    const maxed = wear()
      .filter((g) => !g.__starter)
      .every((g) => (g.plus || 0) >= 5);
    let r = 0;
    while (!maxed && state.gold > need + 300 && r++ < 12) {
      for (const o of party.market.offers)
        if (!o.sold && ['ore', 'dust'].includes(o.kind) && state.gold - o.price >= need) {
          state.gold -= o.price;
          spent.market += o.price;
          state[o.kind] += o.qty;
          o.sold = true;
        }
      const cost = currentRefreshCost();
      if (cost <= 600 && state.gold > need + cost + 300) {
        state.gold -= cost;
        spent.refresh += cost;
        const rc = party.market.refreshCount;
        party.market = generateMarket();
        party.market.refreshCount = rc + 1;
      } else break;
    }
    // 天賦與技能
    const lv = characterLevel(h),
      pl = __EMBERWILD_TEAMS.plan();
    const a = Math.min(10, lv);
    pl.talents = { class: 0, monster: 0, companion: 0, [c.tal || 'class']: a };
    __EMBERWILD_SKILLS.refreshAll();
    const act = lv >= 10 ? ACTS[10] : lv >= 5 ? ACTS[5] : ACTS[1];
    h.skillLoadout.active = h.skillLoadout.active.map((_, i) => act[i] ?? null);
    h.skillLoadout.proc = h.skillLoadout.proc.map((_, i) => [lv >= 10 && c.job === 0 ? 'warrior-unyielding' : 'tutorial_echo'][i] ?? null);
    __EMBERWILD_SKILLS.refreshAll();
  }
  const snap = (t) => {
    const s = stats(h);
    return {
      t: +(t / 3600).toFixed(2),
      lv: characterLevel(h),
      hp: s.hp,
      atk: s.atk,
      def: s.def,
      gold: Math.round(state.gold),
      ore: state.ore,
      dust: state.dust,
      gear: wear().map((g) => (itemForm(g)?.id || g.name) + '+' + (g.plus || 0) + (g.affix?.length ? '*' : '')),
      tok: party.members.slice(1).map((m) => {
        const t = findGear(m.tokenId);
        return t ? t.tokenId + 'q' + t.rar + '+' + (t.plus || 0) : '-';
      }),
    };
  };
  let r = SIM.idle(0, 180);
  T += 180;
  recruitCompanion('irene');
  recruitCompanion('lorne');
  for (const m of party.members) m.autoPotion = c.potions > 0;
  state.gold += 100;
  manage();
  let map = 0,
    day = 0,
    kills = [r.kills, 0],
    last = 1;
  const max = (c.maxH || 30) * 3600;
  const pBuy = () => {
    if (!c.potions) return;
    const need = c.potions - healPotionCount('heal_small'),
      n = Math.max(0, Math.min(need, Math.floor((state.gold - 0) / 20)));
    state.gold -= n * 20;
    spent.potion += n * 20;
    SIM.setPotions(healPotionCount('heal_small') + n);
  };
  let sameTry = 0,
    tries = [0, 0],
    timeMap = [0.05, 0],
    perf = [];
  while (T < max) {
    const lv0 = characterLevel(h);
    const tgt = b1T === null ? 0 : characterLevel(h) < (c.route === 'late' ? 10 : c.route === 'mid' ? 8 : 6) ? 0 : 1;
    map = tgt;
    for (const m of party.members) m.autoPotion = false;
    r = SIM.idle(map, 600);
    T += r.T;
    timeMap[map] += r.T / 3600;
    kills[map] += r.kills;
    wipes += r.wipes;
    perf.push([map, characterLevel(h), r.kph, r.wipes]);
    for (let l = lv0 + 1; l <= characterLevel(h); l++) lvT[l] = +(T / 3600).toFixed(2);
    if (Math.floor(T / 86400) > day) {
      day = Math.floor(T / 86400);
      party.market.refreshCount = 0;
    }
    manage();
    const e = bossProgressOf(map),
      done = map ? b2T : b1T;
    if (e.charges > 0 && done === null) {
      const key = map + '|' + S().toFixed(0);
      if (key !== tried) {
        tried = key;
        sameTry = 0;
      }
      if (sameTry < 3) {
        sameTry++;
        const ch = e.charges,
          pg = e.progress;
        pBuy();
        for (const m of party.members) m.autoPotion = c.potions > 0;
        const b = SIM.boss(map, 1, { max: 400, keep: true });
        tries[map]++;
        const bt = b.time || b.lose;
        T += bt;
        party.bossProgress[worldMapConfig(map).id] = { progress: pg, charges: ch };
        if (b.win) {
          log.push({ boss: map + 1, tries: tries[map], sec: bt, surv: b.surv, ...snap(T) });
          if (map === 0) {
            b1T = T;
            recordMapClear(0);
            h.gold += 0;
            state.materials['古木年輪'] = (state.materials['古木年輪'] || 0) + 1;
            manage();
          } else {
            b2T = T;
            break;
          }
        } else if (tries[map] <= 2 || tries[map] % 5 === 0) log.push({ fail: map + 1, tries: tries[map], left: b.bossLeft, ...snap(T) });
      }
    }
  }
  SIM.setXpFrozen(true);
  Date.now = realNow;
  return {
    T: T / 3600,
    b1: b1T && +(b1T / 3600).toFixed(2),
    b2: b2T && +(b2T / 3600).toFixed(2),
    tries,
    kills,
    wipes,
    timeMap: timeMap.map((x) => +x.toFixed(2)),
    lvT,
    spent,
    log,
    end: snap(T),
    claimed: h.claimed,
    enh,
    starterInfo,
    perf,
  };
};
