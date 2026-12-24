'use strict';
// 存檔以技能 id 為 key（CLAUDE.md R5、R8）。
const test = require('node:test');
const assert = require('node:assert/strict');
const Codec = require('../js/core/save-id-codec.js');

const tables = {
  core: [['warrior-heavy-strike', 'warrior-taunt', 'warrior-unyielding'], ['mage-fireball', 'mage-curse']],
  support: [['warrior-armor-break-roar'], ['mage-support-a', 'mage-support-b']],
};
const hero = () => ({ job: 0, skills: { 'warrior-heavy-strike': 2, 'warrior-unyielding': 1 }, active: ['warrior-heavy-strike', null], procSlots: [null], sockets: { 'warrior-unyielding': 'gem-1' }, supportLevels: { 'warrior-armor-break-roar': 3 }, supportSlots: ['warrior-armor-break-roar', null] });
const party = () => ({ version: 3, members: [hero()], buildSystem: { plans: [{ id: 'team-1', ...hero() }], permanent: { unlocks: { '0:core:warrior-heavy-strike': true, '0:support:warrior-armor-break-roar': true }, payments: { '0:core:warrior-unyielding': true } } } });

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
  assert.throws(() => Codec.decodeSave(arrays, tables), /必須是物件/);
  // 永久解鎖也記錄職業技能表以外的技能（裝備、教學、怪物技能），不可讓整份存檔讀取失敗。
  const unlock = structuredClone(saved); unlock.buildSystem.permanent.unlocks['0:core:tutorial_echo-job0'] = true; unlock.buildSystem.permanent.unlocks['0:support:removed-support'] = true;
  const loaded = Codec.decodeSave(unlock, tables).buildSystem.permanent.unlocks;
  assert.equal(loaded['0:core:tutorial_echo-job0'], true);
  assert.ok(!Object.keys(loaded).some(k => k.includes('removed-support')));
});

test('T11 技能表順序打亂後存檔仍對應同一批技能', () => {
  const saved = Codec.encodeSave(party(), tables);
  const shuffled = { core: tables.core.map(l => [...l].reverse()), support: tables.support.map(l => [...l].reverse()) };
  const h = Codec.decodeSave(saved, shuffled).members[0];
  assert.deepEqual(h.skills, { 'warrior-heavy-strike': 2, 'warrior-unyielding': 1 });
  assert.equal(h.active[0], 'warrior-heavy-strike');
  assert.equal(h.sockets['warrior-unyielding'], 'gem-1');
});

test('T12 舊存檔的解鎖位置 key 讀取時換成技能 id', () => {
  const old = party(); old.buildSystem.permanent.unlocks = { '0:core:0': true, '0:support:0': true }; old.buildSystem.permanent.payments = { '0:core:2': true };
  const saved = Codec.encodeSave(old, tables);
  assert.deepEqual(Object.keys(saved.buildSystem.permanent.unlocks), ['0:core:warrior-heavy-strike', '0:support:warrior-armor-break-roar']);
  assert.deepEqual(Object.keys(saved.buildSystem.permanent.payments), ['0:core:warrior-unyielding']);
  const untagged = Codec.decodeSave(old, tables).buildSystem.permanent;
  assert.deepEqual(Object.keys(untagged.unlocks), ['0:core:warrior-heavy-strike', '0:support:warrior-armor-break-roar']);
  assert.deepEqual(Object.keys(untagged.payments), ['0:core:warrior-unyielding']);
  const current = party();
  assert.equal(Codec.decodeSave(current, tables), current, '已是 id 的執行期資料應原樣通過');
});
