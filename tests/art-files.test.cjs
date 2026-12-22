'use strict';
// 程式與樣式引用的圖檔都必須存在；缺圖時遊戲只會顯示空白，不會報錯。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),missing=list=>[...new Set(list)].filter(f=>!fs.existsSync(path.join(root,'data/art',f+'.webp')));
const all=(text,re)=>[...text.matchAll(re)].map(m=>m[1]);

test('道具、裝備與技能圖示表的檔案都存在',()=>{
 const items=all(read('js/ui/item-art.js'),/'((?:eq|mat|tok|item)_[\w-]*\w)'/g).filter(n=>!n.endsWith('_')),skills=all(read('js/ui/skill-art.js'),/'(sk_\w+)'/g);
 assert.ok(items.length&&skills.length);assert.deepEqual(missing(items.map(n=>'items/'+n).concat(skills.map(n=>'skills/'+n))),[]);
});
test('怪物、頭像、戰鬥背景與城鎮場景的檔案都存在',()=>{
 const set=(file,name)=>JSON.parse(read(file).match(new RegExp(name+'=new Set\\((\\[[^\\]]*\\])'))[1].replaceAll("'",'"'));
 const fields=all(read('js/ui/seconds-battle.js').match(/FIELD_BACKGROUNDS=Object\.freeze\(\{([\s\S]*?)\n \}\)/)[1],/(?:normal|boss):'([\w-]+)'/g),css=read('css/tabletop-paper.css');
 assert.ok(fields.length);for(const f of fields)assert.ok(css.includes('data-field-bg="'+f+'"'),f);
 assert.deepEqual(missing([...set('js/ui/battle-summary.js','MONSTER_PAINTINGS').map(id=>'monsters/'+id),...set('js/ui/character-avatars.js','PAINTED').map(id=>'portraits/'+id),...set('js/ui/town-hub.js','TOWN_ART').map(id=>'town/'+id),...fields.map(f=>'backgrounds/'+f)]),[]);
});
test('樣式表與程式直接寫出路徑的圖檔都存在',()=>{
 const files=[];(function walk(d){for(const e of fs.readdirSync(path.join(root,d),{withFileTypes:true})){const p=d+'/'+e.name;if(e.isDirectory())walk(p);else if(/\.(js|css)$/.test(p))files.push(p);}})('js');for(const f of fs.readdirSync(path.join(root,'css')))files.push('css/'+f);
 const refs=files.flatMap(f=>all(read(f),/data\/art\/([\w\/-]+)\.webp/g));assert.ok(refs.length);assert.deepEqual(missing(refs),[]);
});
