'use strict';
// 裝備外型以 id 引用（form:<外型id>）：發布資料的掉落、專屬強化對應與裝備掉落都能解析。
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../js/world/drop-rework-model.js');
const MD = require('../js/world/monster-design-model.js');
const doc = require('./balance-runtime-doc.cjs')();
test('外型 id 不含位置', () => {
  const ids = doc.equipmentForms.flat(2).map(f => f.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids.filter(id => /^job\d+-slot\d+-form/.test(id)), []);
});
test('資料不再用 form:<職業>:<部位>:<序號>', () => {
  assert.deepEqual(JSON.stringify(require('../data/balance.json')).match(/"form:\d+:\d+:\d+"/g) || [], []);
});
test('一般裝備掉落池、專屬強化對應與裝備掉落都能解析', () => {
  for (const r of doc.balanceSettings.drops.entries) {
    if (r.type === 'monsterGear') assert.deepEqual(D.ruleIssues(r, { forms: doc.equipmentForms }), [], r.id);
    if (r.type === 'equipment') assert.ok(MD.equipmentRef(r.key, doc), r.id);
  }
  assert.deepEqual(D.exclusiveIssues(doc.balanceSettings.equipment.exclusiveEnhance), []);
  assert.deepEqual(D.parseForm('form:long-sword', doc.equipmentForms), { job: 0, slot: 0, index: 0 });
  assert.equal(D.formKey(0, 0, 0, doc.equipmentForms), 'form:long-sword');
});
test('內建預設資料的專屬強化對應與發布資料一致', () => {
  const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path'), ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/balance/gameplay-defaults.js'), 'utf8') + ';this.D=GAMEPLAY_SETTINGS_DEFAULTS', ctx);
  const key = b => b.equipment + '|' + b.material + '|' + b.monster;
  const defaults = Array.from(ctx.D.equipment.exclusiveEnhance.bindings, key).sort();
  assert.deepEqual(defaults, doc.balanceSettings.equipment.exclusiveEnhance.bindings.map(key).sort());
  assert.equal(D.exclusiveIssues(ctx.D.equipment.exclusiveEnhance).length, 0);
});
