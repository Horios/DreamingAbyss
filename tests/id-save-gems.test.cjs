'use strict';
// 寶石以 id 存檔（gem-attack-1），執行期用位置。
const test = require('node:test');
const assert = require('node:assert/strict');
const Codec = require('../js/core/save-id-codec.js');
const G = require('../js/items/gem-ids.js');
const tables = { maps: ['map-a'], core: [['warrior-heavy-strike']], support: [[]] };
const runtime = () => ({
  version: 3, map: 0,
  members: [{ job: 0, map: 0, gems: [1, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0], bag: [{ id: 'g1', slot: 0, skillSockets: { version: 1, count: 2, gems: [3, null] } }], board: { tasks: [{ kind: 'gem', gem: 2, map: 0 }] } }],
  buildSystem: { permanent: { gemInstances: { 'gem-1': 4 } } },
  mailbox: { messages: [{ attachments: [{ type: 'catalogue', kind: 'gem', key: '1', quantity: 1 }] }] },
  regionVouchers: { stacks: [{ snapshotId: 's', map: 0, expectedItems: { 'gem:5': 2, 'material:x': 1 } }] },
});
test('寶石 id 與位置互轉', () => {
  assert.equal(G.idOf(0), 'gem-attack-1');
  assert.equal(G.idOf(8), 'gem-life-2');
  assert.equal(G.index('gem-guard-3'), 14);
  assert.equal(G.index('7'), 7);
  assert.equal(G.index('gem-none-1'), -1);
});
test('存檔的寶石都寫成 id', () => {
  const s = Codec.encodeSave(runtime(), tables);
  assert.deepEqual(s.members[0].gems, { 'gem-attack-1': 1, 'gem-life-2': 2 });
  assert.deepEqual(s.members[0].bag[0].skillSockets.gems, ['gem-life-1', null]);
  assert.equal(s.members[0].board.tasks[0].gem, 'gem-crit-1');
  assert.deepEqual(s.buildSystem.permanent.gemInstances, { 'gem-1': 'gem-guard-1' });
  assert.equal(s.mailbox.messages[0].attachments[0].key, 'gem-speed-1');
  assert.deepEqual(Object.keys(s.regionVouchers.stacks[0].expectedItems), ['material:x', 'gem:gem-attack-2']);
});
test('讀檔換回位置，舊存檔原樣', () => {
  const back = Codec.decodeSave(Codec.encodeSave(runtime(), tables), tables);
  const want = runtime();
  assert.deepEqual(back.members[0].gems, want.members[0].gems);
  assert.deepEqual(back.members[0].bag[0].skillSockets, want.members[0].bag[0].skillSockets);
  assert.equal(back.members[0].board.tasks[0].gem, 2);
  assert.deepEqual(back.buildSystem.permanent.gemInstances, want.buildSystem.permanent.gemInstances);
  assert.equal(back.mailbox.messages[0].attachments[0].key, '1');
  assert.deepEqual(back.regionVouchers.stacks[0].expectedItems, { 'material:x': 1, 'gem:5': 2 });
  assert.ok(!('gemSaveFormat' in back));
});
