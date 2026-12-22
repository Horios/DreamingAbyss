'use strict';
// 夥伴 id 是字串：放進事件屬性時須用 keyArg／keyLiteral 加上引號，否則點擊時會被當成變數名稱。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..','js'),files=fs.readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.js'));
function unquoted(source){
 const names=new Set([...source.matchAll(/\b(\w+)=memberKey\(/g)].map(m=>m[1])),out=[];
 for(const m of source.matchAll(/\son\w+="[^"]*?[(,]\$\{(?:memberKey\(|(\w+)\})/g))if(!m[1]||names.has(m[1]))out.push(m[0].trim());
 return out;
}
test('事件屬性中的成員 id 都有加引號',()=>{
 assert.deepEqual(unquoted('const mk=memberKey(h);`<i onclick="a(${mk},1)">`').length,1);
 assert.deepEqual(unquoted('const mk=memberKey(h);`<i data-k="${mk}" onclick="a(${keyArg(h)},1)">`'),[]);
 for(const f of files)assert.deepEqual(unquoted(fs.readFileSync(path.join(root,f),'utf8')),[],f);
});
