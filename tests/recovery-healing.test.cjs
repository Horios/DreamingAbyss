// Out-of-combat healing (戰鬥外使用治療技能回血): during recovery a hero with the option on casts equipped heal skills.
const {restoreClassSkills}=require('./legacy-class-skills.cjs');
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{performance}=require('node:perf_hooks');
const {loadRuntime}=require('./headless-runtime.cjs'),root=path.resolve(__dirname,'..');
function recovery(on){
 const r=loadRuntime(root);r.ctx.performance.now=performance.now.bind(performance);r.ctx.setTimeout=fn=>setImmediate(fn);
 r.run(`selectSaveSlot(1);start(3);closeModal();${restoreClassSkills};setCharacterLevel(10);syncParty();configureSkill('active',1,'class3-initial1');startSelectedExploration();setHeroRecoveryHealing(memberKey(state),${on});state.autoPotion=false;`);
 const drive=ms=>{for(let i=0;i<ms;i+=50){r.advance(50);r.run('tick()');}};
 for(let i=0;i<200&&r.run('EmberwildSecondsCombat.phase')!=='recovery';i++){r.run('for(const e of foes)e.hp=Math.min(e.hp,1);');drive(500);}
 assert.equal(r.run('EmberwildSecondsCombat.phase'),'recovery');
 // v0.074: the heal may have been cast during the encounter and still be on its reuse cooldown; clear it so
 // the check isolates the option itself.
 r.run('EmberwildSecondsCombat.timeline.reduceCooldowns(heroKey(state),3600);state.hp=Math.round(stats(state).hp*.3);globalThis.mp0=EmberwildSecondsCombat.timeline.actor(heroKey(state)).mp;logs=[];');/* v0.264: the heal waits for the action bar */drive(4000);
 return {r,gain:r.run('state.hp')-r.run('Math.round(stats(state).hp*.3)'),healed:r.run('logs.some(l=>/治療 → .*恢復/.test(String(l.text||l.message||l)))'),spent:r.run('mp0-EmberwildSecondsCombat.timeline.actor(heroKey(state)).mp')};
}
test('with the option on, recovery casts equipped heal skills, spending MP; with it off it relies on natural recovery only',()=>{
 const on=recovery(true),off=recovery(false);
 assert.equal(on.healed,true,'the heal skill is cast between encounters');assert.equal(off.healed,false);
 assert(on.gain>off.gain,JSON.stringify({on:on.gain,off:off.gain}));assert(on.spent>0,'healing spends MP');
 assert.deepEqual(on.r.errors,[]);assert.deepEqual(off.r.errors,[]);
});
test('the option persists through save and reload and appears in the potion settings',()=>{
 const r=loadRuntime(root);r.run('selectSaveSlot(1);start(3);closeModal();setHeroRecoveryHealing(memberKey(playerHero()),true);globalThis.saved=JSON.parse(JSON.stringify(packParty()));loadParty(saved);');
 assert.equal(r.run('playerHero().recoveryHealing'),true);
 r.run('openHealingSettings()');assert.match(r.elements.get('modal').innerHTML,/戰鬥外使用治療技能回血/);assert.deepEqual(r.errors,[]);
});
test('Ailin Healing Prayer appears in Adventure Config & Healing Settings and accelerates out-of-combat recovery when enabled',()=>{
 const {ADD_TEST_COMPANIONS}=require('./headless-runtime.cjs');
 function runAilinRecovery(on){
  const r=loadRuntime(root);r.ctx.performance.now=performance.now.bind(performance);r.ctx.setTimeout=fn=>setImmediate(fn);
  r.run(ADD_TEST_COMPANIONS);
  r.run(`selectSaveSlot(1);start(0);closeModal();recruitCompanion(13);closeModal();party.active=[0,13];syncParty();
   playerHero().autoPotion=false;partyMember(13).autoPotion=false;
   setHeroRecoveryHealing(13,${on});startSelectedExploration();`);
  const drive=ms=>{for(let i=0;i<ms;i+=50){r.advance(50);r.run('tick()');}};
  for(let i=0;i<200&&r.run('EmberwildSecondsCombat.phase')!=='recovery';i++){r.run('for(const e of foes)e.hp=Math.min(e.hp,1);');drive(500);}
  assert.equal(r.run('EmberwildSecondsCombat.phase'),'recovery');
  r.run(`EmberwildSecondsCombat.timeline.reduceCooldowns(heroKey(partyMember(13)),3600);
   playerHero().hp=Math.round(stats(playerHero()).hp*.25);
   globalThis.hp0=playerHero().hp;
   globalThis.mp0=EmberwildSecondsCombat.timeline.actor(heroKey(partyMember(13))).mp;
   logs=[];`);
  // 8 simulated seconds: a busy CI machine sometimes needed more than 4s before Ailin's turn came up.
  // MP regenerates during recovery, so track the lowest MP seen to detect the cast's cost.
  let minMp=r.run('mp0');
  for(let i=0;i<8000;i+=50){r.advance(50);r.run('tick()');minMp=Math.min(minMp,r.run('EmberwildSecondsCombat.timeline.actor(heroKey(partyMember(13))).mp'));}
  return {
   r,
   gain:r.run('playerHero().hp - hp0'),
   healed:r.run('logs.some(l=>/艾琳・治癒禱言 → .*恢復/.test(String(l.text||l.message||l)))'),
   spent:r.run('mp0')-minMp
  };
 }
 const on=runAilinRecovery(true),off=runAilinRecovery(false);
 assert.equal(on.healed,true,'Ailin casts 治癒禱言 during out-of-combat recovery when enabled');
 assert.equal(off.healed,false,'Ailin does not cast 治癒禱言 during recovery when disabled');
 assert(on.gain>off.gain,`enabled recovery should heal faster: on=${on.gain}, off=${off.gain}`);
 assert(on.spent>0,'casting 治癒禱言 out of combat consumes MP');

 // Verify both Adventure Config and Auto Healing Settings detect Ailin's 治癒禱言 and stay in sync
 const ui=on.r;
 ui.run('openAdventureConfig()');
 const advHtml=ui.elements.get('modal').innerHTML;
 assert.match(advHtml,/data-recovery-healer="13"[\s\S]*?checked[\s\S]*?艾琳[\s\S]*?治癒禱言/,'Adventure Config must expose Ailin 治癒禱言 toggle');
 ui.run('setHeroRecoveryHealing(13,false)');
 assert.doesNotMatch(ui.elements.get('modal').innerHTML,/data-recovery-healer="13"[^>]*><input type="checkbox" checked/,'toggling off updates Adventure Config immediately');
 ui.run('setHeroRecoveryHealing(13,true);openHealingSettings()');
 const healHtml=ui.elements.get('modal').innerHTML;
 assert.match(healHtml,/艾琳[\s\S]*?已配置：治癒禱言/,'Auto Healing Settings must list 治癒禱言 for Ailin instead of 目前沒有配置治療技能');
 assert.deepEqual(on.r.errors,[]);assert.deepEqual(off.r.errors,[]);
});

