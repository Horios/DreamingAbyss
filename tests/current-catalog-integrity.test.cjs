'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const d=JSON.parse(fs.readFileSync(path.join(root,'data/balance.json'),'utf8'));
test('passive definitions represent assigned live skills with matching stable adapter indices',()=>{
 const passives=new Map(d.passiveDefinitions.map((x,i)=>[x.id,i]));
 assert.equal(passives.size,d.passiveDefinitions.length,'duplicate passive');
 const assigned=new Set([...d.companions.flatMap(x=>x.passives||[]),...d.skillSystem.classRules.flatMap(r=>[...r.initial,...r.advanced].map(s=>s.skillId).filter(id=>d.skillSystem.definitions.some(s=>s.id===id&&s.type==='passive'))),...(d.skillSystem.equipment?.formRules||[]).map(r=>r.skillId).filter(id=>d.skillSystem.definitions.some(s=>s.id===id&&s.type==='passive'&&!s.disabled))]);
 for(const id of assigned)assert(passives.has(id),'companion refers to missing passive: '+id);
 const definitions=d.skillSystem.definitions.filter(x=>x.type==='passive');
 assert.equal(definitions.length,passives.size);
 for(const sk of definitions)assert.equal(sk.adapter.index,passives.get(sk.id),'skill-system passive adapter is stale: '+sk.id);
});
test('equipment and quest skills retain real references',()=>{
 const forms=new Set(Object.values(d.equipmentForms).flatMap(rows=>rows.flatMap(forms=>forms.map(x=>x.id))));
 const skillIds=new Set(d.skillSystem.definitions.map(x=>x.id));
 for(const row of d.story.gearRewards||[]){assert(forms.has(row.formId),'quest gear form missing: '+row.formId);assert(skillIds.has(row.skillId),'quest equipment skill missing: '+row.skillId);}
 for(const row of d.skillSystem.equipment.pool||[])assert(skillIds.has(row.skillId),'equipment skill missing: '+row.skillId);
 for(const item of d.shopSettings.fixedOffers.entries||[])if(item.type==='item')assert(d.items.some(x=>x.id===item.key),'shop item missing: '+item.key);
});
