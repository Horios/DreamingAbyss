'use strict';
// v0.264 action bar: every unit acts once per action bar. The battle card shows the next action from the same decision
// rule the timeline executes; the preview follows the battlefield; retired v0.261 skills leave no cooldown residue while
// monster, equipment and token-extracted skills stay intact; old saves with the attack speed key load as speed.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{performance}=require('node:perf_hooks');
const {loadRuntime}=require('./headless-runtime.cjs'),root=path.resolve(__dirname,'..');
const doc=require('../data/balance.json');
const json=(r,x)=>JSON.parse(r.run('JSON.stringify('+x+')'));
function game(job=3,before=''){
 const r=loadRuntime(root);r.ctx.performance.now=performance.now.bind(performance);r.ctx.setTimeout=fn=>setImmediate(fn);
 r.run(`selectSaveSlot(1);start(${job});closeModal();globalThis.rng=777;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);state.autoPotion=false;setCharacterLevel(10);syncParty();${before}startSelectedExploration();clearInterval(timer);running=true;`);
 return r;
}
const step=r=>r.run('EmberwildSecondsCombat.step();if(document.getElementById("modal")?.open)closeModal();');

test('the action taken when a bar runs out is always the action the preview showed',()=>{
 const r=game(3);
 // Record the preview at the instant the bar ends (before the action runs) and the action the timeline emits.
 r.run(`globalThis.__checked=[];globalThis.__hooked=null;globalThis.__hook=()=>{const T=EmberwildSecondsCombat.timeline;if(!T||__hooked===T)return;__hooked=T;const exe=T.execute.bind(T),base=T.handlers.onEvent;let pending=null;
  T.execute=function(ev){if(ev.type==='action'&&ev.actor){const id=ev.actor.definition.id;pending={id,preview:EmberwildSecondsCombat.previewNextAction(id,ev.at/1e6)};}return exe(ev);};
  T.handlers.onEvent=function(e,t){if(pending&&e.actorId===pending.id&&['basic','skill','castStart','blocked'].includes(e.type)){__checked.push({id:pending.id,preview:pending.preview,type:e.type,skillId:e.skillId??null});pending=null;}return base.call(this,e,t);};};`);
 for(let i=0;i<1500;i++){r.run('__hook();for(const e of foes)e.atk=Math.max(1,e.atk);');step(r);if(i%97===0)r.run('{const h=playerHero();h.hp=Math.max(1,Math.round(stats(h).hp*.4));}');}
 const rows=json(r,'__checked');
 assert(rows.length>40,'actions checked: '+rows.length);
 const mismatched=rows.filter(x=>x.type!=='blocked'&&(x.type==='basic'?x.preview?.type!=='basic':x.preview?.skillId!==x.skillId));
 assert.deepEqual(mismatched,[],'preview and action agree');
 assert(rows.some(x=>x.type==='basic')&&rows.some(x=>x.type==='skill'||x.type==='castStart'),'both basics and skills were taken');
 assert.deepEqual(r.errors,[]);
});

test('the preview switches as soon as an ally is hurt and goes back when the condition no longer holds',()=>{
 const r=game(3,"configureSkill('active',1,'job3-core1');syncParty();");
 for(let i=0;i<40&&!r.run('foes.some(e=>e.hp>0)&&!!EmberwildSecondsCombat.timeline?.actors.some(a=>a.definition.id===heroKey(playerHero()))');i++)step(r);
 r.run(`for(const e of foes){e.hp=e.maxhp=1e9;e.atk=0;}{const T=EmberwildSecondsCombat.timeline,a=T.find(heroKey(playerHero()));for(const id of Object.keys(a.ready))a.ready[id]=T.now;a.mp=a.definition.maxMp;a.mpAt=T.now;}`);
 const heal=r.run(`EmberwildSecondsCombat.timeline.find(heroKey(playerHero())).definition.skills.find(s=>s.emergency)?.id`);
 assert.equal(heal,'job3-core1','治癒禱言 is the priest emergency skill');
 r.run('playerHero().hp=stats(playerHero()).hp');
 const healthy=json(r,'EmberwildSecondsCombat.previewNextAction(heroKey(playerHero()))');
 assert.notEqual(healthy.skillId,heal,'no heal is planned while nobody is hurt');
 r.run('playerHero().hp=Math.round(stats(playerHero()).hp*.3)');
 assert.deepEqual(json(r,'EmberwildSecondsCombat.previewNextAction(heroKey(playerHero()))'),{type:'skill',skillId:heal},'the heal takes over at once');
 const card=r.run(`EmberwildSecondsUI.field()`);
 assert.match(card,/行動 → <b class="seconds-next-action" data-next-action="[^"]+">治癒禱言<\/b>/,'the battle card shows the planned action');
 r.run('playerHero().hp=stats(playerHero()).hp;EmberwildSecondsUI.sync()');
 assert.deepEqual(json(r,'EmberwildSecondsCombat.previewNextAction(heroKey(playerHero()))'),healthy,'back to the previous plan once healed');
 // Everything on cooldown: a basic attack.
 r.run(`{const T=EmberwildSecondsCombat.timeline,a=T.find(heroKey(playerHero()));for(const id of Object.keys(a.ready))a.ready[id]=T.now+60e6;}`);
 assert.deepEqual(json(r,'EmberwildSecondsCombat.previewNextAction(heroKey(playerHero()))'),{type:'basic',skillId:null});
 // A skill coming off cooldown during the bar shows up when the display time reaches it.
 r.run(`{const T=EmberwildSecondsCombat.timeline,a=T.find(heroKey(playerHero()));globalThis.__sid=a.definition.skills.find(s=>!s.emergency).id;a.ready[__sid]=T.now+Math.round((a.barAt-T.now)/2);globalThis.__mid=(T.now+(a.barAt-T.now)*.75)/1e6;globalThis.__early=(T.now+(a.barAt-T.now)*.25)/1e6;}`);
 assert.equal(json(r,'EmberwildSecondsCombat.previewNextAction(heroKey(playerHero()),__early)').type,'basic');
 assert.equal(json(r,'EmberwildSecondsCombat.previewNextAction(heroKey(playerHero()),__mid)').skillId,r.run('__sid'));
 assert.deepEqual(r.errors,[]);
});

test('retired v0.261 skills leave no cooldown records; monster, equipment and token skills stay defined and used',()=>{
 const defs=new Map(doc.skillSystem.definitions.map(s=>[s.id,s]));
 const deleted=doc.skillSystem.definitions.filter(s=>s.deleted);
 assert(deleted.length>0,'retired skills stay in the database');
 for(const m of doc.balanceSettings.monsters.catalog)for(const a of m.skillAssignments||[]){const s=defs.get(a.skillId);assert(s,m.id+' → '+a.skillId);assert.notEqual(s.deleted,true,a.skillId);}
 const gearSkills=new Set();JSON.stringify(doc,(k,v)=>{if((k==='skillId'||k==='uniqueSkillId'||k==='extractedSkillId')&&typeof v==='string')gearSkills.add(v);return v;});
 for(const id of gearSkills)if(defs.has(id)&&defs.get(id).sources?.some(s=>s.type==='equipment'))assert.notEqual(defs.get(id).deleted,true,id);
 assert(doc.skillSystem.definitions.some(s=>s.sources?.some(x=>x.type==='equipment')&&!s.deleted),'equipment skills remain');
 const r=game(0);
 for(let i=0;i<40&&!r.run('foes.some(e=>e.hp>0)&&!!EmberwildSecondsCombat.timeline?.actors.some(a=>a.definition.id===heroKey(state))');i++)step(r);
 const retired=json(r,`(()=>{const out=[];for(const [i] of CLASSES[0].skills.entries()){const s=__EMBERWILD_SKILLS.byPosition(0,'core',i);if(s?.deleted)out.push(i);}return out;})()`);
 assert(retired.length>0,'the warrior has retired skill positions');
 const live=r.run(`state.active.find(i=>i!==null)`);
 r.run(`actorCooldowns[memberKey(state)+'-${retired[0]}']=7;actorCooldowns[memberKey(state)+'-${live}']=3;{const a=EmberwildSecondsCombat.timeline?.find(heroKey(state));if(a){const id=__EMBERWILD_SKILLS.byPosition(0,'core',${retired[0]}).id;a.readyArchive[id]=EmberwildSecondsCombat.timeline.now+5e6;}}`);
 const removed=r.run('EmberwildSecondsCombat.purgeRetiredSkills()');
 assert(removed>=1,'removed '+removed);
 assert.equal(r.run(`memberKey(state)+'-${retired[0]}' in actorCooldowns`),false,'the retired record is gone');
 assert.equal(r.run(`actorCooldowns[memberKey(state)+'-${live}']`),3,'a current skill keeps its record');
 // Enemies keep their skills through the purge.
 for(let i=0;i<20&&!r.run('foes.length');i++)step(r);
 const foeSkills=json(r,'foes.map(e=>EmberwildSecondsCombat.timeline.find(e.id).definition.skills.length)');
 const expected=json(r,`foes.map(e=>(GAMEPLAY_SETTINGS.monsters.catalog.find(m=>m.id===e.monsterId)?.skillAssignments||[]).map(a=>__EMBERWILD_SKILLS.byId(a.skillId)).filter(s=>s?.type==='active'&&!s.disabled&&e.lv>=(s.requiredLevel||1)).length)`);
 r.run('EmberwildSecondsCombat.purgeRetiredSkills()');
 assert.deepEqual(json(r,'foes.map(e=>EmberwildSecondsCombat.timeline.find(e.id).definition.skills.length)'),foeSkills);
 assert.deepEqual(foeSkills,expected,'monster skills are scheduled');
 assert.deepEqual(r.errors,[]);
});

test('an old save with attack speed (attackSpeedPct) gear, tokens and effects loads as speed and saves back in the new form',()=>{
 const r=game(0);
 r.run(`{const h=playerHero(),w=equipment(h)[0];itemForm(w);globalThis.__before=stats(h).speedPct;
  const raw=JSON.parse(JSON.stringify(packParty()));
  const text=JSON.stringify(raw).replace(/"speedPct"/g,'"attackSpeedPct"');globalThis.__old=JSON.parse(text);
  const m=__old.members?.[0]||__old;(m.bag=m.bag||[]).push({...JSON.parse(JSON.stringify(m.bag.find(g=>g.id===w.id)||w)),id:'old-speed-ring',fixedEffects:[{key:'attackSpeedPct',value:4}]});}`);
 assert(r.run('JSON.stringify(__old).includes("attackSpeedPct")'),'the fixture uses the old key');
 r.run('loadParty(__old);save();');
 assert.equal(r.run('JSON.stringify(packParty()).includes("attackSpeedPct")'),false,'saved back without the old key');
 assert.equal(r.run('stats(playerHero()).speedPct'),r.run('__before'),'the same speed after loading');
 const reloaded=r.run(`(()=>{const raw=localStorage.getItem(Object.keys(localStorage).find(k=>/save/i.test(k)&&localStorage.getItem(k)?.includes('"members"'))||'');return raw?!raw.includes('attackSpeedPct'):true;})()`);
 assert.equal(reloaded,true);
 // An old balance document with attackSpeed settings and attackSpeedPct keys imports.
 r.run(`resetEncounter();{const d=JSON.parse(JSON.stringify(exportableBalance()).replace(/"speedPct"/g,'"attackSpeedPct"'));const s=d.balanceSettings.combat.seconds;delete s.speedRule;for(const c of s.classes)delete c.minIntervalSeconds;s.attackSpeed={maxAttacksPerSecond:2,minimumBonusPct:-90};applyBalanceConfig(d,{persist:false});}`);
 assert.deepEqual(json(r,'EmberwildSecondsCombat.config().classes.map(c=>c.minIntervalSeconds)'),[.5,.5,.5,.5],'1 / maxAttacksPerSecond per class');
 assert.equal(r.run('EmberwildSecondsCombat.config().attackSpeed'),undefined);
 assert.equal(r.run('JSON.stringify(exportableBalance()).includes("attackSpeed")'),false);
 assert.deepEqual(r.errors,[]);
});
