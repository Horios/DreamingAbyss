'use strict';
// 存檔以技能 id 為 key（CLAUDE.md R5、R8）。
const test = require('node:test');
const assert = require('node:assert/strict');
const Codec = require('../js/core/save-id-codec.js');

const tables = {
  core: [['warrior-heavy-strike', 'warrior-taunt', 'warrior-unyielding'], ['mage-fireball', 'mage-curse']],
  support: [['warrior-armor-break-roar'], ['mage-support-a', 'mage-support-b']],
};
const hero = () => ({ job: 0, skills: [2, 0, 1], active: [0, null], procSlots: [null], sockets: { 'warrior-unyielding': 'gem-1' }, supportLevels: { 'warrior-armor-break-roar': 3 }, supportSlots: [0, null] });
const party = () => ({ version: 3, members: [hero()], buildSystem: { plans: [{ id: 'team-1', ...hero() }], permanent: { unlocks: { '0:core:0': true, '0:support:0': true }, payments: { '0:core:2': true } } } });

test('T9 存檔的 skills、sockets 是以技能 id 為 key 的物件，active 是 id 陣列', () => {
  const saved = Codec.encodeSave(party(), tables);
  const h = saved.members[0];
  assert.deepEqual(h.skills, { 'warrior-heavy-strike': 2, 'warrior-unyielding': 1 });
  assert.deepEqual(h.active, ['warrior-heavy-strike', null]);
  assert.deepEqual(h.sockets, { 'warrior-unyielding': 'gem-1' });
  assert.deepEqual(h.supportLevels, { 'warrior-armor-break-roar': 3 });
  assert.deepEqual(h.supportSlots, ['warrior-armor-break-roar', null]);
  assert.deepEqual(saved.buildSystem.plans[0].skills, h.skills);
  assert.deepEqual(Object.keys(saved.buildSystem.permanent.unlocks), ['0:core:warrior-heavy-strike', '0:support:warrior-armor-break-roar']);
  const text = JSON.stringify(saved);
  assert.ok(!/"skills":\[/.test(text) && !/"active":\[\d/.test(text), '存檔仍有位置陣列');
});

test('T9 encode 後 decode 回到相同的執行期資料', () => {
  assert.deepEqual(Codec.decodeSave(Codec.encodeSave(party(), tables), tables), party());
});

test('T10 存檔驗證拒絕不存在的技能 id 與數字索引', () => {
  const saved = Codec.encodeSave(party(), tables);
  const unknown = structuredClone(saved); unknown.members[0].skills['no-such-skill'] = 1;
  assert.throws(() => Codec.decodeSave(unknown, tables), /不存在/);
  const numeric = structuredClone(saved); numeric.members[0].active = [0, null];
  assert.throws(() => Codec.decodeSave(numeric, tables), /技能 id/);
  const arrays = structuredClone(saved); arrays.members[0].skills = [1, 0, 0];
  assert.throws(() => Codec.decodeSave(arrays, tables), /不可使用陣列/);
  const unlock = structuredClone(saved); unlock.buildSystem.permanent.unlocks['0:core:ghost'] = true;
  assert.throws(() => Codec.decodeSave(unlock, tables), /不存在/);
});

test('T11 技能表順序打亂後存檔仍對應同一批技能', () => {
  const saved = Codec.encodeSave(party(), tables);
  const shuffled = { core: tables.core.map(l => [...l].reverse()), support: tables.support.map(l => [...l].reverse()) };
  const h = Codec.decodeSave(saved, shuffled).members[0];
  const levels = Object.fromEntries(shuffled.core[0].map((id, i) => [id, h.skills[i]]));
  assert.deepEqual(levels, { 'warrior-unyielding': 1, 'warrior-taunt': 0, 'warrior-heavy-strike': 2 });
  assert.equal(shuffled.core[0][h.active[0]], 'warrior-heavy-strike');
  assert.equal(h.sockets['warrior-unyielding'], 'gem-1');
});
