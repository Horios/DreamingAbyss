'use strict';
// 資料契約：技能、地圖、怪物、夥伴一律以穩定字串 id 互相引用（見 CLAUDE.md「新寫法規則」）。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const balance = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/balance.json'), 'utf8'));
const settings = balance.balanceSettings || {};
const ELEMENTS = new Set(['physical', 'fire', 'ice', 'wind', 'light', 'shadow']);
const INDEX_ID = /(core|support|initial|proc|active)\d+$|-job\d+$|^map\d+($|_)|^job\d+-|^partner\d+-|^class\d+-/;

const classSkills = () => (balance.classes || []).flatMap(c => c.skills || []);
const supportSkills = () => Object.values(balance.supportSkills || {}).flat();
const definitions = () => balance.skillSystem?.definitions || [];
const maps = () => settings.maps?.catalog || [];
const monsters = () => settings.monsters?.catalog || [];
const companions = () => balance.companions || [];
const allSkills = () => [...classSkills(), ...supportSkills(), ...definitions()];
const skillIds = () => new Set(allSkills().map(s => s.id));

function walk(value, visit, trail = []) {
  if (Array.isArray(value)) value.forEach((v, i) => walk(v, visit, [...trail, i]));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) { visit(k, v, trail); walk(v, visit, [...trail, k]); }
}

test('T1 沒有 deleted: true 的佔位條目', () => {
  const groups = { definitions: definitions(), classSkills: classSkills(), supportSkills: supportSkills(), companions: companions(), maps: maps(), monsters: monsters() };
  const bad = Object.entries(groups).flatMap(([g, list]) => list.filter(x => x && x.deleted).map(x => `${g}:${x.id}`));
  assert.deepEqual(bad, []);
});

test('T2 每筆條目都有字串 id 且同類不重複', () => {
  for (const [name, list] of Object.entries({ definitions: definitions(), maps: maps(), monsters: monsters(), companions: companions() })) {
    const ids = list.map(x => x.id);
    assert.ok(ids.every(id => typeof id === 'string' && id.length > 0), `${name} 有非字串 id`);
    assert.equal(new Set(ids).size, ids.length, `${name} id 重複`);
  }
  for (const c of balance.classes || []) {
    const ids = (c.skills || []).map(s => s.id);
    assert.equal(new Set(ids).size, ids.length, `職業 ${c.name} 技能 id 重複`);
  }
});

test('T3 id 不含陣列位置', () => {
  const bad = [...allSkills(), ...maps(), ...monsters(), ...companions()].map(x => String(x.id)).filter(id => INDEX_ID.test(id));
  assert.deepEqual([...new Set(bad)], []);
});

test('T4 夥伴技能以 id 引用且 partnerId 指回夥伴', () => {
  const ids = skillIds();
  const byId = new Map(allSkills().map(s => [s.id, s]));
  for (const c of companions()) for (const key of ['core', 'active', 'proc', 'support']) for (const ref of c[key] || []) {
    assert.equal(typeof ref, 'string', `夥伴 ${c.name} ${key} 用了數字索引 ${ref}`);
    assert.ok(ids.has(ref), `夥伴 ${c.name} 引用不存在的技能 ${ref}`);
    const skill = byId.get(ref);
    if (skill && skill.partnerId != null) assert.equal(skill.partnerId, c.id, `${ref} 的 partnerId 不指向 ${c.name}`);
  }
});

test('T5 怪物的地圖引用指向存在的地圖 id', () => {
  const mapIds = new Set(maps().map(m => m.id));
  for (const m of monsters()) {
    assert.ok(!('mapIndex' in m), `怪物 ${m.id} 仍用 mapIndex`);
    assert.ok(mapIds.has(m.mapId), `怪物 ${m.id} 的 mapId 不存在`);
  }
});

test('T6 技能與地圖都帶合法屬性', () => {
  for (const s of allSkills()) if (s.element !== undefined) assert.ok(ELEMENTS.has(s.element), `技能 ${s.id} 屬性 ${s.element}`);
  for (const s of classSkills()) assert.ok(ELEMENTS.has(s.element), `技能 ${s.id} 缺 element`);
  for (const m of maps()) {
    assert.ok(ELEMENTS.has(m.element), `地圖 ${m.id} 缺 element`);
    assert.ok(Array.isArray(m.races) && m.races.length > 0, `地圖 ${m.id} 缺 races`);
  }
});

test('T7 平衡檔沒有最終關卡資料', () => {
  const hits = [];
  walk(balance, (k, v, trail) => {
    if (k === 'finalBoss') hits.push(trail.concat(k).join('.'));
    if (k === 'mapType' && v === 'final') hits.push(trail.concat(k).join('.'));
    if (k === 'kinds' && Array.isArray(v) && v.includes('final')) hits.push(trail.concat(k).join('.'));
  });
  assert.deepEqual(hits, []);
});

test('T8 CONTROL_SKILLS 每筆都對應現存技能', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js/combat/control-status-summon.js'), 'utf8');
  const block = src.match(/CONTROL_SKILLS\s*=\s*\[([\s\S]*?)\n\s*\];/);
  assert.ok(block, '找不到 CONTROL_SKILLS');
  const names = [...block[1].matchAll(/name:\s*'([^']+)'/g)].map(m => m[1]);
  const live = new Set(classSkills().filter(s => !s.deleted).map(s => s.name));
  assert.deepEqual(names.filter(n => !live.has(n)), []);
});

test('T13 同一職業內主角與夥伴技能不同名', () => {
  for (const c of balance.classes || []) {
    const owners = new Map();
    for (const s of c.skills || []) {
      const owner = s.partnerId == null ? 'hero' : `partner:${s.partnerId}`;
      const prev = owners.get(s.name);
      if (prev && prev !== owner) assert.fail(`職業 ${c.name} 的「${s.name}」同時屬於 ${prev} 與 ${owner}`);
      owners.set(s.name, owner);
    }
  }
});
