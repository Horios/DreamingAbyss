/* Runs jobs in parallel browsers. job={id,cfg,idle:[[map,seconds]],boss:[[map,fights,maxSeconds]],only?:monsterId,elite?:chance,golem?:{field:value},icd?:{skillId:seconds}} */
const fs = require('node:fs'),
  path = require('node:path'),
  root = path.resolve(__dirname, '../..');
const { openRuntime } = require('../../tests/runtime.cjs');
async function run(jobs, out, workers = 4) {
  const q = [...jobs],
    res = [];
  const lib = fs.readFileSync(__dirname + '/sim.page.js', 'utf8');
  await Promise.all(
    Array.from({ length: Math.min(workers, jobs.length) }, async () => {
      const g = await openRuntime(root);
      await g.page.evaluate(() => selectSaveSlot(1));
      await g.page.addScriptTag({ content: lib });
      while (q.length) {
        const j = q.shift();
        let r;
        try {
          r = await g.page.evaluate((j) => {
            const o = {};
            try {
              for (const x of GAMEPLAY_SETTINGS.monsters.catalog) x.enabled = !j.only || x.id === j.only || x.kind === 'boss';
              {
                const G = GAMEPLAY_SETTINGS.monsters.catalog.find((x) => x.id === 'ruin-golem');
                G.attackMultiplier = 1.3;
                G.hpMultiplier = 2.5;
                Object.assign(G, j.golem || {});
              }
              {
                window.__orig ??= {};
                for (const [id, v] of Object.entries(j.icd || {})) {
                  const d = __EMBERWILD_SKILLS.byId(id);
                  window.__orig[id] ??= d.timing.initialCooldownSeconds;
                }
                for (const id in window.__orig) {
                  const v = j.icd?.[id] ?? window.__orig[id];
                  __EMBERWILD_SKILLS.byId(id).timing.initialCooldownSeconds = v;
                  for (const c of CLASSES) for (const s of c.skills || []) if (s.id === id && s.timing) s.timing.initialCooldownSeconds = v;
                }
              }
              o.info = SIM.build(j.cfg);
              party.encounterMode = j.only ? 'single' : 'group';
              for (const mc of GAMEPLAY_SETTINGS.maps.catalog) mc.eliteChance = j.elite ?? 0.06;
              o.idle = (j.idle || []).map(([m, s]) => {
                SIM.setPotions(j.cfg.potions || 0);
                return { map: m, ...SIM.idle(m, s) };
              });
              o.boss = (j.boss || []).map(([m, n, max]) => {
                if (j.bossPotions !== undefined) SIM.setPotions(j.bossPotions);
                return { map: m, ...SIM.boss(m, n, { max: max || 400 }) };
              });
            } catch (e) {
              o.err = e.stack.slice(0, 400);
            }
            return o;
          }, j);
        } catch (e) {
          r = { err: String(e).slice(0, 300) };
        }
        r.id = j.id;
        r.cfg = j.cfg;
        res.push(r);
        if (out) fs.appendFileSync(out, JSON.stringify(r) + '\n');
      }
      if (g.errors.length) console.log('page errors', g.errors.slice(0, 3));
      await g.browser.close();
    }),
  );
  return res;
}
const fmt = (r) =>
  r.err
    ? `${r.id} ERR ${r.err}`
    : `${r.id} | ${r.info
        .filter((m) => m.on)
        .map((m) => `${m.hp}/${m.atk}/${m.def}/${m.crit}/${m.spd}`)
        .join(' ')} | ` +
      (r.idle || [])
        .map((i) => `M${i.map + 1} ${i.kph}殺/h xp${i.xph} g${i.gph} 藥${i.potph} 團滅${i.wipes} 倒${i.downs} 損${i.loss}% 戰${i.encSec}s 休${i.recSec}s`)
        .join(' ; ') +
      ' | ' +
      (r.boss || []).map((b) => `B${b.map + 1} ${b.win}/${b.n} 勝${b.time}s 敗${b.lose}s 剩${b.bossLeft}% 活${b.surv}`).join(' ; ');
module.exports = { run, fmt };
