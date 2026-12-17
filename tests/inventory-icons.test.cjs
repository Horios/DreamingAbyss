const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const M=require('../js/ui/inventory-icon-model.js');
const root=path.resolve(__dirname,'..');
const published=JSON.parse(fs.readFileSync(path.join(root,'data/balance.json')));
test('all existing icon-bearing inventory categories and gathering inputs/outputs are selectable',()=>{
 const doc=structuredClone(published);doc.companions[0].unlockCondition={type:'ticket',price:100,chance:.1};
 const ids=new Set(M.entries(doc).map(x=>x.id));
 for(const item of doc.items)assert(ids.has('item:'+item.id));
 for(const token of doc.companionTokens.catalog)assert(ids.has('token:'+token.id));
 for(const id of ['item:level_scroll','item:companion-ticket-'+doc.companions[0].id,'gem:gem-attack-1','gem:gem-speed-1','gem:gem-crit-1',...['鍛鐵','粉塵','以太鍛鐵','光輝碎塊'].map(k=>'material:'+k)])assert(ids.has(id),id);
 assert.equal(M.fallback('item','speed4_30m',{type:'timedBoost'}),'lucide:ticket');
});
