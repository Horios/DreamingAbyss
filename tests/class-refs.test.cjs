'use strict';
// 平衡資料的職業引用：資料用職業 id，載入時轉成執行期位置，匯出時轉回。
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../js/character/class-refs.js');
// 載入各系統的純模型，讓 inspect 跑到與遊戲相同的系統驗證。
for (const f of ['../js/items/gem-ids.js', '../js/skills/skill-system-model.js', '../js/combat/seconds-schema.js', '../js/story/story-model.js']) require(f);
const D = require('../js/balance/balance-document.js');
const published = () => structuredClone(require('../data/balance.json'));

test('轉成執行期再轉回，與發布資料完全相同', () => {
  const d = published();
  assert.deepEqual(R.toData(R.toRuntime(structuredClone(d))), d);
});
test('執行期資料的職業引用都是位置，重複轉換結果不變', () => {
  const run = R.toRuntime(published());
  const jobs = [...run.companions.map(c => c.job), ...run.skillSystem.classRules.map(r => r.job), ...run.balanceSettings.combat.seconds.classes.map(c => c.job),
    ...run.shopSettings.equipmentStages.flatMap(s => s.entries.map(e => e.job)), ...run.equipmentForms.flat(2).flatMap(f => f.wearableJobs || []),
    ...run.skillSystem.definitions.flatMap(s => [...(s.jobs || []), ...(s.adapter ? [s.adapter.job] : [])])];
  assert.ok(jobs.length > 0);
  assert.ok(jobs.every(j => Number.isInteger(j) && j >= 0 && j < run.classes.length), JSON.stringify(jobs.filter(j => !Number.isInteger(j))));
  assert.deepEqual(R.toRuntime(structuredClone(run)), run);
});
test('資料裡的職業引用都是職業 id', () => {
  const d = published(), ids = d.classes.map(c => c.id);
  assert.ok(ids.every(id => typeof id === 'string' && !/^\d+$/.test(id)));
  assert.ok(d.companions.every(c => ids.includes(c.job)));
  assert.ok(d.skillSystem.classRules.every(r => ids.includes(r.job)));
});
test('發布資料通過系統驗證，且驗證不修改傳入的資料', () => {
  const d = published(), before = JSON.stringify(d);
  assert.deepEqual(D.inspect(d), []);
  assert.equal(JSON.stringify(d), before);
});
test('不存在的職業 id 會被系統驗證擋下', () => {
  const d = published();
  d.balanceSettings.combat.seconds.classes[0].job = 'no-such-class';
  assert.ok(D.inspect(d).some(x => x.field === 'balanceSettings.combat.seconds'));
});
test('BOSS 家族：資料用家族 id，執行期用位置', () => {
  const d = published(), run = R.toRuntime(structuredClone(d));
  assert.ok(d.balanceSettings.maps.catalog.every(m => typeof m.family === 'string'));
  assert.ok(run.balanceSettings.maps.catalog.every(m => Number.isInteger(m.family)));
  assert.ok(run.equipmentPowerSystem.bossAffixes.every(p => /_\d+$/.test(p.id)));
  assert.ok(d.balanceSettings.equipment.exclusiveEnhance.bindings.filter(b => b.equipment.startsWith('boss:')).every(b => /^boss:[a-z]/.test(b.equipment)));
});
test('技能 adapter：核心與輔助技能的位置不存在資料裡，載入時依技能 id 推回', () => {
  const d = published(), run = R.toRuntime(structuredClone(d));
  const all = doc => doc.skillSystem.definitions.flatMap(s => [s.adapter, ...(s.adapters || [])].filter(Boolean).map(a => ({ s, a })));
  assert.deepEqual(all(d).filter(({ a }) => a.kind !== 'passive' && 'index' in a).map(({ s }) => s.id), []);
  for (const { s, a } of all(run)) {
    if (a.kind === 'passive') { assert.ok(Number.isInteger(a.index), s.id); continue; }
    const list = a.kind === 'core' ? run.classes[a.job].skills : run.supportSkills[a.job];
    const row = list[a.index];
    assert.ok(row && (row.id === s.id || row.id === s.id + '-job-' + run.classes[a.job].id || row.sharedId === s.id), s.id + ' ' + a.kind + ' ' + a.job + ':' + a.index);
  }
});
test('新手禮包與 BOSS 詞綴設定：資料用 id，執行期補回位置', () => {
  const d = published(), run = R.toRuntime(structuredClone(d));
  assert.deepEqual(Object.keys(d.starterPacks), d.classes.map(c => c.id));
  for (const [job, pack] of d.classes.map(c => d.starterPacks[c.id]).entries()) for (const [i, e] of pack.entries()) {
    assert.equal(typeof e.formId, 'string');
    assert.ok(!('group' in e) && !('form' in e) && !('slot' in e));
    const r = run.starterPacks[job][i];
    assert.equal(run.equipmentForms[r.group][r.slot][r.form].id, e.formId);
  }
  assert.ok(d.equipmentPowerSystem.bossAffixes.every(p => typeof p.family === 'string'));
  assert.ok(run.equipmentPowerSystem.bossAffixes.every(p => Number.isInteger(p.family) && p.id.endsWith('_' + p.family)));
});
test('依職業分組的表在資料裡以職業 id 為 key，執行期依職業順序排成陣列', () => {
  const d = published(), run = R.toRuntime(structuredClone(d)), ids = d.classes.map(c => c.id);
  for (const k of ['supportSkills', 'starterPacks', 'starterPackItems']) {
    assert.deepEqual(Object.keys(d[k]), ids, k);
    assert.ok(Array.isArray(run[k]) && run[k].length === ids.length, k);
    ids.forEach((id, i) => assert.deepEqual(run[k][i], R.toRuntime(structuredClone(d))[k][i]));
  }
  assert.deepEqual(Object.keys(d.equipmentForms), [...ids, 'shared']);
  assert.equal(run.equipmentForms.length, ids.length + 1);
  assert.equal(run.equipmentForms[ids.length][3][0].id, d.equipmentForms.shared[3][0].id);
  // 職業順序改變：每個職業仍拿到自己的表
  const swapped = structuredClone(d); swapped.classes.reverse();
  const r2 = R.toRuntime(swapped);
  assert.equal(r2.supportSkills[0][0]?.id, d.supportSkills[ids.at(-1)][0]?.id);
  assert.equal(r2.equipmentForms[0][0][0].id, d.equipmentForms[ids.at(-1)][0][0].id);
});
test('職業等級加成 classBonus 以職業 id 為 key，執行期依職業順序排成陣列', () => {
  const d = published(), ids = d.classes.map(c => c.id), t = d.balanceSettings.progression.characterLevel.classBonus;
  assert.deepEqual(Object.keys(t), ids);
  const run = R.toRuntime(structuredClone(d)).balanceSettings.progression.characterLevel.classBonus;
  ids.forEach((id, i) => assert.deepEqual(run[i], t[id]));
  const swapped = structuredClone(d); swapped.classes.reverse();
  assert.deepEqual(R.toRuntime(swapped).balanceSettings.progression.characterLevel.classBonus[0], t[ids.at(-1)]);
});
