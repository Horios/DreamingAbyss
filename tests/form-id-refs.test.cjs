'use strict';
// 裝備外型以 id 引用（form:<外型id>）：發布資料的掉落、專屬強化對應與裝備掉落都能解析。
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../js/world/drop-rework-model.js');
const MD = require('../js/world/monster-design-model.js');
const doc = require('./balance-runtime-doc.cjs')();
test('外型 id 與外型引用都不含位置', () => {
  const ids = doc.equipmentForms.flat(2).map(f => f.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids.filter(id => /^job\d+-slot\d+-form/.test(id)), []);
  assert.deepEqual(JSON.stringify(require('../data/balance.json')).match(/"form:\d+:\d+:\d+"/g) || [], []);
});
test('專屬強化對應與裝備掉落都能解析，外型 id 與位置可互轉', () => {
  for (const r of doc.balanceSettings.drops.entries) {
    if (r.type === 'equipment') assert.ok(MD.equipmentRef(r.key, doc), r.id);
  }
  assert.deepEqual(D.exclusiveIssues(doc.balanceSettings.equipment.exclusiveEnhance), []);
  doc.equipmentForms.forEach((slots, job) => slots.forEach((forms, slot) => forms.forEach((f, index) => {
    assert.deepEqual(D.parseForm('form:' + f.id, doc.equipmentForms), { job, slot, index });
    assert.equal(D.formKey(job, slot, index, doc.equipmentForms), 'form:' + f.id);
  })));
});
