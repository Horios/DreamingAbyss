/* Test matrices of docs/BALANCE_TEST_PLAN_CH2_2026-12-22.md.  Usage: node tools/balance-sim/matrix.cjs <name|all> [workers] */
const fs = require('node:fs'),
  path = require('node:path');
const { run, fmt } = require('./runner.cjs'),
  { cfg, P, NAME } = require('./presets.cjs');
const outDir = path.resolve(process.env.BALANCE_SIM_OUT || path.join(__dirname, '../../.audit-results/balance-sim'));
const ST = {
  A: { level: 3, tier: 0, plus: 0, tag: 'A Lv3 新手裝+0', idle: [[0, 1800]], boss: [[0, 10, 300]] },
  B: {
    level: 5,
    tier: 0,
    plus: 3,
    tag: 'B Lv5 新手裝+3',
    idle: [
      [0, 1800],
      [1, 1800],
    ],
    boss: [[0, 20, 300]],
  },
  C: {
    level: 10,
    tier: 1,
    plus: 3,
    tag: 'C Lv10 荒野套+3',
    idle: [
      [0, 1800],
      [1, 1800],
    ],
    boss: [
      [0, 5, 300],
      [1, 20, 300],
    ],
  },
};
const MON = {
  'moss-slime': [0, '苔原史萊姆'],
  'forest-wolf': [0, '林間野狼'],
  'lost-treant': [0, '迷路樹精'],
  'desert-viper': [1, '荒漠毒蛇'],
  'road-bandit': [1, '商道劫匪'],
  'sand-vulture': [1, '喚沙禿鷹'],
};
const W = [0, 0, 1, 0];
const std = (id, o, x = {}) => ({
  id,
  cfg: cfg({ level: 10, tier: 1, plus: 3, comp: 'both', weapon: W[o.job], ...o }),
  idle: [[1, 1800]],
  boss: [[1, 20, 300]],
  ...x,
});
const sub = (a) => a.reduce((r, x) => r.concat(r.map((y) => [...y, x])), [[]]);
const B = {
  skills() {
    const J = [];
    for (let j = 0; j < 4; j++)
      for (const s of sub(P[j].act[10]))
        for (const pr of j === 0 ? [[], ['tutorial_echo'], ['warrior-unyielding']] : [[], ['tutorial_echo']]) {
          if (!s.length && !pr.length) continue;
          if (j && !pr.length && s.length < P[j].act[10].length) continue;
          J.push(
            std(`${NAME[j]} [${s.map((x) => x.split('-').slice(1).join('-')).join('+') || '無主動'}] proc:${pr[0] || '無'}`, { job: j, act: s, proc: pr }),
          );
        }
    return J;
  },
  talShop() {
    const J = [];
    for (let j = 0; j < 4; j++)
      for (const t of [
        [0, 0, 0],
        [10, 0, 0],
        [7, 0, 3],
        [4, 0, 6],
        [0, 0, 10],
        [0, 10, 0],
      ])
        J.push(
          std(`${NAME[j]} 商店裝 天賦 職${t[0]}/怪${t[1]}/夥${t[2]}`, {
            job: j,
            tal: { class: t[0], monster: t[1], companion: t[2] },
            tokens: t[2] >= 4 ? { irene: ['prayer', 1, 0, , 0], lorne: ['guardian', 1, 0, , 0] } : undefined,
          }),
        );
    return J;
  },
  talMon() {
    const J = [];
    for (let j = 0; j < 4; j++)
      for (const t of [
        [0, 0, 0],
        [10, 0, 0],
        [7, 3, 0],
        [4, 6, 0],
        [3, 7, 0],
        [0, 10, 0],
        [0, 7, 3],
        [0, 0, 10],
      ])
        J.push(
          std(`${NAME[j]} 怪裝(護腕+狼牙) 天賦 職${t[0]}/怪${t[1]}/夥${t[2]}`, {
            job: j,
            offSpec: { f: 'ancient-heart-bracer', plus: 3 },
            acc: ['charm', 'wolf-fang-pendant'],
            tal: { class: t[0], monster: t[1], companion: t[2] },
            tokens: t[2] >= 4 ? { irene: ['prayer', 1, 0, , 0], lorne: ['guardian', 1, 0, , 0] } : undefined,
          }),
        );
    return J;
  },
  acc() {
    const J = [];
    const A = ['ring', 'hp', 'crit', 'sigil', 'charm', 'wolf-fang-pendant', 'gel-charm', 'thief-gloves', 'stone-heart'];
    for (const j of [0, 1, 2, 3])
      for (const a of A) {
        J.push(
          std(`${NAME[j]} 飾品 ${a}×2類`, {
            job: j,
            acc: a === 'charm' || ['wolf-fang-pendant', 'stone-heart', 'gel-charm', 'thief-gloves'].includes(a) ? [a, 'ring'] : [a, a],
            potions: a === 'gel-charm' ? 9999 : 0,
          }),
        );
      }
    for (const j of [0, 1, 2, 3]) J.push(std(`${NAME[j]} 飾品 ring 對照(藥水)`, { job: j, acc: ['ring', 'ring'], potions: 9999 }));
    return J;
  },
  off() {
    const J = [];
    for (let j = 0; j < 4; j++) {
      const O = [P[j].o[0], P[j].o[1], 'ancient-heart-bracer', 'living-core-talisman', ...(j === 2 ? ['venom-quiver'] : [])];
      for (const o of O) J.push(std(`${NAME[j]} 副手 ${o}`, { job: j, offSpec: { f: o, plus: 3 } }));
      J.push(std(`${NAME[j]} 副手 BOSS遺跡魔石`, { job: j, offSpec: { boss: 1, plus: 3 } }));
    }
    return J;
  },
  weap() {
    const J = [];
    for (let j = 0; j < 4; j++) {
      for (const w of [...P[j].w1, ...P[j].w10, ...(j === 0 ? ['eagle-feather-sword'] : j === 1 ? ['vine-staff'] : [])])
        J.push(std(`${NAME[j]} 武器 ${w}`, { job: j, weaponSpec: { f: w, plus: 3 } }));
      J.push(std(`${NAME[j]} 武器 BOSS古木誓約`, { job: j, weaponSpec: { boss: 0, plus: 3 } }));
    }
    return J;
  },
  plus() {
    const J = [];
    for (let j = 0; j < 4; j++) {
      for (let p = 0; p <= 5; p++) J.push(std(`${NAME[j]} 全身+${p}`, { job: j, plus: p }));
      for (const k of ['weaponSpec', 'armorSpec', 'offSpec']) {
        const f = { weaponSpec: P[j].w10[W[j]], armorSpec: P[j].a[1], offSpec: P[j].o[1] }[k];
        J.push(std(`${NAME[j]} 全身+0 僅${k === 'weaponSpec' ? '武器' : k === 'armorSpec' ? '護甲' : '副手'}+5`, { job: j, plus: 0, [k]: { f, plus: 5 } }));
      }
    }
    return J;
  },
  gems() {
    const J = [];
    const N = ['攻', '速', '暴', '命', '守'];
    for (let j = 0; j < 4; j++) {
      J.push(std(`${NAME[j]} 無寶石`, { job: j, charmGems: [] }));
      for (let t = 0; t < 3; t++)
        for (let k = 0; k < 5; k++) {
          if (t === 1) continue;
          const g = t * 5 + k;
          J.push(std(`${NAME[j]} ${N[k]}${t + 1}階×10(每件2孔)`, { job: j, gems: [g, g], charmGems: [g, g] }));
        }
    }
    return J;
  },
  tokens() {
    const J = [];
    const T = { guardian: '守護', berserk: '狂戰', prayer: '祈禱' };
    for (const j of [0, 2])
      for (const a in T) for (const b in T) J.push(std(`${NAME[j]} 艾琳${T[a]} 洛恩${T[b]} 精良`, { job: j, tokens: { irene: [a, 1], lorne: [b, 1] } }));
    for (const j of [0, 2]) for (const q of [0, 2, 3]) J.push(std(`${NAME[j]} 祈禱/守護 品質${q}`, { job: j, tq: q }));
    for (const j of [0, 2]) {
      J.push(std(`${NAME[j]} 無信物`, { job: j, tokens: { irene: [null], lorne: [null] } }));
      for (const p of [3, 5]) J.push(std(`${NAME[j]} 祈禱/守護 精良+${p}`, { job: j, tplus: p }));
    }
    for (const x of ['wolf-double-bite', 'living-core-renewal', 'ancient-heart-revival', 'venom-arrow', 'sand-call', 'stone-heart-shield'])
      for (const j of [0, 2]) J.push(std(`${NAME[j]} 萃取 ${x}（兩名夥伴）`, { job: j, tokens: { irene: ['prayer', 1, 0, x], lorne: ['guardian', 1, 0, x] } }));
    return J;
  },
  potion() {
    const J = [];
    for (let j = 0; j < 4; j++)
      for (const p of [0, 9999])
        for (const l of [
          [5, 0, 3],
          [10, 1, 3],
        ])
          J.push({
            id: `${NAME[j]} Lv${l[0]} 藥水${p ? '無限' : '0'}`,
            cfg: cfg({ job: j, level: l[0], tier: l[1], plus: l[2], weapon: W[j], comp: 'both', potions: p, clears: 1 }),
            idle: [[l[1], 1800]],
            boss: [[l[1], 20, 300]],
          });
    return J;
  },
  diff() {
    const J = [];
    for (let j = 0; j < 4; j++)
      for (const d of [0, 1, 2])
        J.push({
          id: `${NAME[j]} 難度${d}`,
          cfg: cfg({ job: j, level: 10, tier: 1, plus: 5, weapon: W[j], comp: 'both', diff: d }),
          idle: [
            [0, 1800],
            [1, 1800],
          ],
          boss: [
            [0, 10, 300],
            [1, 10, 300],
          ],
        });
    return J;
  },
  stage(k) {
    const s = ST[k],
      J = [];
    for (let j = 0; j < 4; j++)
      for (let w = 0; w < (j === 3 ? 1 : 2); w++)
        for (const comp of ['solo', 'irene', 'lorne', 'both'])
          J.push({
            id: `${s.tag} ${NAME[j]} ${(s.tier ? P[j].w10 : P[j].w1)[w]} ${comp}`,
            cfg: cfg({ job: j, level: s.level, tier: s.tier, plus: s.plus, weapon: w, comp, clears: s.tier || s.idle.length > 1 ? 1 : 0 }),
            idle: s.idle,
            boss: s.boss,
          });
    return J;
  },
  stageA() {
    return this.stage('A');
  },
  stageB() {
    return this.stage('B');
  },
  stageC() {
    return this.stage('C');
  },
  rhythm() {
    const J = [];
    for (const v of [2.5, 1.5])
      for (const g of [[], [1, 1]])
        J.push({
          id: `牧師 三人 光牢首冷${v} ${g.length ? '速1寶石×10' : '無寶石'}`,
          icd: { 'priest-holy-prison': v },
          cfg: cfg({ job: 3, level: 10, tier: 1, plus: 3, comp: 'both', gems: g, charmGems: g }),
          idle: [[1, 1800]],
          boss: [[1, 20, 400]],
        });
    for (const v of [3, 2])
      for (const [an, a] of [
        ['火球', ['mage-fireball']],
        ['火球+詛咒', ['mage-fireball', 'mage-curse']],
      ])
        for (const c of ['solo', 'both'])
          J.push({
            id: `法師 ${c === 'solo' ? '單人' : '三人'} ${an} 火球首冷${v}`,
            icd: { 'mage-fireball': v },
            cfg: cfg({ job: 1, level: 10, tier: 1, plus: 3, comp: c, act: a }),
            idle: [[1, 1800]],
          });
    return J;
  },
  duel() {
    const J = [];
    for (const id in MON)
      for (const el of [0, 1])
        for (let j = 0; j < 4; j++) {
          const m = MON[id][0];
          J.push({
            id: `${MON[id][1]}${el ? '(菁英)' : ''} vs ${NAME[j]}`,
            only: id,
            elite: el,
            cfg: cfg({ job: j, level: m ? 8 : 3, tier: m, plus: m ? 3 : 1, comp: 'solo', weapon: W[j] }),
            idle: [[m, 900]],
          });
        }
    return J;
  },
  grid() {
    const J = [];
    const G = [
      [0, 1, 0, 0, 'Lv1 新手套+0'],
      [0, 3, 0, 1, 'Lv3 新手套+1'],
      [0, 5, 0, 3, 'Lv5 新手套+3'],
      [0, 10, 1, 3, 'Lv10 荒野套+3'],
      [1, 6, 0, 3, 'Lv6 新手套+3'],
      [1, 6, 1, 1, 'Lv6 荒野套+1'],
      [1, 8, 1, 3, 'Lv8 荒野套+3'],
      [1, 10, 1, 5, 'Lv10 荒野套+5'],
    ];
    for (const g of G)
      for (const comp of ['solo', 'irene', 'both'])
        for (let j = 0; j < 4; j++)
          J.push({
            id: `密林荒野`[g[0] * 2] + `密林荒野`[g[0] * 2 + 1] + ` ${g[4]} ${NAME[j]} ${{ solo: '單人', irene: '+艾琳', both: '三人' }[comp]}`,
            cfg: cfg({ job: j, level: g[1], tier: g[2], plus: g[3], comp, weapon: W[j] }),
            idle: [[g[0], 1200]],
          });
    return J;
  },
  bosslv() {
    const J = [];
    for (const [lv, pl] of [
      [6, 1],
      [6, 3],
      [8, 3],
      [8, 5],
      [9, 5],
      [10, 3],
      [10, 5],
    ])
      for (const po of [0, 30])
        for (let j = 0; j < 4; j++)
          J.push({
            id: `石像 Lv${lv} 荒野套+${pl} ${NAME[j]} 三人 藥${po}`,
            cfg: cfg({ job: j, level: lv, tier: 1, plus: pl, comp: 'both', weapon: W[j], potions: po }),
            idle: [],
            boss: [[1, 20, 400]],
          });
    return J;
  },
  tokens9() {
    const J = [];
    const T = { guardian: '守護', berserk: '狂戰', prayer: '祈禱' };
    const mk = (n, x) => {
      for (const j of [0, 1])
        J.push({
          id: `Lv9 荒野套+5 ${NAME[j]} ${n}`,
          cfg: cfg({ job: j, level: 9, tier: 1, plus: 5, comp: 'both', weapon: W[j], ...x }),
          idle: [],
          boss: [[1, 30, 400]],
        });
    };
    mk('無信物', { tokens: { irene: [null], lorne: [null] } });
    for (const a in T) mk(`兩人皆${T[a]} 精良`, { tokens: { irene: [a, 1], lorne: [a, 1] } });
    for (const q of [0, 2, 3]) mk(`祈禱/守護 品質${q}`, { tq: q });
    for (const p of [3, 5]) mk(`祈禱/守護 精良+${p}`, { tq: 1, tplus: p });
    for (const x of ['wolf-double-bite', 'living-core-renewal', 'ancient-heart-revival', 'venom-arrow', 'sand-call', 'stone-heart-shield'])
      mk(`萃取 ${x}`, { tokens: { irene: ['prayer', 1, 0, x], lorne: ['guardian', 1, 0, x] } });
    return J;
  },
  cand() {
    const J = [];
    for (const [n, g] of [
      ['攻1.15', { attackMultiplier: 1.15 }],
      ['血2.1', { hpMultiplier: 2.1 }],
      ['攻1.15血2.2', { attackMultiplier: 1.15, hpMultiplier: 2.2 }],
    ])
      for (const [lv, pl] of [
        [8, 3],
        [8, 5],
        [9, 5],
        [10, 5],
      ])
        for (let j = 0; j < 4; j++)
          J.push({
            id: `石像${n} Lv${lv} 荒野套+${pl} ${NAME[j]} 三人`,
            golem: g,
            cfg: cfg({ job: j, level: lv, tier: 1, plus: pl, comp: 'both', weapon: W[j] }),
            idle: [],
            boss: [[1, 20, 400]],
          });
    return J;
  },
  bossone() {
    const J = [];
    for (const [lv, pl] of [
      [2, 1],
      [3, 1],
      [4, 2],
      [5, 3],
    ])
      for (const po of [0, 30])
        for (const comp of ['irene', 'both'])
          for (let j = 0; j < 4; j++)
            J.push({
              id: `古木 Lv${lv} 新手套+${pl} ${NAME[j]} ${comp === 'both' ? '三人' : '+艾琳'} 藥${po}`,
              cfg: cfg({ job: j, level: lv, tier: 0, plus: pl, comp, weapon: W[j], potions: po }),
              idle: [],
              boss: [[0, 20, 400]],
            });
    return J;
  },
};
async function one(n, workers) {
  const t = Date.now(),
    jobs = B[n]();
  fs.mkdirSync(outDir, { recursive: true });
  const r = await run(jobs, null, workers),
    ix = new Map(jobs.map((j, i) => [j.id, i]));
  r.sort((a, b) => ix.get(a.id) - ix.get(b.id));
  fs.writeFileSync(path.join(outDir, n + '.jsonl'), r.map((x) => JSON.stringify(x)).join('\n') + '\n');
  console.log(r.map(fmt).join('\n'));
  console.log(n, jobs.length, (Date.now() - t) / 1000 + 's');
}
(async () => {
  const names = Object.keys(B).filter((k) => k !== 'stage'),
    n = process.argv[2];
  if (n !== 'all' && !names.includes(n)) {
    console.log('matrices: all, ' + names.join(', '));
    process.exitCode = 1;
    return;
  }
  for (const k of n === 'all' ? names : [n]) await one(k, Number(process.argv[3]) || 4);
})();
