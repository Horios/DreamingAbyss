'use strict';
// v0.264 action speed（速度）: the formula with each unit's own base and minimum action interval, the action bar (one
// action per bar, never two actions of one unit closer than its minimum), speed changes mid-bar, the sources (gear,
// gems, tokens, skills, 疾行) and the migration of the old attack speed (attackSpeedPct / maxAttacksPerSecond).
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const AS=require('../js/combat/action-speed.js');
const Engine=require('../js/combat/seconds-timeline.js');
const {loadRuntime}=require('./headless-runtime.cjs');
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

function game(job=0){const r=loadRuntime(root);r.run(`selectSaveSlot(1);start(${job});closeModal()`);const read=c=>{const t=r.run('JSON.stringify('+c+')');return t===undefined?undefined:JSON.parse(t);};return {r,read};}

test('runtime: four classes use 2.00 / 2.65 / 1.40 / 2.65 s with a 2/3 s minimum; companions have their own timing',()=>{
 // v0.215: the archer's starter 長弓 has −10% speed; take it off to read the class base interval.
 for(const [job,want] of [[0,2],[1,2.65],[2,1.4],[3,2.65]]){const g=game(job);g.r.run('playerHero().equipped[0]=null');const s=g.read('heroSpeedSummary(playerHero())');assert.equal(s.intervalSeconds,want);assert.equal(s.bonusPct,0);assert.equal(g.read('stats(playerHero()).speed'),undefined);}
 const d=require('../data/balance.json');
 assert.equal(d.balanceSettings.combat.seconds.attackSpeed,undefined,'the attack speed cap setting is removed');
 assert.deepEqual(d.balanceSettings.combat.seconds.speedRule,{minimumBonusPct:-90});
 for(const c of d.balanceSettings.combat.seconds.classes)assert.equal(c.minIntervalSeconds,2/3);
 for(const c of d.companions){assert.ok(c.actionTiming.baseIntervalSeconds>0);assert.equal(c.actionTiming.minIntervalSeconds,2/3);}
 assert.ok(!JSON.stringify(d).includes('attackSpeedPct'),'no attackSpeedPct left in the data');
 for(const k of ['heroBase','heroPerLevel','bonusCap','evasionWeight','critWeight'])assert.equal(d.balanceSettings.combat.speed[k],undefined,k);
 assert.deepEqual(d.skillSystem.gems.find(g=>g.kind===1).base,{stat:'speedPct',unit:'percent',values:[1,2,3]});
 for(const c of d.companions)assert.equal(c.initialStats?.speed,undefined);
 const wolf=d.skillSystem.definitions.find(s=>s.id==='wolf-double-bite');assert.equal(wolf.speedPct,18);assert.equal(wolf.power,0);
 // v0.215: the prefix/suffix system (旅人 included) was removed; 疾行 stays a fixed equipment effect (basicAttackSpeedStack).
 assert.equal(d.equipmentPowerSystem.prefixes,undefined);assert.equal(d.equipmentPowerSystem.suffixes,undefined);
 assert.ok(!JSON.stringify(d.companionTokens).includes('"speed"'));
});

test('runtime: gems, gear effects and tokens add speed percent; the battle timeline uses the total',()=>{
 const g=game(0);
 g.r.run(`{const h=playerHero(),w=equipment(h)[0];w.skillSockets={version:1,count:3,gems:[1,6,11]};__EMBERWILD_SKILLS.refreshAll();}`);
 assert.equal(g.read('stats(playerHero()).speedPct'),6,'疾風石 1 + 2 + 3');
 assert.ok(g.read('equipmentAbilitySummary(equipment(playerHero())[0]).values').some(v=>v.includes('速度 +3%')));
 g.r.run(`{const h=playerHero(),w=equipment(h)[0];w.skillSockets.gems=[1,null,null];__EMBERWILD_SKILLS.refreshAll();}`);
 assert.equal(g.read('stats(playerHero()).speedPct'),1,'removing gems updates the total');
 // A passive or token effect with speedPct reaches the same total.
 g.r.run(`globalThis.__as=companionPassiveStatEffects;companionPassiveStatEffects=h=>[...__as(h),{key:'speedPct',value:4}]`);
 assert.equal(g.read('stats(playerHero()).speedPct'),5);
 const token=g.read(`EmberwildTokens.effectsFor({qualityMultipliers:[1,1,1,1],rar:0,plus:0,snapshot:{effects:[{key:'speedPct',value:2}]}})`);assert.equal(token[0].value,2);
});

test('runtime: 野狼怒吼 gives 狼奔 +18% for 10 s; 旅人 gives 疾行 stacks of 3% for 5 s up to 3; neither shortens cooldowns',()=>{
 const g=game(0);
 g.r.run(`globalThis.__wolf=__EMBERWILD_SKILLS.byId('wolf-double-bite')`);
 assert.equal(g.read('__wolf.speedPct'),18);
 const cd=g.read(`skillCooldown(0,playerHero())`);
 g.r.run(`partyClock=100;effects=[];effects.push({source:memberKey(playerHero()),skill:'wolf-double-bite',target:heroKey(playerHero()),kind:'speedPct',value:__wolf.speedPct,until:partyClock+__wolf.duration,name:'狼奔'})`);
 assert.equal(g.read('battleStats(playerHero()).speedPct'),18);
 assert.equal(g.read('skillCooldown(0,playerHero())'),cd,'speed does not change skill cooldowns');
 g.r.run('partyClock=110.0001');assert.equal(g.read('battleStats(playerHero()).speedPct'),0,'expires after 10 s');
 // 疾行 as a fixed effect of the weapon (formerly the 旅人 suffix).
 g.r.run(`{const w=equipment(playerHero())[0];itemForm(w).fixedEffects.push({key:'basicAttackSpeedStack',value:3});effects=[];partyClock=200;}`);
 assert.match(g.read(`equipmentAbilitySummary(equipment(playerHero())[0]).values.join('|')`),/疾行.*3%.*5 秒.*3 層/);
 const stack=()=>g.read(`(effects.find(e=>e.skill==='traveler-basic-stack')||{}).value||0`);
 g.r.run('performHeroBasic(playerHero())');assert.equal(stack(),3);
 g.r.run('partyClock=201;performHeroBasic(playerHero())');assert.equal(stack(),6);
 g.r.run('partyClock=202;performHeroBasic(playerHero());performHeroBasic(playerHero())');assert.equal(stack(),9,'at most 3 stacks');
 assert.equal(g.read(`effects.filter(e=>e.skill==='traveler-basic-stack').length`),1,'one effect, refreshed');
 assert.equal(g.read(`effects.find(e=>e.skill==='traveler-basic-stack').until`),207,'refreshed to 5 s after the last basic');
 assert.equal(g.read('battleStats(playerHero()).speedPct'),9);
 g.r.run('partyClock=207.0001');assert.equal(g.read('battleStats(playerHero()).speedPct'),0);
});

test('runtime: live exploration never schedules two actions of one hero closer than its minimum',()=>{
 const g=game(2);
 g.r.run(`{const w=equipment(playerHero())[0];w.skillSockets={version:1,count:3,gems:[11,11,11]};__EMBERWILD_SKILLS.refreshAll();globalThis.__asTotal=companionPassiveStatEffects;companionPassiveStatEffects=h=>[...__asTotal(h),{key:'speedPct',value:400}];}`);
 g.r.run(`globalThis.__basics=[];{const base=performHeroBasic;performHeroBasic=function(h){__basics.push(partyClock);return base.apply(this,arguments);};const cast=castPartySkill;castPartySkill=function(h){__basics.push(partyClock);return cast.apply(this,arguments);};}`);
 g.r.run(`globalThis.rngState=99;Math.random=()=>{rngState=(Math.imul(rngState,1664525)+1013904223)>>>0;return rngState/4294967296;};startSelectedExploration();for(const e of foes){e.hp=e.maxhp=1e9;e.atk=0;}for(let i=0;i<20000&&__basics.length<40;i++){const r=EmberwildSecondsCombat.step();if(r&&r.delaySeconds)partyClock=Math.max(partyClock,EmberwildSecondsCombat.nextSimulationAt);}`);
 const times=g.read('__basics').map(t=>Math.round(t*1e6));
 assert.ok(times.length>=40,'basics happened: '+times.length);
 const gs=gaps(times);assert.ok(gs.every(x=>x>=666667),'min gap '+Math.min(...gs));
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
 assert.throws(()=>M.validate({...require('../data/balance.json').skillSystem,definitions:require('../data/balance.json').skillSystem.definitions.map(d=>d.systemEffect==='haste'?{...d,speedPct:'18'}:d)}),/速度/);
 // v0.264: attackSpeedPct (普攻速度) in old documents and saves becomes speedPct with the same value.
 const g={kind:1,base:{stat:'attackSpeedPct',unit:'percent',values:[1,2,3]}},s2={levelGateVersion:1,classRules:[],definitions:[{id:'w',systemEffect:'haste',attackSpeedPct:12}],gems:[g]};
 M.migrateLevelGates(s2);assert.equal(s2.gems[0].base.stat,'speedPct');assert.equal(s2.definitions[0].speedPct,12);assert.equal(Object.hasOwn(s2.definitions[0],'attackSpeedPct'),false);
 assert.equal(P.normalize([{id:'y',name:'y',effects:[{key:'attackSpeedPct',value:3}]}])[0].effects[0].key,'speedPct');
 const deep=AS.migrateDeep({members:[{equipped:[{fixedEffects:[{key:'attackSpeedPct',value:-10}]}],stats:{attackSpeedPct:4,speedPct:1}}]});
 assert.deepEqual(deep.members[0].equipped[0].fixedEffects[0],{key:'speedPct',value:-10});assert.deepEqual(deep.members[0].stats,{speedPct:5});
 const sec={classes:[{job:0,baseIntervalSeconds:2}],attackSpeed:{maxAttacksPerSecond:2,minimumBonusPct:-80}};AS.migrateSecondsConfig(sec);
 assert.deepEqual(sec,{classes:[{job:0,baseIntervalSeconds:2,minIntervalSeconds:.5}],speedRule:{minimumBonusPct:-80}});
});

test('offline settlement and the visible timeline give the same actions with speed sources',async()=>{
 const seed=require('../data/balance.json');
 const setup=r=>{r.ctx.seed=seed;r.ctx.setTimeout=fn=>setImmediate(fn);r.run(`applyBalanceConfig(seed,{persist:false});selectSaveSlot(1);start(0);closeModal();globalThis.rngState=123456;Math.random=()=>{rngState=(Math.imul(rngState,1664525)+1013904223)>>>0;return rngState/4294967296;};
  {const w=equipment(playerHero())[0];itemForm(w).fixedEffects.push({key:'basicAttackSpeedStack',value:3});w.skillSockets={version:1,count:3,gems:[11,11,6]};__EMBERWILD_SKILLS.refreshAll();}
  globalThis.__basicCount=0;{const base=performHeroBasic;performHeroBasic=function(h){__basicCount++;return base.apply(this,arguments);};}
  /* v0.215: a lone hero meets one monster; keep the earlier three-monster fights for this comparison. */EmberwildSecondsCombat.encounterSize=()=>3;
  startSelectedExploration();nextActionAt=Date.now()+50;save();`);return r;};
 const online=setup(loadRuntime(root)),offline=setup(loadRuntime(root));
 assert.equal(JSON.parse(online.run('JSON.stringify(stats(playerHero()).speedPct)')),8,'gems +3 +3 +2');
 for(let i=0;i<1200;i++){online.advance(50);online.run('tick()');}
 offline.advance(60000);await offline.run('EmberwildOffline.settle()');assert.equal(offline.run('EmberwildOffline.failed'),false);
 const pick=r=>JSON.parse(r.run('JSON.stringify({basics:__basicCount,kills:state.totalKills,gold:state.gold,clock:Math.round(partyClock*1000)})'));
 const a=pick(online),b=pick(offline);assert.ok(a.basics>10,'basics '+a.basics);assert.deepEqual(b,a);
 assert.deepEqual(online.errors,[]);assert.deepEqual(offline.errors,[]);
});

test('runtime: simultaneous sources add; the panel shows interval, frequency, minimum and the capped result',()=>{
 const g=game(0);
 g.r.run(`{const w=equipment(playerHero())[0];itemForm(w).fixedEffects.push({key:'basicAttackSpeedStack',value:3});w.skillSockets={version:1,count:1,gems:[11]};__EMBERWILD_SKILLS.refreshAll();partyClock=50;effects=[{source:memberKey(playerHero()),skill:'wolf-double-bite',target:heroKey(playerHero()),kind:'speedPct',value:18,until:60,name:'狼奔'}];performHeroBasic(playerHero());}`);
 assert.equal(g.read('battleStats(playerHero()).speedPct'),24,'狼奔 18 + 疾行 3 + 疾風石 3');
 const s=g.read('heroSpeedSummary(playerHero())');close(s.intervalSeconds,2/1.24,1e-12);
 assert.match(g.read('speedPanelHTML(playerHero())'),/速度 <b class="gold">\+24%<\/b>.*行動間隔 <b class="gold">1\.613 秒<\/b>.*行動頻率 <b class="gold">0\.620 次／秒.*最小行動間隔 <b class="gold">0\.667 秒/);
 g.r.run(`globalThis.__as2=companionPassiveStatEffects;companionPassiveStatEffects=h=>[...__as2(h),{key:'speedPct',value:500}]`);
 const capped=g.read('heroSpeedSummary(playerHero())');assert.equal(capped.capped,true);assert.equal(capped.intervalSeconds,2/3);
 assert.match(g.read('speedPanelHTML(playerHero())'),/\+524%.*0\.667 秒.*1\.500 次／秒.*已達上限/);
});
