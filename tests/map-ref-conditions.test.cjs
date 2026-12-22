'use strict';
// 委託目標與劇情條件的地圖引用：可寫地圖 id；舊的位置數字仍可讀；不存在的地圖 id 被擋下。
const test = require('node:test');
const assert = require('node:assert/strict');
const Q = require('../js/world/quest-design-model.js');
const S = require('../js/story/story-model.js');
const doc = require('./balance-runtime-doc.cjs')();
const maps = doc.balanceSettings.maps.catalog, mapIds = maps.map(m => m.id);
const ctx = { mapCount: maps.length, mapIds };
test('發布資料的委託目標用地圖 id 並通過驗證', () => {
  const objs = doc.balanceSettings.quests.design.side.flatMap(q => q.objectives).filter(o => ['region', 'bossKill', 'eliteKill'].includes(o.type) && o.key !== -1);
  assert.ok(objs.every(o => mapIds.includes(o.key)), JSON.stringify(objs.map(o => o.key)));
  assert.deepEqual(Q.issues(doc.balanceSettings.quests.design, ctx), []);
});
test('委託目標：地圖 id、位置數字、-1 可用；不存在的地圖 id 被擋下', () => {
  const design = structuredClone(doc.balanceSettings.quests.design);
  const o = Q.defaults().side.flatMap(q => q.objectives).find(x => x.type === 'eliteKill');
  design.side = [{ ...Q.defaults().side[0], objectives: [o] }];
  for (const key of [mapIds[0], 0, -1]) { o.key = key; assert.deepEqual(Q.issues(design, ctx), [], String(key)); }
  o.key = 'map-missing';
  assert.ok(Q.issues(design, ctx).some(e => e.includes('需求地圖不存在')));
});
test('劇情地區條件：地圖 id 可用，不存在的地圖 id 被擋下', () => {
  const story = structuredClone(doc.story), stage = story.quests[0].stages[0];
  const run = cond => { stage.conditions = S.group([cond]); return S.issues(story, { maps }).filter(e => e.includes('地區')); };
  assert.deepEqual(run(S.condition('region', mapIds[0], 1)), []);
  assert.deepEqual(run(S.condition('visit', '0', 1)), []);
  assert.ok(run(S.condition('boss', 'map-missing', 1)).length > 0);
});
