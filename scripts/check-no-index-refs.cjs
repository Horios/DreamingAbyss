#!/usr/bin/env node
'use strict';
// 掃描 js/，禁止以陣列位置引用技能、地圖、怪物、成就，以及最終關卡殘留。
// 確實需要索引的行在行尾加 `// index-ok: 原因` 豁免。
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const RULES = [
  [/\bbyPosition\s*\(/, 'byPosition('],
  [/\b(SKILL_ELEMENTS|SUPPORT_ELEMENTS|REGION_ELEMENTS|ORIGINAL_RACES)\b/, '位置對照表'],
  [/\b(mi|map|region|mapIndex)\s*[!=]==\s*6\b|\bmi\s*>\s*6\b/, '地圖索引比較'],
  [/\bLEGACY_GATE_INDEX\b/, 'LEGACY_GATE_INDEX'],
  [/\.skills\[(\d+|i|j|index|idx)\]/, '以索引取技能'],
  [/\b(isFinalMap|worldIsFinalMap\w*|finalBoss)\b/, '最終關卡'],
  [/\.has\(Number\((id|key|k|pid|cid)\)\)/, '字串 id 轉數字比對'],
  [/\ba\.id\s*-\s*b\.id\b/, '以減法排序 id'],
  [/['"`]map\d+_(mob|boss|elite)/, '位置型怪物 id'],
  [/['"`]region-\d+-(open|elite|boss)/, '位置型成就 id'],
  [/\$\{(mi|mapIndex|map)\}_|['"]map['"]\s*\+\s*(mi|i|mapIndex)\b/, '以地圖位置組 id'],
  [/\bMAPS\[Number\(\w+\.key\)/, '條件的地圖 id 當成位置（改用 mapRef）'],
  [/['"]-job['"]\s*\+/, '技能 id 帶職業位置（改用 -job-職業id）'],
  [/\.map\d\b/, '以 map0、map1 讀取地圖資料'],
  [/\.kind===(id|i|gem|type)%\d|pick\([^)]*\)\.key\)\|\|0|GemSellPrice\(Number\(/, '以位置比對寶石（改用 gem-ids.js）'],
  // 以地圖位置當 key 寫進存檔的資料：必須在 save-id-codec 的 eachMapKeyed 轉換，並在該行加 index-ok 註明。
  [/\.(eliteKills|bossKills|visits|explore|remainders|regions)(\?\.)?\[[^\]]+\]\s*(\?\?)?=(?!=)|\[(String\()?party\.map\)?\]\s*(\?\?)?=(?!=)|\b(party\.)?map\s*\+\s*['"]:['"]/, '以地圖位置為存檔 key'],
];

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? files(p) : e.name.endsWith('.js') ? [p] : [];
  });
}

const hits = [];
for (const file of files(path.join(ROOT, 'js'))) {
  fs.readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    if (line.includes('index-ok:')) return;
    for (const [re, label] of RULES) if (re.test(line)) hits.push(`${path.relative(ROOT, file)}:${i + 1} ${label}`);
  });
}
if (hits.length) {
  console.error(`check-no-index-refs: ${hits.length} 處違規`);
  for (const h of hits) console.error('  ' + h);
  process.exit(1);
}
console.log('check-no-index-refs: ok');
