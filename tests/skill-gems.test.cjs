const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const json=(r,code)=>JSON.parse(r.run('JSON.stringify('+code+')'));
const {loadRuntime}=require('./headless-runtime.cjs');
const root=path.resolve(__dirname,'..');
const game=job=>{
 const r=loadRuntime(root);
 r.run('selectSaveSlot(1);start('+job+');closeModal();');
 return r;
};

test('five identities, three tiers, color mappings and reduced first-tier drop tables',()=>{
 const r=game(0);
 const gems=JSON.parse(r.run('JSON.stringify(GEMS)'));
 assert.equal(gems.length,15);
 assert.deepEqual(gems.slice(0,5).map(g=>g.name.split('・')[0]),['赤焰石','疾風石','靈巧石','生息石','守護石']);
 for(let tier=0;tier<3;tier++)for(let type=0;type<5;type++){
  const id=tier*5+type;
  assert.equal(gems[id].tier,tier+1);
  assert.equal(gems[id].kind,type);
 }
 const doc=JSON.parse(r.run('JSON.stringify(exportableBalance())'));
 const colors=['#EF5D5D','#49B976','#AE83EC','#E8EDF7','#64AAF0'];
 for(let id=0;id<15;id++)assert.equal(doc.inventoryIcons.find(x=>x.kind==='gem'&&x.key===String(id)).color,colors[id%5]);
 const drops=doc.balanceSettings.drops.entries.filter(x=>x.type==='gemPool');
 // v0.181: gem drops +10%.
 // Map gem pools were cut to 1/10 of the former rates.
 assert.deepEqual(drops.find(x=>x.id==='gem_map0_normal').chanceByDifficulty,[.0033,.0066,.011]);
 assert.deepEqual(drops.find(x=>x.id==='gem_map0_elite').chanceByDifficulty,[.0099,.0187,.0297]);
 assert.deepEqual(drops.find(x=>x.id==='gem_map0_boss').chanceByDifficulty,[.0297,.044,.0605]);
 assert.deepEqual(r.errors,[]);
});




test('socket picker opens on click, lists only owned stock and removes depleted choices without selecting another gem',()=>{
 const r=game(0);
 const out=json(r,`(()=>{
  const h=playerHero(),g=findGear(h.equipped[0]),other=findGear(h.equipped[1]);delete g.skillId;
  g.skillSockets={version:1,count:2,gems:[0,null]};h.gems=Array(15).fill(0);
  const before=__EMBERWILD_SKILL_SYSTEM_UI.sockets(g);
  selectEquipmentSocket(g.id,1);const empty=__EMBERWILD_SKILL_SYSTEM_UI.sockets(g);
  const denied=socketEquipmentGem(g.id,1,0),afterDenied=[...g.skillSockets.gems];
  h.gems[5]=1;render();const owned=__EMBERWILD_SKILL_SYSTEM_UI.sockets(g),notAutoSelected=g.skillSockets.gems[1];
  const inserted=socketEquipmentGem(g.id,1,5),depleted=__EMBERWILD_SKILL_SYSTEM_UI.sockets(g);
  const removed=socketEquipmentGem(g.id,1,-1),refunded=__EMBERWILD_SKILL_SYSTEM_UI.sockets(g);
  __EMBERWILD_SKILL_SYSTEM_UI.sockets(other);const returned=__EMBERWILD_SKILL_SYSTEM_UI.sockets(g);
  return {before,empty,denied,afterDenied,owned,notAutoSelected,inserted,depleted,removed,refunded,returned,stock:h.gems[5]};
 })()`);
 assert.doesNotMatch(out.before,/equipment-socket-choices/);
 assert.match(out.empty,/目前沒有可鑲嵌的已持有寶石/);assert.doesNotMatch(out.empty,/data-equipment-gem=/);
 assert.equal(out.denied,false);assert.deepEqual(out.afterDenied,[0,null]);assert.equal(out.notAutoSelected,null);
 assert.equal((out.owned.match(/data-equipment-gem=/g)||[]).length,1);assert.match(out.owned,/data-equipment-gem="5"/);assert.doesNotMatch(out.owned,/data-equipment-gem="0"/);
 assert.equal(out.inserted,true);assert.doesNotMatch(out.depleted,/data-equipment-gem=/);assert.match(out.depleted,/第 2 孔 · 赤焰石/);
 assert.equal(out.removed,true);assert.equal(out.stock,1);assert.match(out.refunded,/data-equipment-gem="5"/);
 assert.doesNotMatch(out.returned,/equipment-socket-choices/);assert.deepEqual(r.errors,[]);
});

test('inventory badge renders only real sockets, with filled colors and accessible names',()=>{
 const r=game(0),rows=json(r,`Array.from({length:4},(_,count)=>{
  const g=gear(3,0,state.job),gems=Array(count).fill(null);
  if(count>=2)gems[1]=0;
  g.skillSockets={version:1,count,gems};
  return gearSlotHTML(g,{context:'inventory'});
 })`);
 for(let n=0;n<=3;n++){
  const badge=rows[n].split('class="equipment-socket-badge"')[1]||'';
  assert.equal((badge.match(/<circle/g)||[]).length,n);
  if(n>=2){assert.match(badge,/第 2 孔：赤焰石/);assert.match(badge,/fill="#ec5555"/);}
 }
});
