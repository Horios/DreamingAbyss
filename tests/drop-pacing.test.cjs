const test=require('node:test');
const assert=require('node:assert/strict');
const P=require('../js/world/drop-pacing-model.js');
const seed=require('./balance-runtime-doc.cjs')();
const at=text=>Date.parse(text);
const normal={kind:'normal'},boss={kind:'boss'};

test('the shipped settings and the built-in defaults are valid',()=>{
 assert.deepEqual(P.issues(P.normalize()),[]);
 assert.deepEqual(P.issues(seed.balanceSettings.drops.pacing),[]);
 const names=new Set(seed.balanceSettings.drops.entries.filter(r=>r.type==='material').map(r=>r.key));
 for(const key of seed.balanceSettings.drops.pacing.exemptMaterials)assert(names.has(key),'exempt material is dropped by a rule: '+key);
});

test('each kill of the day belongs to exactly one tier, including both sides of a boundary',()=>{
 const c=P.normalize();let from=1;
 for(const t of c.tiers){
  assert.equal(P.tierFor(c,from).id,t.id);
  if(t.untilKills){assert.equal(P.tierFor(c,t.untilKills).id,t.id);from=t.untilKills+1;}
  else assert.equal(P.tierFor(c,1e9).id,t.id);
 }
});

test('only ordinary loot of normal and elite monsters is scaled',()=>{
 const c=P.normalize(),t={...c.tiers[0],multiplier:4};
 for(const type of ['sourceMaterial','ore','gemPool','monsterGear'])assert.equal(P.chanceMultiplier(c,t,{type},normal),4,type);
 assert.equal(P.chanceMultiplier(c,t,{type:'material',key:'粉塵'},{kind:'elite'}),4);
 assert.equal(P.chanceMultiplier(c,t,{type:'material',key:c.exemptMaterials[0]},normal),1);
 for(const type of ['equipment','bossGear','token'])assert.equal(P.chanceMultiplier(c,t,{type},normal),1,type);
 assert.equal(P.chanceMultiplier(c,t,{type:'sourceMaterial'},boss),1);
 assert.equal(P.chanceMultiplier({...c,enabled:false},t,{type:'ore'},normal),1);
});

test('the counter resets at midnight in Taipei and never reopens for an earlier day',()=>{
 const s=P.enterDay(P.emptyState(),at('2026-12-22T15:59:59Z'));assert.equal(s.day,'2026-12-22');
 s.kills=500;s.claimed.push('starter-gem');
 P.enterDay(s,at('2026-12-22T15:59:59.999Z'));assert.equal(s.kills,500);
 P.enterDay(s,at('2026-12-22T16:00:00Z'));assert.deepEqual(s,{day:'2026-12-23',kills:0,claimed:['starter-gem']});
 s.kills=7;P.enterDay(s,at('2026-12-20T00:00:00Z'));assert.equal(s.kills,7);
});

test('the hunting bonus reports the kills left and disappears after its last kill',()=>{
 const c=P.normalize(),limit=c.tiers[0].untilKills,s=kills=>({...P.emptyState(),kills});
 assert.equal(P.bonus(c,s(0)).left,limit);
 assert.equal(P.bonus(c,s(limit-1)).left,1);
 assert.equal(P.bonus(c,s(limit)),null);
});

test('starter milestones are due once each, in kill order',()=>{
 const c=P.normalize(),ids=c.starter.map(m=>m.id),total=Math.max(...c.starter.map(m=>m.kills));
 assert.deepEqual(P.due(c,[],c.starter[0].kills-1),[]);
 assert.deepEqual(P.due(c,[],c.starter[0].kills).map(m=>m.id),[ids[0]]);
 assert.deepEqual(P.due(c,[],total).map(m=>m.id),ids);
 assert.deepEqual(P.due(c,ids,total),[]);
 assert.equal(P.next(c,[ids[0]]).id,ids[1]);assert.equal(P.next(c,ids),null);
});

test('a missing or damaged save record starts empty; a valid one survives a JSON round trip',()=>{
 for(const raw of [undefined,null,[],'x',{day:'yesterday',kills:5},{day:'2026-99-99',kills:5}])assert.deepEqual(P.normalizeState(raw),P.emptyState());
 assert.equal(P.normalizeState({day:'2026-12-22',kills:-1}).kills,0);
 assert.deepEqual(P.normalizeState({claimed:['starter-gem','starter-gem',3,'__proto__']}).claimed,['starter-gem']);
 const s={day:'2026-12-22',kills:42,claimed:['starter-gem']};assert.deepEqual(P.normalizeState(JSON.parse(JSON.stringify(s))),s);
});

test('invalid settings are rejected',()=>{
 const bad=edit=>{const c=P.normalize();edit(c);return P.issues(c).length>0;};
 assert(bad(c=>{c.tiers=[];}));
 assert(bad(c=>{c.tiers[1].untilKills=c.tiers[0].untilKills;}),'boundaries must increase');
 assert(bad(c=>{c.tiers.at(-1).untilKills=9000;}),'the last tier is open-ended');
 assert(bad(c=>{c.tiers[0].multiplier=-1;}));
 assert(bad(c=>{c.tiers[1].id=c.tiers[0].id;}));
 assert(bad(c=>{c.starter[0].rewards=[{type:'gear',minAffixRank:9}];}));
 assert(bad(c=>{c.starter[1].id=c.starter[0].id;}));
 assert.throws(()=>P.normalize({}));
});
