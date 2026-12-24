/* In-page driver: builds a party in the real game and steps the real combat engine. Exposes window.SIM. */
window.SIM = (() => {
  const COMP = { irene: 'irene', lorne: 'lorne' };
  const formRef = (id) => {
    for (const [j, sl] of ITEM_FORMS.entries())
      for (const [s, fs] of sl.entries()) for (const [i, f] of fs.entries()) if (f.id === id) return { job: j, slot: s, index: i, form: f };
    return null;
  };
  const shopEntry = (id) => {
    for (const s of __EMBERWILD_SHOP_SETTINGS.equipmentStages) for (const e of s.entries) if (e.formId === id) return { stage: s.id, entry: e.id };
    return null;
  };
  let quiet = false,
    real = {},
    cnt = null,
    xpFrozen = true;
  const realNow = Date.now.bind(Date);
  let vBase = realNow(),
    vClock = 0;
  Date.now = () => (quiet ? vBase + Math.round(((party?.partyClock ?? 0) || (typeof partyClock === 'number' ? partyClock : 0)) * 1000) : realNow());
  const quietOn = () => {
    if (quiet) return;
    real = { render: window.render, save: window.save, note: window.note, toast: window.toast };
    window.render = () => {};
    window.save = () => true;
    window.toast = () => {};
    window.note = function (t) {
      if (cnt && t === '全隊戰敗，生命已回滿。') cnt.wipe = (cnt.wipe || 0) + 1;
      if (cnt && typeof t === 'string') {
        if (cnt.log && cnt.log.length < cnt.logMax) cnt.log.push(partyClock.toFixed(1) + ' ' + t);
      }
    };
    vBase = Math.max(vBase, realNow()) + 1e6;
    quiet = true;
  };
  const quietOff = () => {
    if (!quiet) return;
    quiet = false;
    Object.assign(window, real);
  };
  const lvApi = () => __EMBERWILD_CHARACTER_LEVEL;
  const tg = __EMBERWILD_TEAM_GAIN,
    cg = __EMBERWILD_COMPANION_XP_GAIN;
  __EMBERWILD_TEAM_GAIN = function (h, n) {
    if (cnt && h === party.members[0]) cnt.xp += n;
    if (xpFrozen) return;
    if (SIM.xpMul > 1 && party.map === 1) arguments[1] = n * SIM.xpMul;
    return tg.apply(this, arguments);
  };
  __EMBERWILD_COMPANION_XP_GAIN = function (h, n) {
    if (xpFrozen) return 0;
    if (SIM.xpMul > 1 && party.map === 1) arguments[1] = n * SIM.xpMul;
    return cg.apply(this, arguments);
  };
  const cacheOn = () => {
      globalThis.__EMBERWILD_OFFLINE_RULE_CACHE = {};
    },
    cacheOff = () => {
      delete globalThis.__EMBERWILD_OFFLINE_RULE_CACHE;
    };
  function mkGear(spec, job) {
    const o = typeof spec === 'string' ? { f: spec } : spec;
    let g;
    if (o.boss !== undefined) {
      g = bossGear(o.boss, job, o.mode || 0);
      if (o.name) {
        let n = 0;
        while (!g.name.includes(o.name) && n++ < 200) g = bossGear(o.boss, job, o.mode || 0);
      }
    } else {
      const sh = shopEntry(o.f);
      if (sh) {
        g = createEquipmentShopGear(sh.stage, sh.entry);
        if (!g) throw Error('shop ' + o.f);
      } else {
        const r = formRef(o.f);
        if (!r) throw Error('form ' + o.f);
        g = gear(r.slot, 0, job);
        g.formJob = r.job;
        g.form = r.index;
        g.affix = [];
        g.equipmentLevel = o.lv || (r.form.equipmentLevel ?? 1);
        if (r.form.weaponType) g.weaponType = r.form.weaponType;
        g.name = gearName(g);
        const rule = (__EMBERWILD_SKILLS.system().equipment.formRules || []).find((x) => x.formId === o.f);
        if (rule?.skillId && o.skill !== false) g.skillId = rule.skillId;
        if (o.f === 'journey-charm' && o.skill !== false) g.skillId = 'tutorial_echo';
      }
    }
    g.plus = o.plus || 0;
    const gems = o.gems || [];
    g.skillSockets = { version: g.skillSockets?.version ?? 2, count: Math.max(gems.length, o.sockets || 0), gems: [...gems] };
    if (o.sockets > gems.length) while (g.skillSockets.gems.length < o.sockets) g.skillSockets.gems.push(null);
    if (o.affix !== 'random') g.affix = o.affix || [];
    try {
      gearStatBreakdown(g);
    } catch (e) {}
    return g;
  }
  function build(c) {
    quietOn();
    cacheOff();
    globalThis.__EMBERWILD_OFFLINE_SILENT = false;
    running = false;
    if (party) {
      party.bossChallenge = null;
      resetEncounter();
    }
    if (!party || state?.job === undefined || true) {
      start(c.job);
    }
    const h = party.members[0];
    h.bag.length = 0;
    party.sharedGear && (party.sharedGear.items.length = 0);
    h.equipped = Array(5).fill(null);

    if ((c.clears ?? 0) >= 1) recordMapClear(0);
    if ((c.clears ?? 0) >= 2) recordMapClear(1);
    if ((c.clears ?? 0) >= 1 && party.achievements) {
      party.achievements.bossKills ??= {};
    }
    for (const id of ['irene', 'lorne'])
      if (c.comps?.[id]) {
        const r = recruitCompanion(id);
      }
    for (const m of party.members) setCharacterLevel(c.level, m);
    const spec = c.gear || [];
    const ids = [];
    for (const s of spec) {
      if (!s) continue;
      const g = mkGear(s, c.job);
      addGear(g);
      const pos = gearEquipPositions(g).find((p) => !h.equipped[p]);
      if (!gearWearableJobs(g).includes(c.job)) throw Error('cannot wear ' + (s.f || s));
      if (pos === undefined) throw Error('no pos ' + (s.f || s));
      h.equipped[pos] = g.id;
      ids.push(g.id);
    }
    const plan = __EMBERWILD_TEAMS.plan();
    plan.talents = { class: 0, monster: 0, companion: 0, ...(c.talents || {}) };
    const need = plan.talents.class + plan.talents.monster + plan.talents.companion;
    if (need > c.level) throw Error('talents>level');
    for (const id of ['irene', 'lorne']) {
      const t = c.comps?.[id];
      if (!t || !t.token) continue;
      const tk = createCompanionToken(t.token, t.q || 0);
      tk.plus = t.plus || 0;
      if (t.extract) tk.extractedSkillId = t.extract;
      if (t.gem !== undefined) tk.talentGem = t.gem;
      addGear(tk);
      const m = party.members.find((x) => x.companionId === id);
      if (!m || !EmberwildTokens.canEquip(tk, m)) throw Error('token');
      m.tokenId = tk.id;
    }
    if (c.gearSkills) {
      h.gearSkillSlots = c.gearSkills;
      h.gearSkillSlotsManual = true;
    }
    __EMBERWILD_SKILLS.refreshAll();
    if (c.skills) {
      const cap = { active: h.skillLoadout.active.length, proc: h.skillLoadout.proc.length };
      for (const k of ['active', 'proc']) if (c.skills[k]) h.skillLoadout[k] = Array.from({ length: cap[k] }, (_, i) => c.skills[k][i] ?? null);
    }
    __EMBERWILD_SKILLS.refreshAll();
    party.difficulty = c.diff || 0;
    for (const m of party.members) m.difficulty = c.diff || 0;
    if (c.active) party.active = c.active;
    setPotions(c.potions ?? 0);
    for (const m of party.members) {
      m.hp = stats(m).hp;
      m.shield = 0;
    }
    for (const m of party.members) m.autoPotion = (c.potions ?? 0) > 0;
    cacheOn();
    return info();
  }
  function setPotions(n) {
    const it = SHOP.filter(isHealPotion)[0];
    setHealPotionCount(it.id, n);
  }
  const potionCount = () => {
    const it = SHOP.filter(isHealPotion)[0];
    return healPotionCount(it.id);
  };
  function info() {
    return party.members.map((m) => {
      const s = stats(m),
        b = battleStats(m);
      return {
        k: memberKey(m),
        n: characterName(m),
        lv: characterLevel(m),
        hp: s.hp,
        atk: s.atk,
        def: s.def,
        crit: +(s.crit * 100).toFixed(1),
        spd: b.speedPct,
        act: m.active.filter(Boolean),
        proc: m.procSlots.filter(Boolean),
        sup: m.supportSlots.filter(Boolean),
        gs: m.gearSkillSlots,
        on: party.active.includes(memberKey(m)),
      };
    });
  }
  function resetFor(mi) {
    if (!globalThis.__EMBERWILD_OFFLINE_RULE_CACHE) cacheOn();
    globalThis.__EMBERWILD_OFFLINE_SILENT = true;
    party.bossChallenge = null;
    party.map = mi;
    state.map = mi;
    for (const m of party.members) m.map = mi;
    resetEncounter();
    refillParty();
    running = true;
  }
  function begin(log) {
    cnt = { xp: 0, log: log ? [] : null, logMax: log || 0 };
  }
  const S = () => DreamingAbyssSecondsCombat;
  function idle(mi, seconds, opt = {}) {
    resetFor(mi);
    begin(opt.log);
    const h = party.members[0],
      t0 = partyClock,
      g0 = h.gold,
      p0 = potionCount();
    let kills = 0,
      elite = 0,
      enc = 0,
      encLog = [],
      wipes = 0,
      combatT = 0,
      wall = 0,
      minHp = 1,
      dealt = 0,
      downs = 0,
      lastFoes = null,
      encStart = 0,
      guard = 0,
      deadPrev = new Set(),
      recov = 0,
      loss = 0,
      lossN = 0;
    while (partyClock - t0 < seconds && guard++ < 4e6) {
      const before = partyClock,
        hadFoes = foes.some((e) => e.hp > 0);
      const r = S().step();
      if (foes !== lastFoes && foes.length) {
        if (lastFoes !== foes) {
          lastFoes = foes;
          enc++;
          encStart = partyClock;
          for (const e of foes) e.__m = 1;
        }
      }
      const now = foes.some((e) => e.hp > 0);
      if (hadFoes && !now) {
        let a = 0,
          b = 0;
        for (const m of heroes()) {
          a += Math.max(0, m.hp);
          b += stats(m).hp;
        }
        loss += 1 - a / b;
        lossN++;
      }
      if (hadFoes) combatT += partyClock - before;
      else recov += partyClock - before;
      for (const e of foes)
        if (e.__m && e.hp <= 0) {
          e.__m = 0;
          kills++;
          if (e.kind === 'elite') elite++;
        }
      for (const m of heroes()) {
        if (m.hp <= 0) {
          if (!deadPrev.has(m)) {
            downs++;
            deadPrev.add(m);
          }
        } else deadPrev.delete(m);
      }
      if (m0(h) < minHp) minHp = m0(h);
      if (cnt.wipe > wipes) {
        wipes = cnt.wipe;
        if (!running) {
          running = true;
        }
      }
      if ((guard & 1023) === 0 && h.bag.length > 60) {
        const keep = new Set([...h.equipped, ...party.members.map((m) => m.tokenId)]);
        for (let i = h.bag.length - 1; i >= 0; i--) if (!keep.has(h.bag[i].id)) h.bag.splice(i, 1);
      }
    }
    const T = partyClock - t0;
    const out = {
      T,
      kills,
      elite,
      enc,
      wipes,
      downs,
      combatT: +combatT.toFixed(0),
      kph: Math.round((kills / T) * 3600),
      xph: Math.round((cnt.xp / T) * 3600),
      gph: Math.round(((h.gold - g0) / T) * 3600),
      potph: +(((p0 - potionCount()) / T) * 3600).toFixed(1),
      encSec: +(combatT / Math.max(1, enc)).toFixed(1),
      recSec: +(recov / Math.max(1, enc)).toFixed(1),
      loss: +((loss / Math.max(1, lossN)) * 100).toFixed(1),
      guard,
    };
    if (opt.log) out.log = cnt.log;
    return out;
  }
  const m0 = (h) => h.hp / stats(h).hp;
  function boss(mi, n, opt = {}) {
    let win = 0,
      times = [],
      loseT = [],
      left = [],
      bossHp = [],
      guard = 0,
      surv = [];
    for (let k = 0; k < n; k++) {
      resetFor(mi);
      begin(opt.log);
      const c0 = potionCount();
      (party.bossProgress ??= {})[worldMapConfig(mi).id] = { progress: 0, charges: 5 };
      running = true;
      party.bossChallenge = { active: true, mapIndex: mi, mapId: GAMEPLAY_SETTINGS.maps.catalog[mi].id, stagePaid: false };
      const t0 = partyClock,
        h = party.members[0];
      let done = null,
        g = 0,
        tEnd = opt.max || 600,
        alive = heroes().length;
      opt.__b = null;
      while (g++ < 200000) {
        S().step();
        if (!cnt.wipe && foes.some((e) => e.kind === 'boss')) {
          opt.__b = foes.find((e) => e.kind === 'boss');
        }
        const e = bossProgressOf(mi);
        if (e.charges < 5) {
          done = 'win';
          break;
        }
        if (living().length) alive = living().length;
        if (cnt.wipe) {
          done = 'lose';
          break;
        }
        if (partyClock - t0 > tEnd) {
          done = 'timeout';
          break;
        }
      }
      const T = partyClock - t0;
      if (done === 'win') {
        win++;
        times.push(T);
        surv.push(alive);
      } else {
        loseT.push(T);
        const b = opt.__b;
        bossHp.push(b ? b.hp / b.maxhp : 1);
      }
      setPotions(c0);
    }
    party.bossChallenge = null;
    const avg = (a) => (a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : null);
    const out = { n, win, rate: +(win / n).toFixed(2), time: avg(times), lose: avg(loseT), bossLeft: avg(bossHp.map((x) => x * 100)), surv: avg(surv) };
    if (opt.log) out.log = cnt.log;
    return out;
  }
  return { build, idle, boss, info, mkGear, formRef, quietOn, quietOff, setPotions, setXpFrozen: (v) => (xpFrozen = v) };
})();
