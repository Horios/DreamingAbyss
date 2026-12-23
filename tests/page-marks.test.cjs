'use strict';
// 外層容器（body、#app、main、戰場與戰報外框）不可用 :has()：戰鬥中每插入一個傷害數字或一行戰報，瀏覽器都會重算整頁樣式。
// 改用 js/ui/page-marks.js 在畫面重建時寫入的 data-holds。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),M=require('../js/ui/page-marks.js');
const css=fs.readdirSync(path.join(root,'css')).filter(f=>f.endsWith('.css')).map(f=>[f,fs.readFileSync(path.join(root,'css',f),'utf8').replace(/\/\*[\s\S]*?\*\//g,'')]);

test('外層容器的樣式不使用 :has()',()=>{
 const outer=/(?:^|[\s>+~,{}(])(?:body|#app|main|\.layout|\.text-battle-layout|\.party-combat|\.global-battle-journal)(?:[.#[][^\s>+~,{}():]*)*:(?:has|not\(:has)\(/g;
 const hits=css.flatMap(([f,t])=>[...t.matchAll(outer)].map(m=>f+': '+t.slice(m.index,m.index+80).trim()));
 assert.deepEqual(hits,[]);
});
test('樣式使用的 data-holds 記號都有定義，定義的記號都有樣式使用',()=>{
 const used=new Set(css.flatMap(([,t])=>[...t.matchAll(/\[data-holds~="([\w-]+)"\]/g)].map(m=>m[1])));
 assert.deepEqual([...used].sort(),[...Object.keys(M.APP),...Object.keys(M.MAIN)].sort());
});
test('記號只列出容器內找得到的內容',()=>{
 const box=found=>({querySelector:s=>found.includes(s)?{}:null});
 assert.equal(M.tokens(box([]),M.MAIN),'');
 assert.equal(M.tokens(box([M.MAIN['seconds-battlefield'],M.MAIN['lesson-task']]),M.MAIN),'seconds-battlefield lesson-task');
});
