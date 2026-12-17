const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const files=[];
(function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(p.endsWith('.js'))files.push(p);}})(path.join(root,'js'));
// id 已是字串：不得再把 id 轉成數字比對，也不得用減法排序 id（字串相減得到 NaN）。
test('字串 id 不轉數字、不用減法排序',()=>{
 const bad=[];
 for(const f of files)fs.readFileSync(f,'utf8').split('\n').forEach((line,i)=>{
  if(line.includes('index-ok'))return;
  if(/\.has\(Number\((id|key|k)\)\)/.test(line)||/\ba\.id-b\.id\b/.test(line))bad.push(path.relative(root,f)+':'+(i+1));
 });
 assert.deepEqual(bad,[]);
});
test('粉塵掉落 id 用地圖 id',()=>{
 const d=require('../data/balance.json');
 const bad=d.balanceSettings.drops.entries.map(r=>r.id).filter(id=>/^base_dust_map\d/.test(id));
 assert.deepEqual(bad,[]);
});
