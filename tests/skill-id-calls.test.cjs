'use strict';
// 技能函式一律傳技能 id。位置轉 id 只允許出現在技能表本身與舊存檔轉換；
// v0.334 曾有一處把 id 當位置查詢，三個天賦因此失效而沒有任何錯誤訊息。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '../js');
const ALLOWED = ['core/core-game.js', 'core/save-validation.js', 'combat/battle-configuration.js', 'combat/offline-exploration.js'];
const files = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(path.join(dir, e.name)) : e.name.endsWith('.js') ? [path.join(dir, e.name)] : []);

test('skillIdAt 只用在技能表與舊存檔轉換', () => {
  const users = files(ROOT).filter(f => /\bskillIdAt\(/.test(fs.readFileSync(f, 'utf8'))).map(f => path.relative(ROOT, f).split(path.sep).join('/'));
  assert.deepEqual(users.sort(), [...ALLOWED].sort());
});

test('技能圖對照表只列現有技能，圖檔都存在', () => {
  const source = fs.readFileSync(path.join(ROOT, 'ui/skill-art.js'), 'utf8');
  const table = Object.fromEntries([...source.matchAll(/^ {4}'([a-z0-9_-]+)':'(sk_\w+)',?$/gm)].map(m => [m[1], m[2]]));
  const { skillSystem } = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/balance.json'), 'utf8'));
  const ids = new Set(skillSystem.definitions.map(sk => sk.id));
  assert.deepEqual(Object.keys(table).filter(id => !ids.has(id)), [], '對照表有已不存在的技能');
  for (const file of Object.values(table)) assert.ok(fs.existsSync(path.join(__dirname, `../data/art/skills/${file}.webp`)), file);
});
