'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const AS=require('../js/combat/action-speed.js');
const Engine=require('../js/combat/seconds-timeline.js');
const root=path.resolve(__dirname,'..');
const close=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<=eps,a+' ≈ '+b);
test('formula: each unit has its own base and minimum interval; the bonus needed to reach the cap',()=>{
 const cases=[[2,0,2],[2,50,2/1.5],[2,100,1],[2,200,2/3],[2,300,2/3],[1.4,110,2/3],[2.65,297.5,2/3],[2.65,0,2.65],[1.4,0,1.4]];
 for(const [base,pct,want] of cases)close(AS.intervalSeconds(base,pct,2/3),want,1e-12);
 assert.equal(AS.intervalSeconds(2,0,2/3),2,'0% returns the base exactly');
 assert.equal(AS.minimumIntervalSeconds(),2/3,'the default minimum keeps the old 2/3 s curve');
 assert.equal(AS.minimumIntervalMicros(2/3),666667,'the microsecond minimum is rounded up');
 // A different cap per unit.
 close(AS.intervalSeconds(2,300,1),1,1e-12);close(AS.intervalSeconds(2,300,.4),.5,1e-12);assert.equal(AS.minimumIntervalMicros(1),1000000);
 for(const [base,min,need] of [[2,2/3,200],[2.65,2/3,297.5],[1.4,2/3,110],[2,1,100]])close(AS.requiredPctForCap(base,min),need,1e-9);
 close(AS.actionsPerSecond(2,1000,2/3),1.5,1e-12);assert.equal(AS.capped(2,199.9,2/3),false);assert.equal(AS.capped(2,200,2/3),true);assert.equal(AS.capped(2,100,1),true);
 for(const base of [2,2.65,1.4])for(let pct=-90;pct<=500;pct+=0.5){const us=AS.intervalMicros(base,pct,2/3);assert.ok(us>=666667);assert.ok(1e6/us<=1.5);}
 assert.equal(AS.settings({minimumBonusPct:-90}).minimumBonusPct,-90);
 assert.throws(()=>AS.settings({maxAttacksPerSecond:1.5}),/未知欄位/,'the removed cap setting is rejected');
 assert.equal(AS.DEFAULTS.maxAttacksPerSecond,undefined);
});
test('formula: negative bonus, the -90% floor and invalid values',()=>{
 close(AS.intervalSeconds(2,-10),2/.9,1e-12);
 close(AS.intervalSeconds(2,-90),20,1e-9);
 close(AS.intervalSeconds(2,-500),20,1e-9,'below -90% is clamped to -90%');
 for(const bad of [NaN,Infinity,-Infinity,'10',null,undefined,{}])assert.throws(()=>AS.intervalSeconds(2,bad),/速度/);
 assert.throws(()=>AS.intervalSeconds(0,10));assert.throws(()=>AS.intervalSeconds(2,0,0));assert.throws(()=>AS.settings({minimumBonusPct:-100}));
 assert.equal(AS.sum([1,2,3,4.5,-1]),9.5,'sources add');
 assert.throws(()=>AS.sum([1,'2']));
});
function engine(pct,base=2,min){
 const events=[];
 const t=Engine.create({minimumActionIntervalSeconds:.3,referenceSpeed:106,speed:{minimumBonusPct:-90}},[{id:'h',baseIntervalSeconds:base,...(min?{minIntervalSeconds:min}:{}),speedPct:pct,maxMp:100,mp:100,mpRegenPerSecond:1,skills:[{id:'burst',type:'active',cooldownSeconds:4,castSeconds:0,actionCostSeconds:0,mpCost:0,priority:0}]},{id:'m',baseIntervalSeconds:3,speed:106,maxMp:100,mp:100,mpRegenPerSecond:1,skills:[]}],{onEvent:e=>events.push(e)});
 const acts=()=>events.filter(e=>['basic','skill','castStart'].includes(e.type)&&e.actorId==='h').map(e=>Math.round(e.timeSeconds*1e6));
 return {t,events,acts,basics:()=>events.filter(e=>e.type==='basic'&&e.actorId==='h').map(e=>Math.round(e.timeSeconds*1e6))};
}
const gaps=list=>list.slice(1).map((x,i)=>x-list[i]);
test('timeline: one action per bar; a capped actor never acts closer than its own minimum interval',()=>{
 const {t,acts,events}=engine(5000);t.advanceTo(60);
 const a=acts();assert.ok(a.length>=85,'about 1.5 actions per second: '+a.length);assert.ok(gaps(a).every(g=>g>=666667),'min gap '+Math.min(...gaps(a)));
 assert.equal(new Set(a).size,a.length,'never two actions of one actor at the same instant');
 assert.ok(events.some(e=>e.type==='skill'),'the skill takes a bar when it is ready');
 close(a.length/60,1.5,.03);
 const z=engine(0);z.t.advanceTo(20);assert.deepEqual(gaps(z.acts()).filter(g=>g!==2000000),[],'0% keeps the 2 s base, skills included');
 // Each unit has its own cap.
 const slow=engine(5000,2,1);slow.t.advanceTo(30);assert.ok(gaps(slow.acts()).every(g=>g>=1000000));close(slow.acts().length/30,1,.05);
 // The monster keeps base × reference ÷ speed.
 const m=z.events.filter(e=>e.type==='basic'&&e.actorId==='m').map(e=>e.timeSeconds);close(m[0],3,1e-6);
});
test('timeline: a speed change rescales the remaining bar; it never grants an extra action',()=>{
 const {t,acts}=engine(0);t.advanceTo(1);
 t.setSpeedPct('h',100);assert.equal(t.actor('h').actionReadyInSeconds,.5,'1 s left × 1/2 = 0.5 s');
 t.advanceTo(1.5);assert.deepEqual(acts(),[1500000]);
 t.setSpeedPct('h',100);assert.equal(t.actor('h').actionReadyInSeconds,1,'no change for the same value');
 t.setSpeedPct('h',0);assert.equal(t.actor('h').actionReadyInSeconds,2,'losing the bonus extends the bar proportionally');
 t.setSpeedPct('h',-50);assert.equal(t.actor('h').actionReadyInSeconds,4,'a slow uses the same rule');
 t.setSpeedPct('h',0);t.advanceTo(3.5);assert.deepEqual(acts(),[1500000,3500000]);
 t.setSpeedPct('h',9000);assert.equal(t.actor('h').actionReadyInSeconds,.666667,'a huge bonus right after an action still waits the minimum');
 for(const p of [10,500,0,3000,-90,250])t.setSpeedPct('h',p);
 t.advanceTo(30);const g=gaps(acts());assert.ok(g.every(x=>x>=666667),'gaps '+g);
 assert.throws(()=>t.setSpeedPct('h',NaN));assert.throws(()=>t.setSpeed('h',100));assert.throws(()=>t.setSpeedPct('m',10));
 assert.equal(typeof t.setAttackSpeed,'undefined','the old attack speed setter is gone');
});
test('timeline: encounters and snapshots keep the bar; v3 snapshots with attackSpeedPct restore',()=>{
 const {t}=engine(150);t.advanceTo(.8);t.advanceTo(10);
 const snap=t.snapshot();assert.equal(snap.version,4);const back=Engine.restore(snap,{});assert.deepEqual(back.actor('h'),t.actor('h'));
 for(const k of ['basicAt','actionAt','lastBasicAt'])assert.equal(Object.hasOwn(snap.actors[0],k),false,k);
 t.resetEncounter(['h','m']);close(t.actor('h').actionReadyInSeconds,2/2.5,1e-6,'a new encounter starts a full bar at the current bonus');
 const v3={version:3,config:{minimumActionIntervalSeconds:.3,referenceSpeed:106,attackSpeed:{maxAttacksPerSecond:1.5,minimumBonusPct:-90}},now:5000000,serial:3,statuses:[],
  actors:[{definition:{id:'h',baseIntervalSeconds:2,attackSpeedPct:10,maxMp:1,mp:1,mpRegenPerSecond:0,skills:[]},attackSpeedPct:10,lastBasicAt:4000000,alive:true,mp:1,mpAt:5000000,mpCostMultiplier:1,actionAt:5000000,actionSpeedAt:5000000,actionFixedAt:5000000,basicAt:5500000,casting:null,ready:{},retryAt:{},readyArchive:{}}]};
 const r=Engine.restore(v3);assert.equal(r.actor('h').speedPct,10);assert.equal(r.actor('h').actionReadyInSeconds,.5);assert.equal(r.config.attackSpeed,undefined);
 const old=Engine.create({minimumActionIntervalSeconds:.3,referenceSpeed:106},[{id:'h',baseIntervalSeconds:2,speed:103,maxMp:1,mp:1,mpRegenPerSecond:0,skills:[]}]).snapshot();old.version=2;
 const restored=Engine.restore(old);assert.equal(restored.player(restored.find('h')),false);
 restored.syncActors([{id:'h',baseIntervalSeconds:2,speedPct:0,maxMp:1,mp:1,mpRegenPerSecond:0,skills:[]}]);assert.equal(restored.player(restored.find('h')),true);
});
test('migration: older documents and saves convert the speed fields once',()=>{
 const M=require('../js/skills/skill-system-model.js');
 const s={levelGateVersion:1,classRules:[],definitions:[{id:'w',systemEffect:'haste',power:.15}],gems:[{kind:1,base:{stat:'speed',unit:'flat',values:[1,2,3]}}]};
 M.migrateLevelGates(s);assert.deepEqual(s.gems[0].base,{stat:'speedPct',unit:'percent',values:[1,2,3]});assert.equal(s.definitions[0].speedPct,18);assert.equal(s.definitions[0].power,0);
 M.migrateLevelGates(s);assert.equal(s.definitions[0].speedPct,18,'idempotent');
 const T=require('../js/items/companion-token-model.js');
 const saved={version:3,members:[{bag:[{type:'companionToken',snapshot:{effects:[{key:'speed',value:2},{key:'flatAttack',value:1}]}}],equipped:[]}]};
 const out=T.prepareSave(saved,100);assert.deepEqual(out.members[0].bag[0].snapshot.effects.map(e=>e.key),['speedPct','flatAttack']);
 assert.deepEqual(T.prepareSave(out,100).members[0].bag[0].snapshot.effects,out.members[0].bag[0].snapshot.effects,'idempotent');
 const catalog=T.normalize({...T.defaults,catalog:[{...T.defaults.catalog[2],effects:[{key:'speed',value:2}]}]});assert.equal(catalog.catalog[0].effects[0].key,'speedPct');
 const P=require('../js/skills/passive-model.js');assert.equal(P.normalize([{id:'x',name:'x',effects:[{key:'speed',value:3}]}])[0].effects[0].key,'speedPct');
 const C=require('../js/character/companion-model.js');assert.equal(C.validatePlanStats({id:20,initialStats:{hp:1,atk:1,speed:102.5}}).initialStats.speed,undefined);
 assert.throws(()=>M.validate({...require('./balance-runtime-doc.cjs')().skillSystem,definitions:require('./balance-runtime-doc.cjs')().skillSystem.definitions.map(d=>d.systemEffect==='haste'?{...d,speedPct:'18'}:d)}),/速度/);
 // v0.264: attackSpeedPct (普攻速度) in old documents and saves becomes speedPct with the same value.
 const g={kind:1,base:{stat:'attackSpeedPct',unit:'percent',values:[1,2,3]}},s2={levelGateVersion:1,classRules:[],definitions:[{id:'w',systemEffect:'haste',attackSpeedPct:12}],gems:[g]};
 M.migrateLevelGates(s2);assert.equal(s2.gems[0].base.stat,'speedPct');assert.equal(s2.definitions[0].speedPct,12);assert.equal(Object.hasOwn(s2.definitions[0],'attackSpeedPct'),false);
 assert.equal(P.normalize([{id:'y',name:'y',effects:[{key:'attackSpeedPct',value:3}]}])[0].effects[0].key,'speedPct');
 const deep=AS.migrateDeep({members:[{equipped:[{fixedEffects:[{key:'attackSpeedPct',value:-10}]}],stats:{attackSpeedPct:4,speedPct:1}}]});
 assert.deepEqual(deep.members[0].equipped[0].fixedEffects[0],{key:'speedPct',value:-10});assert.deepEqual(deep.members[0].stats,{speedPct:5});
 const sec={classes:[{job:0,baseIntervalSeconds:2}],attackSpeed:{maxAttacksPerSecond:2,minimumBonusPct:-80}};AS.migrateSecondsConfig(sec);
 assert.deepEqual(sec,{classes:[{job:0,baseIntervalSeconds:2,minIntervalSeconds:.5}],speedRule:{minimumBonusPct:-80}});
});
