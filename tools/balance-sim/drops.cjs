/* Loot per idle time, rolled by the real drop code at measured kill rates.
   Usage: node tools/balance-sim/drops.cjs [game root] [out.json]; env RUNS (default 20), SCENE (index list). Compare two versions by passing two game roots. */
const fs = require('node:fs'),
  path = require('node:path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../..')),
  out = process.argv[3] || path.join(__dirname, '../../.audit-results/balance-sim/drops.json');
const { openRuntime } = require('../../tests/runtime.cjs');
const { cfg } = require('./presets.cjs');
const RUNS = +(process.env.RUNS || 20);
// Kills per hour come from the chapter 2 matrix. start is the local (Taipei) hour the hunt begins.
const SCENES = [
  { id: '密林 新手', map: 0, level: 1, kph: 400, start: 0, hours: [0.5, 2], fresh: true },
  { id: '密林 Lv10', map: 0, level: 10, kph: 2000, start: 0, hours: [0.5, 2, 8, 24] },
  { id: '荒野 Lv10', map: 1, level: 10, kph: 1100, start: 0, hours: [0.5, 2, 8, 24] },
  { id: '密林 Lv10（20 點開始）', map: 0, level: 10, kph: 2000, start: 20, hours: [8, 24] },
  { id: '荒野 Lv10（20 點開始）', map: 1, level: 10, kph: 1100, start: 20, hours: [8, 24] },
];
(async () => {
  const g = await openRuntime(root);
  await g.page.evaluate(() => selectSaveSlot(1));
  await g.page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'sim.page.js'), 'utf8') });
  g.page.setDefaultTimeout(0);
  const rows = [];
  const only = process.env.SCENE?.split(',').map(Number);
  for (const s of SCENES.filter((_, i) => !only || only.includes(i))) {
    const sum = s.hours.map(() => ({}));
    for (let n = 0; n < RUNS; n++) {
      const got = await g.page.evaluate(
        ({ s, c }) => {
          SIM.build(c);
          const h = party.members[0],
            keep = new Set(h.bag.map((g) => g.id)),
            now = Date.now,
            t0 = Date.parse('2026-12-22T00:00:00+08:00') + s.start * 3600e3;
          h.totalKills = s.fresh ? 0 : 1e5;
          party.map = s.map;
          if (globalThis.EmberwildDropPacing) {
            party.dropPacing = EmberwildDropPacing.emptyState();
            if (!s.fresh) party.dropPacing.claimed = GAMEPLAY_SETTINGS.drops.pacing.starter.map((m) => m.id);
          }
          h.ore = h.dust = 0;
          h.gems.fill(0);
          for (const k in h.materials) h.materials[k] = 0;
          const o = { gear: 0, own: 0, affix: 0, rareAffix: 0, exclusive: 0, token: 0, starter: 0 };
          const sweep = () => {
            for (let i = h.bag.length - 1; i >= 0; i--) {
              const g = h.bag[i];
              if (keep.has(g.id)) continue;
              h.bag.splice(i, 1);
              if (EmberwildTokens.isToken(g)) o.token++;
              else if (g.formJob === 4) o.exclusive++;
              else {
                o.gear++;
                if (!g.unidentified) o.starter++;
                if (gearWearableJobs(g).includes(h.job)) o.own++;
                if (g.affix?.length) {
                  o.affix++;
                  if (g.affix[0].rank >= 2) o.rareAffix++;
                }
              }
            }
          };
          const take = () => {
            sweep();
            const { 粉塵: _d, 鍛鐵: _o, 光輝碎塊: shard = 0, 以太鍛鐵: ether = 0, ...mats } = h.materials;
            return { ...o, material: Object.values(mats).reduce((a, b) => a + b, 0), dust: h.dust, ore: h.ore, gem: h.gems.reduce((a, b) => a + b, 0), shard, ether };
          };
          const marks = s.hours.map((x) => Math.round(x * s.kph)),
            res = [];
          let kills = 0;
          try {
            while (res.length < marks.length) {
              resetEncounter();
              spawnGroup();
              for (const e of foes) {
                kills++;
                h.totalKills++;
                const at = Math.round(t0 + (kills / s.kph) * 3600e3);
                Date.now = () => at;
                rollEnemyItemLoot(e);
                if (kills === marks[res.length]) res.push(take());
              }
              if (h.bag.length > 100) sweep();
            }
          } finally {
            Date.now = now;
            resetEncounter();
          }
          return res;
        },
        { s, c: cfg({ job: n % 4, level: s.level, tier: s.level >= 10 ? 1 : 0, plus: 0, comp: 'both' }) },
      );
      got.forEach((r, i) => {
        for (const k in r) sum[i][k] = (sum[i][k] || 0) + r[k] / RUNS;
      });
    }
    s.hours.forEach((x, i) => {
      const row = { scene: s.id, hours: x, kills: x * s.kph };
      for (const k in sum[i]) row[k] = +sum[i][k].toFixed(2);
      rows.push(row);
      console.log(JSON.stringify(row));
    });
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(rows, null, 1));
  if (g.errors.length) console.log(g.errors.slice(0, 3));
  await g.browser.close();
})();
