'use strict';
// 新手禮包武器：每個職業都送 +5、附稀有攻擊力詞綴的武器，詞綴在目前詞綴池內。
const test = require('node:test');
const assert = require('node:assert/strict');
const doc = require('./balance-runtime-doc.cjs')();
test('每個職業都有新手武器，強化值與詞綴在合法範圍', () => {
  const max = doc.balanceSettings.equipment.enhance.maxLevel;
  for (const [job, pack] of doc.starterPacks.entries()) {
    const weapon = pack.find(e => e.slot === 0);
    assert.ok(weapon, doc.classes[job].id);
    assert.ok(Number.isInteger(weapon.plus) && weapon.plus >= 0 && weapon.plus <= max);
    for (const a of weapon.affixes.filter(Boolean)) assert.ok(a.rank >= 0 && a.rank <= 3 && a.value > 0);
  }
});
