'use strict';
// 舊存檔的離線戰鬥效果以職業位置與輔助技能位置記錄，讀入時換成成員與技能 id。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../js/combat/offline-exploration.js'), 'utf8');
const body = /function currentEffect\(e\)\{[\s\S]*?\n \}/.exec(source)[0];
const currentEffect = new Function('skillIdAt', `${body} return currentEffect;`)((job, kind, i) => [['warrior-armor-break-roar']][job]?.[i]);

test('舊的戰鬥效果換成成員與技能 id，新格式原樣通過', () => {
  assert.deepEqual(currentEffect({ source: 0, sourceKey: 'lorne', skill: 0, kind: 'fracture' }), { source: 'lorne', skill: 'warrior-armor-break-roar', kind: 'fracture' });
  assert.deepEqual(currentEffect({ source: 7, sourceKey: 7, skill: 'poison' }), { source: 7, skill: 'poison' });
  const now = { source: 'lorne', skill: 'warrior-armor-break-roar' };
  assert.equal(currentEffect(now), now);
});
