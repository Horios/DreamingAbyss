'use strict';
// 裝備以外型 id 存檔（formId），執行期用外型在表內的序號。
const test = require('node:test');
const assert = require('node:assert/strict');
const Codec = require('../js/core/save-id-codec.js');
const forms = [[['long-sword', 'great-axe'], ['iron-armor']], [['wooden-staff']], [[], [], [], ['thief-gloves', 'stone-heart']]];
const tables = { maps: ['map-a'], jobs: ['warrior', 'mage'], forms, core: [['warrior-heavy-strike'], ['mage-fireball']], support: [[], []] };
const runtime = () => ({ version: 3, map: 0, members: [{ job: 0, map: 0, bag: [{ id: 'a', slot: 0, rar: 1, job: 0, form: 1 }, { id: 'b', slot: 3, rar: 0, job: 0, formJob: 2, form: 1 }] }] });
test('裝備外型存成外型 id', () => {
  const s = Codec.encodeSave(runtime(), tables);
  assert.equal(s.formSaveFormat, 1);
  assert.equal(s.members[0].bag[0].formId, 'great-axe');
  assert.ok(!('form' in s.members[0].bag[0]));
  assert.equal(s.members[0].bag[1].formId, 'stone-heart');
});
test('外型順序改變後讀檔仍是同一外型；刪除的外型改用第一個', () => {
  const s = Codec.encodeSave(runtime(), tables);
  const moved = [[['great-axe', 'long-sword'], ['iron-armor']], [['wooden-staff']], [[], [], [], ['stone-heart']]];
  const back = Codec.decodeSave(s, { ...tables, forms: moved });
  assert.equal(back.members[0].bag[0].form, 0);
  assert.equal(back.members[0].bag[1].form, 0);
  const s2 = Codec.encodeSave(runtime(), tables);
  const gone = Codec.decodeSave(s2, { ...tables, forms: [[['long-sword'], ['iron-armor']], [['wooden-staff']], [[], [], [], ['thief-gloves']]] });
  assert.equal(gone.members[0].bag[0].form, 0);
  assert.ok(!('formId' in gone.members[0].bag[0]));
});
test('寫入再讀回相同', () => {
  const back = Codec.decodeSave(Codec.encodeSave(runtime(), tables), tables);
  assert.deepEqual(back.members[0].bag, runtime().members[0].bag);
});
test('BOSS 裝備的家族存成家族 id，讀檔換回位置', () => {
  const data = { version: 3, map: 0, members: [{ job: 0, map: 0, bag: [{ id: 'x', slot: 2, rar: 2, job: 0, boss: 2, region: 0 }] }] };
  const s = Codec.encodeSave(data, tables);
  assert.equal(s.members[0].bag[0].boss, 'dusk-hex');
  assert.equal(s.members[0].bag[0].region, 'map-a');
  const back = Codec.decodeSave(s, tables);
  assert.equal(back.members[0].bag[0].boss, 2);
  assert.equal(back.members[0].bag[0].region, 0);
});
