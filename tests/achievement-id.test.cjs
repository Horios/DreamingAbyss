'use strict';
// 成就 id 以地圖 id 組成（CLAUDE.md R2）。
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../js/character/achievement-model.js');
test('成就 id 用地圖 id，parse 取回地圖 id', () => {
  assert.equal(A.id('map-outer-wilds', 'boss', 1000), 'region-map-outer-wilds-boss-1000');
  assert.deepEqual(A.parse('region-map-outer-wilds-boss-1000'), { mapId: 'map-outer-wilds', kind: 'boss', count: 1000 });
  assert.deepEqual(A.parse('region-map-nameless-forest-open'), { mapId: 'map-nameless-forest', kind: 'open', count: 0 });
  assert.equal(A.parse('region-0-open'), null);
  const rows = A.catalog([{ id: 'map-b', name: 'B' }, { id: 'map-a', name: 'A' }]);
  assert.equal(rows[0].id, 'region-map-b-open');
  assert.equal(rows.find(r => r.id === 'region-map-a-open').mapIndex, 1);
});
