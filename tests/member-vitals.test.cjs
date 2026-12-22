'use strict';
// 戰鬥中招募夥伴：新成員保有生命值；先前存下缺生命值的存檔可以補回。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const source=read('js/core/save-validation.js'),start=source.indexOf('function repairMemberVitals('),end=source.indexOf('function validateSave(');
const ctx={CLASSES:[{},{}],initial:()=>({hp:30})};vm.createContext(ctx);
vm.runInContext(source.slice(start,end)+';globalThis.repair=repairMemberVitals;',ctx);
const plain=v=>JSON.parse(JSON.stringify(v));
test('只補夥伴缺少的生命與護盾，戰鬥快照同步，原物件不變',()=>{
 const save={members:[{job:0,hp:12,shield:0},{job:1,hp:null}],offlineExploration:{combat:{heroes:[{hp:12,shield:0},{}]}}},before=plain(save),out=plain(ctx.repair(save));
 assert.deepEqual(out.members[1],{job:1,hp:30,shield:0});assert.deepEqual(out.offlineExploration.combat.heroes,[{hp:12,shield:0},{hp:30,shield:0}]);
 assert.deepEqual(out.members[0],before.members[0]);assert.deepEqual(plain(save),before);
});
test('完整的存檔原樣交回；主角缺值與不合法的數值留給驗證拒絕',()=>{
 for(const members of [[{job:0,hp:1,shield:0},{job:1,hp:0,shield:0}],[{job:0}],[{job:0,hp:1,shield:0},{job:1,hp:-5,shield:0}]]){const save={members};assert.equal(ctx.repair(save),save);}
});
test('配置變更後還原生命值時略過新加入的成員',()=>{
 const text=read('js/character/team-runtime.js'),restore=text.match(/party\.members\.forEach\(\(x,i\)=>\{if\(i<old\.hp\.length\)\{[^}]*\}\}\);/)?.[0];assert.ok(restore);
 const c={party:{members:[{hp:9,shield:3},{hp:47,shield:0}]},old:{hp:[5],shield:[1]}};vm.runInNewContext(restore,c);
 assert.deepEqual(plain(c.party.members),[{hp:5,shield:1},{hp:47,shield:0}]);
});
