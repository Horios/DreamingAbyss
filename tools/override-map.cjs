#!/usr/bin/env node
/* 全域函式的來源與步驟查詢（只讀檔，不執行遊戲）。

   遊戲由依序載入的一般 script 組成，頂層宣告與 globalThis.X= 都是全域函式。規則：
   - 每個全域函式只有一個本體。
   - 其他系統要在同一個函式加上自己的工作，用 EmberwildSteps.wrap 登記步驟（js/core/steps.js）。

   用法：
     node tools/override-map.cjs                 步驟最多的函式
     node tools/override-map.cjs render save     列出指定函式的本體與每個步驟的位置
     node tools/override-map.cjs --json          輸出全部資料 */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');

function scriptOrder(){
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),files=[];
 for(const m of html.matchAll(/<script\b[^>]*?\b(?:data-balance-src|src)="([^"]+)"/g)){
  const file=m[1].split('?')[0];
  if(file.endsWith('.js')&&!file.endsWith('lucide-catalog.js')&&fs.existsSync(path.join(root,file))&&!files.includes(file))files.push(file);
 }
 return files;
}
const lineOf=(text,index)=>text.slice(0,index).split('\n').length;
const sources=()=>scriptOrder().map(file=>({file,text:fs.readFileSync(path.join(root,file),'utf8')}));

// 頂層函式宣告都寫在行首；模組內部的函式一律縮排。
const TOP=/^(?:async )?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(/gm;
// 整段包在 (()=>{…})() 裡的檔案，函式可能沒有縮排；這些範圍內的宣告都是區域函式。
const blocks=text=>[...text.matchAll(/^\((?:async )?(?:\(\)=>|function)[^\n]*\{$[\s\S]*?^\}\)\(/gm)].map(m=>[m.index,m.index+m[0].length]);
const topLevel=text=>{const inside=blocks(text);return [...text.matchAll(TOP)].filter(m=>!inside.some(([a,b])=>m.index>a&&m.index<b));};
const BODY='\\s*=(?![=>])\\s*(?:async\\s+)?(?:function\\b|\\([^()]*\\)\\s*=>|[A-Za-z_$][\\w$]*\\s*=>)';
const EXPORT=new RegExp('(?<![.\\w$])(?:globalThis|window)\\.([A-Za-z_$][\\w$]*)'+BODY,'g');
const ASSIGN=new RegExp('(?<![.\\w$])([A-Za-z_$][\\w$]*)'+BODY,'g');

/** 每個全域函式的本體位置。 */
function scanBodies(files=sources()){
 const bodies=new Map(),add=(name,file,text,index)=>{if(!bodies.has(name))bodies.set(name,[]);bodies.get(name).push({file,line:lineOf(text,index)});};
 const globals=new Set();
 for(const {text} of files){
  for(const m of topLevel(text))globals.add(m[1]);
  for(const m of text.matchAll(EXPORT))globals.add(m[1]);
  for(const m of text.matchAll(/^(?:var|let) ([A-Za-z_$][\w$]*(?:,[A-Za-z_$][\w$]*)*);/gm))for(const n of m[1].split(','))globals.add(n);
 }
 for(const {file,text} of files){
  for(const m of topLevel(text))add(m[1],file,text,m.index);
  for(const m of text.matchAll(EXPORT))add(m[1],file,text,m.index);
  for(const m of text.matchAll(ASSIGN)){
   const name=m[1];if(!globals.has(name))continue;
   // 同名的區域變數、參數預設值不算。
   if(/(?:\b(?:const|let|var)\s+|[,({]\s*)$/.test(text.slice(Math.max(0,m.index-12),m.index)))continue;
   if(new RegExp('\\b(?:let|const|var)\\s+(?:[^;\\n]*,)?\\s*'+name.replace(/\$/g,'\\$')+'\\b').test(text)&&!new RegExp('^(?:var|let) (?:[\\w$]+,)*'+name.replace(/\$/g,'\\$')+'(?:,[\\w$]+)*;','m').test(text))continue;
   add(name,file,text,m.index);
  }
 }
 return bodies;
}

/** 以 globalThis[名稱]= 動態改寫函式的位置。 */
function scanDynamic(files=sources()){
 return files.flatMap(({file,text})=>file==='js/core/steps.js'?[]:[...text.matchAll(/(?:globalThis|window)\[[^\]]+\]\s*=(?!=)/g)].map(m=>({file,line:lineOf(text,m.index)})));
}

/** 登記步驟的位置；名稱由迴圈或變數決定時 name 為 null。 */
function scanSteps(files=sources()){
 return files.flatMap(({file,text})=>file==='js/core/steps.js'?[]:[...text.matchAll(/EmberwildSteps\.wrap\((?:'([^']+)'|[^,]+),'([^']+)'/g)].map(m=>({name:m[1]||null,id:m[2],file,line:lineOf(text,m.index)})));
}

if(require.main===module){
 const files=sources(),bodies=scanBodies(files),steps=scanSteps(files),ORDER=require('../js/core/step-order.js');
 const args=process.argv.slice(2),names=args.filter(a=>!a.startsWith('--'));
 const at=(name,id)=>steps.find(s=>s.name===name&&s.id===id)||steps.find(s=>!s.name&&s.id===id);
 const idsOf=name=>ORDER[name]||steps.filter(s=>s.name===name).map(s=>s.id);
 if(args.includes('--json'))console.log(JSON.stringify({scripts:files.length,bodies:Object.fromEntries(bodies),steps},null,1));
 else if(names.length)for(const name of names){
  const body=bodies.get(name)||[],ids=idsOf(name);
  console.log(`${name}：${ids.length} 個步驟；越後面的越外層，最先執行`);
  console.log(`   0. [本體] ${body.map(b=>b.file+':'+b.line).join('、')||'找不到（可能是命名空間方法）'}`);
  ids.forEach((id,i)=>{const s=at(name,id);console.log(`  ${String(i+1).padStart(2)}. ${id}  ${s?s.file+':'+s.line:''}`);});
 }else{
  const rows=[...new Set([...Object.keys(ORDER),...steps.map(s=>s.name).filter(Boolean)])].map(name=>[name,idsOf(name).length]).sort((a,b)=>b[1]-a[1]);
  console.log(`${files.length} 個檔案；${bodies.size} 個全域函式；${rows.length} 個有登記步驟`);
  for(const [name,n] of rows.slice(0,25))console.log(`${String(n).padStart(4)}  ${name}`);
 }
}
module.exports={scriptOrder,scanBodies,scanDynamic,scanSteps};
