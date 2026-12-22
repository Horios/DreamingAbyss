/* Level 1 to the second boss with real income.  Usage: node tools/balance-sim/progress.cjs [run|test] [workers] [out.jsonl]; env SEEDS JOBS ROUTES POT MAXH TAL XPMUL2 GOLEM_ATK GOLEM_HP */
const fs = require('node:fs'),
  path = require('node:path'),
  root = path.resolve(__dirname, '../..');
const { openRuntime } = require('../../tests/runtime.cjs');
const { P, NAME } = require('./presets.cjs');
const W = [
  ['long-sword', 'wild-steel-sword'],
  ['wooden-staff', 'sandcrystal-staff'],
  ['hand-crossbow', 'rapid-crossbow'],
  ['scepter', 'holy-silver-scepter'],
];
const Pof = (j) => ({
  g1: { weapon: W[j][0], armor: P[j].a[0], off: P[j].o[0], ring: 'wooden-ring' },
  g10: { weapon: W[j][1], armor: P[j].a[1], off: P[j].o[1], ring: 'forged-copper-ring' },
  acts: { 1: P[j].act[1] || P[j].act[5].slice(0, 1), 5: P[j].act[5], 10: P[j].act[10] },
});
const [, , mode = 'test', workers = '4', out = path.join(root, '.audit-results/balance-sim/progress.jsonl')] = process.argv;
let jobs = [];
if (mode === 'test') jobs = [{ id: 't', job: 2, route: 'early', maxH: 4, potions: 0 }];
else
  for (const s of (process.env.SEEDS || '1,2').split(','))
    for (const j of (process.env.JOBS || '0,1,2,3').split(','))
      for (const route of (process.env.ROUTES || 'early,late').split(','))
        for (const po of (process.env.POT || '0,30').split(','))
          jobs.push({
            id: `${NAME[j]}/${route}/藥${po}/#${s}`,
            job: +j,
            route,
            maxH: +(process.env.MAXH || 30),
            potions: +po,
            tal: process.env.TAL || 'class',
            xpMul2: +(process.env.XPMUL2 || 1),
            golem: {
              ...(process.env.GOLEM_ATK && { attackMultiplier: +process.env.GOLEM_ATK }),
              ...(process.env.GOLEM_HP && { hpMultiplier: +process.env.GOLEM_HP }),
            },
          });
(async () => {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const lib = fs.readFileSync(path.join(__dirname, 'sim.page.js'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, 'progress.page.js'), 'utf8');
  await Promise.all(
    Array.from({ length: Math.min(+workers, jobs.length) }, async () => {
      const g = await openRuntime(root);
      await g.page.evaluate(() => selectSaveSlot(1));
      await g.page.addScriptTag({ content: lib });
      g.page.setDefaultTimeout(0);
      while (jobs.length) {
        const c = jobs.shift(),
          t = Date.now();
        let r;
        try {
          r = await g.page.evaluate(
            (c) => {
              try {
                return SIM.progress(c);
              } catch (e) {
                return { err: e.stack.slice(0, 500) };
              }
            },
            { ...c, P: Pof(c.job) },
          );
        } catch (e) {
          r = { err: String(e).slice(0, 300) };
        }
        r.id = c.id;
        r.c = c;
        fs.appendFileSync(out, JSON.stringify(r) + '\n');
        console.log(c.id, (Date.now() - t) / 1000 + 's', r.err || `B1 ${r.b1}h B2 ${r.b2}h tries ${r.tries} lv${r.end.lv} wipes ${r.wipes}`);
        if (mode === 'test') console.log(JSON.stringify(r, null, 0).slice(0, 4500));
      }
      if (g.errors.length) console.log(g.errors.slice(0, 3));
      await g.browser.close();
    }),
  );
})();
