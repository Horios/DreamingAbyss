'use strict';
// 永久解鎖紀錄：舊的「技能id-jobN」改回職業技能表的 id；對不到技能的紀錄移除，不讓存檔讀取失敗。
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../js/character/team-model.js');
const classes = [{ skills: [{ id: 'warrior-heavy-strike' }] }, { skills: [{ id: 'mage-fireball' }, { id: 'tutorial_echo' }] }];
const ctx = { classes, supports: [[], [{ id: 'mage-support-a' }]], members: [{ job: 1 }], items: [], progression: null };
const build = unlocks => ({ version: M.VERSION, serial: 2, activeId: 'team-1', plans: [M.blank('team-1', 'A', 1, 2, 3)], permanent: { playerKey: 1, classes: { 1: { activated: true, advanced: false, xp: 0 } }, unlocks, payments: { '1:core:tutorial_echo-job1': true }, gemInstances: {}, gemSerial: 1 } });
test('解鎖紀錄的職業尾碼 id 改回技能表 id，失效紀錄移除', () => {
  const out = M.validate(build({ '1:core:mage-fireball': true, '1:core:tutorial_echo-job1': true, '1:core:removed-skill': true, '1:support:mage-support-a': true, '1:support:removed-support': true }), ctx);
  assert.deepEqual(Object.keys(out.permanent.unlocks).sort(), ['1:core:mage-fireball', '1:core:tutorial_echo', '1:support:mage-support-a']);
  assert.deepEqual(out.permanent.payments, { '1:core:tutorial_echo': true });
});

test('解鎖紀錄的「-job-職業id」尾碼也改回技能表 id', () => {
  const ids = [{ id: 'warrior' }, { id: 'mage' }];
  const named = classes.map((c, i) => ({ ...c, ...ids[i] }));
  const out = M.validate(build({ '1:core:tutorial_echo-job-mage': true }), { ...ctx, classes: named });
  assert.deepEqual(Object.keys(out.permanent.unlocks), ['1:core:tutorial_echo']);
});
