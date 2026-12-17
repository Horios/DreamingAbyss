'use strict';
// 職業以 id 存檔（warrior），執行期用位置。
const test = require('node:test');
const assert = require('node:assert/strict');
const Codec = require('../js/core/save-id-codec.js');
const tables = { maps: ['map-a'], jobs: ['warrior', 'mage'], core: [['warrior-heavy-strike'], ['mage-fireball']], support: [[], []] };
const runtime = () => ({
  version: 3, map: 0, active: [1], selected: 1,
  members: [{ job: 1, playerId: 1, map: 0, bag: [{ id: 'g', slot: 0, rar: 1, job: 0, formJob: 0 }], board: { tasks: [{ kind: 'gear', job: 0, map: 0 }] } }],
  companionProfiles: { lorne: { id: 'lorne', job: 0, core: [] } },
  buildSystem: { plans: [{ id: 'team-1', job: 1 }, { id: 'team-2', job: null }], permanent: { playerKey: 1, classes: { 0: { activated: false }, 1: { activated: true } }, unlocks: { '1:core:mage-fireball': true }, payments: {} } },
});
test('存檔的職業寫成職業 id，玩家識別不變', () => {
  const s = Codec.encodeSave(runtime(), tables);
  assert.equal(s.jobSaveFormat, 1);
  assert.equal(s.members[0].job, 'mage');
  assert.equal(s.members[0].playerId, 1);
  assert.deepEqual(s.active, [1]);
  assert.equal(s.members[0].bag[0].job, 'warrior');
  assert.equal(s.members[0].bag[0].formJob, 'warrior');
  assert.equal(s.members[0].board.tasks[0].job, 'warrior');
  assert.equal(s.companionProfiles.lorne.job, 'warrior');
  assert.equal(s.buildSystem.plans[1].job, null);
  assert.deepEqual(Object.keys(s.buildSystem.permanent.classes), ['warrior', 'mage']);
  assert.deepEqual(Object.keys(s.buildSystem.permanent.unlocks), ['mage:core:mage-fireball']);
});
test('職業順序改變後讀檔仍是同一職業', () => {
  const s = Codec.encodeSave(runtime(), tables);
  const back = Codec.decodeSave(s, { ...tables, jobs: ['mage', 'warrior'], core: [['mage-fireball'], ['warrior-heavy-strike']], support: [[], []] });
  assert.equal(back.members[0].job, 0);
  assert.equal(back.members[0].bag[0].job, 1);
  assert.deepEqual(Object.keys(back.buildSystem.permanent.unlocks), ['0:core:mage-fireball']);
  assert.deepEqual(back.buildSystem.permanent.classes, { 1: { activated: false }, 0: { activated: true } });
  assert.ok(!('jobSaveFormat' in back));
});
