'use strict';
// 存檔不得留下以地圖、職業位置為 key 或值的資料（CLAUDE.md R2、R5）。
// 新增以地圖為 key 的存檔欄位時，請把它加進 save() 並在 save-id-codec 的 eachMapKeyed 轉換。
const test = require('node:test');
const assert = require('node:assert/strict');
const Codec = require('../js/core/save-id-codec.js');

const maps = ['map-a', 'map-b', 'map-c'];
const jobs = ['warrior', 'mage'];
const tables = { maps, jobs, core: [['w1'], ['m1']], support: [[], []] };

// 執行期資料：地圖 2、職業 1。
const save = () => ({
  version: 3, map: 2,
  members: [{ job: 1, map: 2, skills: [1], supportLevels: [] }],
  achievements: { bossKills: { 2: 3 }, eliteKills: { 0: 1, 2: 4 } },
  companionUnlocks: { eliteKills: { 2: 4 }, regions: [0, 2] },
  etherBossClaims: ['2:1'],
  progressStats: { version: 1, visits: { 0: 1, 2: 1 }, explore: { 2: 7 }, encounters: {}, acquired: {}, enhance: 0, enhanceLevel: 0 },
  idleStatistics: { version: 1, regions: { '2:1': { map: 2, difficulty: 1 } }, progress: { current: { region: '2:1' }, pending: null, run: { region: '0:0' } } },
  regionVouchers: { remainders: { '2:1': 500 }, stacks: [] },
});

// 這些容器的 key（或「key:難度」的前半）必須是地圖 id。
const MAP_KEYED = [
  s => s.achievements.bossKills, s => s.achievements.eliteKills, s => s.companionUnlocks.eliteKills,
  s => s.progressStats.visits, s => s.progressStats.explore, s => s.idleStatistics.regions, s => s.regionVouchers.remainders,
];
const mapPart = k => String(k).replace(/:\d$/, '');

test('以地圖為 key 的存檔資料寫成地圖 id', () => {
  const saved = Codec.encodeSave(save(), tables);
  for (const get of MAP_KEYED) for (const k of Object.keys(get(saved))) assert.ok(maps.includes(mapPart(k)), '仍是位置 key：' + k);
  assert.deepEqual(saved.companionUnlocks.regions, ['map-a', 'map-c']);
  assert.deepEqual(saved.etherBossClaims, ['map-c:1']);
  assert.equal(saved.idleStatistics.regions['map-c:1'].map, 'map-c');
  assert.equal(saved.idleStatistics.progress.current.region, 'map-c:1');
  assert.equal(saved.idleStatistics.progress.run.region, 'map-a:0');
});

test('存檔 JSON 沒有純數字的物件 key', () => {
  const bad = [];
  (function walk(v, path) {
    if (Array.isArray(v)) return v.forEach((x, i) => walk(x, path + '[' + i + ']'));
    if (!v || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) { if (/^\d+(:\d)?$/.test(k)) bad.push(path + '.' + k); walk(x, path + '.' + k); }
  })(Codec.encodeSave(save(), tables), '');
  assert.deepEqual(bad, []);
});

test('地圖與職業順序改變後讀檔仍對應同一張地圖與職業', () => {
  const saved = Codec.encodeSave(save(), tables);
  const reordered = { ...tables, maps: ['map-c', 'map-a', 'map-b'], jobs: ['mage', 'warrior'], core: [['m1'], ['w1']] };
  const back = Codec.decodeSave(saved, reordered);
  assert.equal(back.map, 0);
  assert.equal(back.members[0].job, 0);
  assert.deepEqual(back.achievements.bossKills, { 0: 3 });
  assert.deepEqual(back.progressStats.visits, { 1: 1, 0: 1 });
  assert.deepEqual(back.progressStats.explore, { 0: 7 });
  assert.deepEqual(Object.keys(back.idleStatistics.regions), ['0:1']);
  assert.equal(back.idleStatistics.regions['0:1'].map, 0);
  assert.equal(back.idleStatistics.progress.current.region, '0:1');
  assert.deepEqual(back.regionVouchers.remainders, { '0:1': 500 });
});

test('已刪除的地圖在讀檔時移除對應紀錄', () => {
  const saved = Codec.encodeSave(save(), tables);
  const back = Codec.decodeSave(saved, { ...tables, maps: ['map-a', 'map-b'] });
  assert.deepEqual(back.progressStats.explore, {});
  assert.deepEqual(back.idleStatistics.regions, {});
  assert.equal(back.idleStatistics.progress.current, null);
  assert.deepEqual(back.regionVouchers.remainders, {});
});

test('舊的「技能id-job職業位置」讀檔時改成「技能id-job-職業id」', () => {
  const old = { version: 3, members: [{ job: 1, skills: { 'tutorial_echo-job1': 1 } }], cooldowns: { 'm1:tutorial_echo-job0': 3 }, buildSystem: { permanent: { unlocks: { '1:core:tutorial_echo-job1': true } } } };
  const out = Codec.prepareLegacy(old, maps, jobs);
  assert.deepEqual(out.members[0].skills, { 'tutorial_echo-job-mage': 1 });
  assert.deepEqual(Object.keys(out.cooldowns), ['m1:tutorial_echo-job-warrior']);
  assert.deepEqual(Object.keys(out.buildSystem.permanent.unlocks), ['1:core:tutorial_echo-job-mage']);
  assert.deepEqual(Codec.prepareLegacy(out, maps, jobs), out);
});
