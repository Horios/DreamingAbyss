'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
function navigation(){
 const ctx={structuredClone,EmberwildSteps:{wrap(){}},state:null,balanceSourceText:()=>'null',exportableBalance:()=>({}),validateBalanceConfig:x=>x,applyBalanceConfig:()=>true,localStorage:{getItem:()=>null,setItem(){}}};
 ctx.globalThis=ctx;vm.createContext(ctx);vm.runInContext(read('js/ui/page-trail-model.js'),ctx);vm.runInContext(read('js/ui/navigation-tree.js'),ctx);return ctx.EmberwildNavigation;
}
const plain=x=>JSON.parse(JSON.stringify(x)),ids=d=>d.groups.map(g=>[g.id,g.pages.map(p=>p.id)]);
const N=navigation(),published=JSON.parse(read('data/balance/interface/navigation.json'));

test('the published navigation matches the built-in layout',()=>{
 assert.deepEqual(plain(N.normalize(published)),plain(N.defaults()));
});
test('the backpack is a category of its own and every category fits the phone bar',()=>{
 const d=plain(N.defaults());
 assert.deepEqual(d.groups.find(g=>g.pages.some(p=>p.id==='equipment')).pages.map(p=>p.id),['equipment']);
 assert(d.groups.length<=5);
});
test('every page appears exactly once',()=>{
 const all=plain(N.defaults()).groups.flatMap(g=>g.pages.map(p=>p.id));
 assert.deepEqual([...all].sort(),Object.keys(N.PAGES).sort());
});
test('a custom layout saved before this change is kept as designed',()=>{
 const old={version:1,groups:[['explore','探索',['battle']],['team','整備',['roster','worn','equipment','skills','talents','character','partnerRoster']],['town','城鎮',['town']],['missions','任務',['story-main','story-side','story-npc','quests']],['codex','圖鑑',['bestiary']]].map(([id,label,pages])=>({id,label,expanded:false,pages:pages.map(id=>({id,label:id}))}))};
 assert.deepEqual(ids(plain(N.normalize(old))),ids(old));
});
test('a layout without the bestiary gains it in the mission category',()=>{
 const doc=plain(N.defaults());for(const g of doc.groups)g.pages=g.pages.filter(p=>p.id!=='bestiary');
 assert.equal(plain(N.normalize(doc)).groups.find(g=>g.id==='missions').pages.at(-1).id,'bestiary');
});
