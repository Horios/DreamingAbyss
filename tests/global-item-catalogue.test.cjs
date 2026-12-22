const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const M=require('../js/ui/inventory-icon-model.js');
const root=path.resolve(__dirname,'..');
const published=JSON.parse(fs.readFileSync(path.join(root,'data/balance.json')));
test('combined hierarchy, source, use, weapon, region, state, text and numeric sorting filter real definitions',()=>{
 assert(M.query(published,{hierarchy:['素材'],search:'以太鍛鐵'}).length>0);assert.equal(M.query(published,{sources:['gather']}).length,0);
 assert(M.query(published,{hierarchy:['裝備'],job:'1',slot:'1',weapon:'axe'}).every(r=>r.slot===0&&r.jobs.includes(0)&&r.weaponTypes.includes('axe')));
 const sorted=M.query(published,{hierarchy:['消耗品'],sort:'price',direction:'desc'}).map(r=>M.economics(published,r).sellPrice);assert.deepEqual(sorted,[...sorted].sort((a,b)=>b-a));
 assert.equal(M.query(published,{status:'warning'}).length,0);const unsaleable=saleEnabled=>{const d=structuredClone(published),item=d.items[0];d.inventoryIcons=d.inventoryIcons.filter(r=>!(r.kind==='item'&&r.key===item.id));d.inventoryIcons.push({kind:'item',key:item.id,iconType:'auto',saleEnabled});return M.query(d,{status:'unsaleable'}).some(r=>r.kind==='item'&&r.key===item.id);};assert.equal(unsaleable(false),true);assert.equal(unsaleable(true),false);
 const d=structuredClone(published);d.inventoryIcons.push({kind:'material',key:'光輝碎塊',iconType:'auto',categoryPath:['素材','自訂製作材料'],tags:['藥草'],displayName:'治療葉'});assert.equal(M.query(d,{hierarchy:['素材','自訂製作材料'],search:'治療葉 藥草',status:'custom'}).length,1);
});
