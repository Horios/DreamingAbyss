'use strict';
// 存檔的地圖引用與怪物 id（CLAUDE.md R2、R5）。
const test = require('node:test');
const assert = require('node:assert/strict');
const Codec = require('../js/core/save-id-codec.js');

const maps = ['map-nameless-forest', 'map-outer-wilds'];
const tables = { maps, core: [['warrior-heavy-strike']], support: [['warrior-armor-break-roar']] };
const gear = region => ({ id: 'g1', slot: 0, rar: 1, boss: 0, region, affix: [] });
const runtime = () => ({
  version: 3, map: 1,
  members: [{ job: 0, map: 1, bag: [gear(1)], board: { tasks: [{ map: 0, mat: '黏稠凝膠' }] } }],
  pendingGearLoot: [gear(0)],
  regionVouchers: { stacks: [{ id: 'v1', map: 1, snapshotId: 's1', enemies: { 'desert-viper': 3 } }] },
  bossChallenge: { active: true, mapIndex: 1, mapId: 'map-outer-wilds' },
});

test('存檔的地圖欄位寫成地圖 id', () => {
  const saved = Codec.encodeSave(runtime(), tables);
  assert.equal(saved.mapSaveFormat, 1);
  assert.equal(saved.map, 'map-outer-wilds');
  assert.equal(saved.members[0].map, 'map-outer-wilds');
  assert.equal(saved.members[0].board.tasks[0].map, 'map-nameless-forest');
  assert.equal(saved.members[0].bag[0].region, 'map-outer-wilds');
  assert.equal(saved.pendingGearLoot[0].region, 'map-nameless-forest');
  assert.equal(saved.regionVouchers.stacks[0].map, 'map-outer-wilds');
});

test('地圖順序改變後讀檔仍指向同一張地圖', () => {
  const saved = Codec.encodeSave(runtime(), tables);
  const loaded = Codec.decodeSave(saved, { ...tables, maps: [...maps].reverse() });
  assert.equal(loaded.map, 0);
  assert.equal(loaded.members[0].board.tasks[0].map, 1);
  assert.equal(loaded.members[0].bag[0].region, 0);
  assert.equal(loaded.bossChallenge.mapIndex, 0);
  assert.ok(!('mapSaveFormat' in loaded));
});

test('舊存檔的地圖位置原樣讀取，不存在的地圖 id 變成 -1 交給世界遷移', () => {
  const old = runtime();
  assert.equal(Codec.prepareLegacy(old, maps), old);
  const saved = Codec.encodeSave(runtime(), tables);
  saved.map = 'map-removed';
  assert.equal(Codec.prepareLegacy(saved, maps).map, -1);
});

test('舊怪物 id 與由它組成的掉落 id 讀檔時改名', () => {
  const old = { version: 3, members: [], quests: [{ key: 'map0_mob0' }], drops: { map1_boss_material: 2, gear_pool_map0_mob2_elite: 1 }, list: ['map0_boss', 'map10_mob0'] };
  const out = Codec.prepareLegacy(old, maps);
  assert.equal(out.quests[0].key, 'moss-slime');
  assert.deepEqual(Object.keys(out.drops), ['ruin-golem_material', 'gear_pool_lost-treant_elite']);
  assert.deepEqual(out.list, ['ancient-warden', 'map10_mob0']);
  assert.deepEqual(Codec.prepareLegacy(out, maps), out);
});

test('寫入再讀回與原資料相同', () => {
  const back = Codec.decodeSave(Codec.encodeSave(runtime(), tables), tables);
  const want = runtime();
  assert.equal(back.map, want.map);
  assert.deepEqual(back.members[0].bag, want.members[0].bag);
  assert.deepEqual(back.regionVouchers, want.regionVouchers);
});
