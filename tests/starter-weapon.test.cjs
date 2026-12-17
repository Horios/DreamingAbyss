'use strict';
// 新手禮包武器：每個職業都送 +5、附稀有攻擊力詞綴的武器，詞綴在目前詞綴池內。
const test = require('node:test');
const assert = require('node:assert/strict');
const doc = require('./balance-runtime-doc.cjs')();
test('新手武器為 +5 且附稀有攻擊力詞綴', () => {
  for (const [job, pack] of doc.starterPacks.entries()) {
    const weapon = pack.find(e => e.slot === 0);
    assert.ok(weapon, doc.classes[job].id);
    assert.equal(weapon.plus, 5);
    assert.deepEqual(weapon.affixes.filter(Boolean).map(a => [a.type, a.rank]), [[0, 2]]);
    const row = doc.balance.affixes.poolBySlotRank[0][2].find(r => r.type === 0);
    assert.ok(weapon.affixes[0].value >= row.min && weapon.affixes[0].value <= row.max);
  }
});
