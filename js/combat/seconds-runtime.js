/* The shared live/offline seconds driver. Existing damage, targeting, equipment,
   death-chain and reward handlers remain authoritative. No round generator runs. */
(()=>{
 'use strict';
 const Schema=EmberwildSecondsSchema,S=__EMBERWILD_SKILLS,E=EmberwildSecondsTimeline;
 const copy=Schema.copy,key=x=>Object.hasOwn(x||{},'job')?heroKey(x):x?.id;
 let source=Schema.normalize(exportableBalance()),engine=null,owner=null,serial=0,ended=false,importing=0,currentTiming=null;
 let pendingRestore=null,encounterStart=0,scheduledAt=0,needsRoster=true,procReady={},phase="combat",recoveryUntil=0,continuing=false;
 const config=()=>source.balanceSettings.combat.seconds;
 const unit=id=>party?.members.find(h=>heroKey(h)===id)||foes.find(e=>e.id===id);
 const skill=id=>S.byId(id)||source.skillSystem.definitions.find(s=>s.id===id);
 const adapter=(h,s)=>s?EmberwildSkillSystem.adapterFor(s,h.job):null;
 const timing=s=>s?.timing||source.skillSystem.definitions.find(x=>x.id===s?.id)?.timing;
 const statusList=()=>EmberwildStatusCombatState.seconds.instances(),statusDefs=()=>EmberwildStatusCombatState.seconds.definitions();
 // v0.264: each hero and companion has its own base action interval and minimum interval (the speed cap). A companion
 // plan may override its class values (actionTiming); otherwise the class row of combat.seconds.classes applies.
 const actorTiming=h=>{const row=config().classes.find(x=>x.job===h.job)||{},own=Number.isInteger(h?.companionId)?globalThis.__EMBERWILD_COMPANION_TEST_API?.companionPlan?.(h)?.actionTiming:null;return {baseIntervalSeconds:own?.baseIntervalSeconds??row.baseIntervalSeconds,minIntervalSeconds:own?.minIntervalSeconds??row.minIntervalSeconds??EmberwildActionSpeed.DEFAULT_MIN_INTERVAL};};
 const actorInterval=h=>actorTiming(h).baseIntervalSeconds;
 const monsterTiming=x=>source.balanceSettings.monsters.catalog.find(m=>m.id===x.monsterId)?.timing||{};
 // Emergency skills only fire when their condition holds and take the action before any other ready skill.
 const emergencySkill=(d,t)=>{const effect=d?.effect||d?.kind;return effect==='revive'||['heal','regen'].includes(effect)&&t?.condition==='injured';};
 // v0.075: each cooldown reduction source has its own percent or fixed-seconds rule (combat.seconds.cooldownReduction).
 const cdr=()=>config().cooldownReduction||Schema.defaultCooldownReduction();
 function cdrPoints(h,s){
  const a=adapter(h,s),core=a?.kind==='core',i=a?.index,fixed=globalThis.equipmentIdentityEffectNumber;
  return {affixAll:equipment(h).filter(g=>g.job===h.job||g.slot===1).flatMap(g=>g.affix||[]).filter(a=>a.type===16).reduce((n,a)=>n+(Number(a.value)||0),0),
   affixSkill:core?bonusFor(i,5,h):0,fixedAll:Math.max(0,Math.round(fixed?.(h,'allCooldownReduction')||0)),fixedSkill:core?Math.max(0,Math.round(fixed?.(h,'skillCooldownReduction',i)||0)):0,
   // v0.215 weapon base 技能冷卻 −X%: percent points added directly to the percent part (no per-point source rule).
   directPercent:Math.max(0,Number(fixed?.(h,'cooldownPct'))||0)};
 }
 function reducedCooldown(h,s,extra={}){return Schema.applyCooldownReduction(timing(s).cooldownSeconds,{...cdrPoints(h,s),...extra},cdr(),config().minimumActionIntervalSeconds);}
 const mono=()=>engine?engine.now/1e6:partyClock;
 function mana(h){
  const c=config().mana;if(!Object.hasOwn(h,'job')){const t=source.balanceSettings.monsters.catalog.find(m=>m.id===h.monsterId)?.timing||{};return {maxMp:t.maxMp??c.maxMp,regen:t.regenPerSecond??c.regenPerSecond,cost:t.costMultiplier??c.costMultiplier};}const extras=equipment(h).map(g=>g.mana??itemForm(g)?.mana).filter(Boolean);
  return {maxMp:Math.max(1,(h.mana?.maxMp??c.maxMp)+extras.reduce((n,x)=>n+(Number(x.maxMp)||0),0)),regen:Math.max(0,(h.mana?.regenPerSecond??c.regenPerSecond)+extras.reduce((n,x)=>n+(Number(x.regenPerSecond)||0),0)),cost:Math.max(0,(h.mana?.costMultiplier??c.costMultiplier)-extras.reduce((n,x)=>n+(Number(x.costReduction)||0),0))};
 }
 // 天賦樹 fixed cuts (seconds) apply after every other reduction and never go below the minimum action interval.
 function skillCooldownSeconds(h,s){const base=reducedCooldown(h,s),cut=Number(globalThis.__EMBERWILD_TALENT_COOLDOWN_CUT?.(h,s))||0;return cut>0?Math.max(Math.min(base,config().minimumActionIntervalSeconds||0),base-cut):base;}
 // The total speed bonus of a hero or companion (percent points), from the finished battle stats.
 function heroSpeedPct(h){return EmberwildActionSpeed.checkPct(battleStats(h).speedPct??0);}
 const engineConfig=()=>({minimumActionIntervalSeconds:config().minimumActionIntervalSeconds,referenceSpeed:config().referenceSpeed,speed:copy(config().speedRule)});
 function definition(x){
  const hero=Object.hasOwn(x,'job'),m=mana(x);
  const rows=hero?[...x.active.filter(i=>i!==null).map(i=>S.byPosition(x.job,'core',i)),...x.supportSlots.filter(i=>i!==null).map(i=>S.byPosition(x.job,'support',i)),...(globalThis.__EMBERWILD_TOKEN_SKILL?.(x)?[S.byId(globalThis.__EMBERWILD_TOKEN_SKILL(x))]:[])].filter(s=>s&&['active','support'].includes(s.type)&&!s.disabled&&S.learned(x,s)):
   (GAMEPLAY_SETTINGS.monsters.catalog.find(m=>m.id===x.monsterId)?.skillAssignments||[]).map(r=>skill(r.skillId)).filter(s=>s?.type==='active'&&!s.disabled&&x.lv>=(s.requiredLevel||1)&&sharedSkillScopeAllowsEnemy(s.usageScope||'character',x.kind));
  const skills=[...new Map(rows.map(s=>[s.id,s])).values()].map(s=>{const t=timing(s);return {id:s.id,type:'active',cooldownSeconds:hero?skillCooldownSeconds(x,s):t.cooldownSeconds,initialReadyInSeconds:Schema.initialCooldownSeconds(s.timing?s:{...s,timing:t}),castSeconds:t.castSeconds,actionCostSeconds:t.actionCostSeconds,mpCost:t.mpCost,priority:t.priority,emergency:emergencySkill(s,t)};});
  const own=hero?actorTiming(x):monsterTiming(x);
  return {id:key(x),baseIntervalSeconds:hero?own.baseIntervalSeconds:own.baseIntervalSeconds??config().actionReferenceSeconds,
   ...(own.minIntervalSeconds!==undefined?{minIntervalSeconds:own.minIntervalSeconds}:{}),
   ...(hero?{speedPct:heroSpeedPct(x)}:{speed:combatSpeed(x)}),mp:Math.max(0,Math.min(m.maxMp,Number.isFinite(x.mp)?x.mp:m.maxMp)),maxMp:m.maxMp,mpRegenPerSecond:m.regen,skills};
 }
 // Out-of-combat healing (v0.068): during recovery a hero whose 戰鬥外治療 option is on may cast equipped heal or regen
 // skills on allies below the recovery HP target. Nothing else acts while no enemy is present.
 const recoveryHealer=x=>phase==='recovery'&&!!x&&Object.hasOwn(x,'job')&&x.recoveryHealing===true&&x.hp>0;
 // v0.280: out of combat the action bar keeps running. On each action a hero below the 尋怪門檻 drinks a healing potion while
 // its HP is under its out-of-combat potion threshold, then rests (a share of max HP and MP per action) until the 尋怪門檻.
 // Exploration resumes only when every living hero has met the 尋怪門檻.
 function heroMp(h){const m=mana(h);return {max:m.maxMp,now:engine?.actors.some(a=>a.definition.id===key(h))?engine.actor(key(h)).mp:h.mp??m.maxMp};}
 function recoveryTargetMet(h){const c=thresholds(),max=stats(h).hp,m=heroMp(h);return h.hp>=c.minimumHpRatio*max-1e-9&&m.now>=c.minimumMpRatio*m.max-1e-9;}
 function recoveryAction(h){
  if(!h||!Object.hasOwn(h,'job')||h.hp<=0)return null;
  if(recoveryTargetMet(h))return restWhileWaiting(h)?'rest':null;
  const max=stats(h).hp,potionLine=Math.min(thresholds().minimumHpRatio,(h.recoveryPotionThresholdPct??50)/100);
  if(h.hp<potionLine*max-1e-9&&globalThis.healingPotionWanted?.(h,{ignoreThreshold:true}))return 'potion';
  return 'rest';
 }
 // 等待隊友時繼續休息：自己已達尋怪門檻但 HP 或 MP 未滿，且仍有隊友未達門檻時，休息而不是待命。
 function restWhileWaiting(h){
  if(thresholds().restWhileWaiting!==true)return false;
  const m=heroMp(h);if(h.hp>=stats(h).hp-1e-9&&m.now>=m.max-1e-9)return false;
  return living().some(o=>o!==h&&Object.hasOwn(o,'job')&&!recoveryTargetMet(o));
 }
 const recoveryPending=()=>living().some(h=>Object.hasOwn(h,'job')&&h.hp>0&&!recoveryTargetMet(h));
 function performRecoveryAction(h){
  const action=recoveryAction(h);if(!action)return false;
  if(action==='potion'&&useAutoHealingPotion(h,{ignoreThreshold:true})){recordAction(key(h),characterName(h),'喝藥');return true;}
  const r=config().recovery,max=stats(h).hp,m=heroMp(h);
  const bonus=globalThis.restRecoveryBonus?.(h)||{hp:0,mp:0};const apply=()=>{h.hp=Math.min(max,h.hp+max*(r.restHpFraction??.05)+bonus.hp);if(engine?.actors.some(a=>a.definition.id===key(h))){engine.setMp(key(h),Math.min(m.max,m.now+m.max*(r.restMpFraction??.05)+bonus.mp));h.mp=engine.actor(key(h)).mp;}};
  const fx=globalThis.EmberwildBattleEffects;if(fx?.quiet)fx.quiet(apply);else apply();
  recordAction(key(h),characterName(h),'休息');
  return true;
 }
 // v0.280: in combat a hero at or below the potion threshold drinks instead of acting (potions have no cooldown).
 function combatPotionAction(h){
  if(!Object.hasOwn(h,'job')||h.hp<=0)return false;
  if(globalThis.healingPotionWanted?.(h)&&useAutoHealingPotion(h)){recordAction(key(h),characterName(h),'喝藥');return true;}
  if(h.autoManaPotion&&EmberwildAutoPotions.useMana(h)){recordAction(key(h),characterName(h),'喝藥');return true;}
  return false;
 }
 function canUse(view,s){
  const x=unit(view.id),d=skill(s.id);if(!x||x.hp<=0||!d)return false;
  const hero=Object.hasOwn(x,'job'),t=timing(d),effect=d.effect||d.kind;
  if(phase==='recovery'&&!foes.some(e=>e.hp>0)){if(!recoveryHealer(x)||!['heal','regen'].includes(effect)||!living().some(h=>recoveryAction(h)&&h.hp<thresholds().minimumHpRatio*stats(h).hp-1e-9))return false;return !!S.learned(x,d)&&!__EMBERWILD_CHARACTER_LEVEL?.[d.type==='support'?'supportMissingRequirements':'coreMissingRequirements'](x,adapter(x,d).index,true).length;}
  if((t.minTargets||1)>(hero?foes:living()).filter(e=>e.hp>0).length)return false;
  if(t.requiredTargetStatusId&&!statusList().some(s=>s.statusId===t.requiredTargetStatusId&&unit(s.targetKey)?.hp>0&&(hero?foes:living()).some(x=>key(x)===s.targetKey)))return false;
  if(!hero){const c=EmberwildControlState.states[x.id];if(c?.rage||!living().length)return false;if(effect==='revive')return foes.some(e=>e.hp<=0);if(effect==='summonAllies')return !globalThis.enemySummonsAlive?.(x);if(t.condition==='injured')return foes.some(e=>e.hp>0&&e.hp/e.maxhp<config().healThreshold);if(t.condition==='missingEffect'&&effect==='shield')return x.shield<x.atk*(d.power||0);return true;}
  if(!S.learned(x,d)||__EMBERWILD_CHARACTER_LEVEL?.[d.type==='support'?'supportMissingRequirements':'coreMissingRequirements'](x,adapter(x,d).index,true).length)return false;
  if(['revive'].includes(effect))return heroes().some(h=>h.hp<=0);
  // 任一存活隊友（含自己）的嘲諷仍在任一存活敵人身上時，不再施放嘲諷。
  if(effect==='tauntRage'||d.systemEffect==='taunt'){
   const allies=new Set(living().map(h=>memberKey(h))),alive=new Set(foes.filter(e=>e.hp>0).map(e=>e.id));
   if(effects.some(f=>f.kind==='skillTaunt'&&alive.has(f.target)&&f.until>partyClock&&allies.has(f.source)))return false;
   if(foes.some(e=>e.hp>0&&allies.has(EmberwildControlState.states[e.id]?.rage?.tauntHeroJob)))return false;
  }
  if(['heal','regen'].includes(effect)&&t.condition==='injured')return living().some(h=>h.hp/stats(h).hp<config().healThreshold);
  if(t.condition==='missingEffect'){
   const present=effects.some(f=>f.secondsSkillId===d.id&&(f.sourceKey??f.source)===memberKey(x)&&f.until>partyClock);
   const custom=statusList().some(a=>a.sourceKey===memberKey(x)&&a.statusId===d.statusId&&partyClock<a.expiresClock);
   if(present||custom)return false;
   if(effect==='shield'&&!d.systemEffect&&x.shield>=battleStats(x).atk*(d.power||0))return false;
  }
  if(d.statusId&&!__EMBERWILD_STATUS_TEST_API.definitions.some(v=>v.id===d.statusId))return false;
  if(d.statusId&&d.statusTarget==='rankedAllies'&&!d.statusTargetIncludeSelf&&!living().some(h=>h!==x))return false;
  if(d.type==='support'&&['allies','weakest','self'].includes(d.target))return living().length>0;
  if(d.target==='enemies'||(d.maxTargets||1)>1||d.statusTarget==='enemies')return foes.some(e=>e.hp>0);
  if(['polymorph','freeze','fear','tauntRage'].includes(effect))return singleTargetEnemyPool().some(e=>!EmberwildControlState.states[e.id]?.[effect==='tauntRage'?'rage':effect]);
  return singleTargetEnemyPool().length>0;
 }
 function ensure(){
  if(!party)return null;
  if(owner!==party){engine=null;owner=party;ended=false;phase="combat";recoveryUntil=0;scheduledAt=partyClock;needsRoster=true;procReady={};}
  if(!engine){engine=E.create(engineConfig(),[],handlers);engine.now=Math.round(partyClock*1e6);}
  return engine;
 }
 // v0.264: v0.261 retired most class and companion skills (marked deleted, kept in the skill database for later use).
 // Older saves can still hold their cooldown records; drop only records of deleted skills. Monster skills, equipment
 // skills (uniqueSkillId) and token-extracted skills (extractedSkillId) are never marked deleted and are untouched.
 const retired=d=>!!d&&d.deleted===true;
 function purgeRetiredSkills(){
  if(!party)return 0;let removed=0;
  for(const h of party.members){
   const prefix=memberKey(h)+'-';
   for(const [box,kind] of [[actorCooldowns,'core'],[supportCooldowns,'support']])for(const k of Object.keys(box||{}))if(k.startsWith(prefix)){const i=Number(k.slice(prefix.length));if(Number.isInteger(i)&&retired(S.byPosition(h.job,kind,i))){delete box[k];removed++;}}
  }
  for(const a of engine?.actors||[])for(const box of [a.ready,a.readyArchive,a.retryAt])for(const id of Object.keys(box||{}))if(retired(skill(id))&&!a.definition.skills.some(s=>s.id===id)){delete box[id];removed++;}
  return removed;
 }
 function syncRoster(){
  if(!ensure())return;purgeRetiredSkills();
  engine.config=engineConfig();
  engine.syncActors([...heroes(),...foes].map(definition));
  const retained=[...party.members,...foes].map(x=>key(x)+':');procReady=Object.fromEntries(Object.entries(procReady).filter(([id])=>retained.some(prefix=>id.startsWith(prefix))));
  for(const a of engine.actors){const x=unit(a.definition.id);a.alive=!!x&&x.hp>0;}
  syncResources();
 }
 // v0.074: every encounter re-initializes every actor's basic charge, active/support initial cooldowns and
 // trigger cooldowns; out-of-combat time never counts toward the next encounter's skill cooldowns.
 function startEncounterTimers(){engine.resetEncounter(engine.actors.map(a=>a.definition.id));procReady={};}
 function syncResources(){
  if(!engine)return;
  for(const a of engine.actors){const x=unit(a.definition.id);if(!x)continue;
   if(x.hp<=0&&a.alive)engine.setAlive(a.definition.id,false);else if(x.hp>0&&!a.alive)engine.setAlive(a.definition.id,true);
   {const m=mana(x);if(a.definition.maxMp!==m.maxMp)engine.setMaxMp(key(x),m.maxMp);engine.setMpRegen(key(x),m.regen*(phase==='recovery'&&Object.hasOwn(x,'job')?config().recovery.mpRegenMultiplier:1));engine.setMpCostMultiplier(key(x),Math.max(0,m.cost));}
   if(Object.hasOwn(x,'job')){if(engine.player(a)){const pct=heroSpeedPct(x);if(pct!==a.speedPct)engine.setSpeedPct(key(x),pct);}else needsRoster=true;}
   else{const speed=combatSpeed(x);if(speed!==a.speed)engine.setSpeed(key(x),speed);}
   x.mp=engine.mana(a,engine.now); // same value as engine.actor(id).mp without copying the actor view
   if(Object.hasOwn(x,'job'))for(const s of a.definition.skills){const d=skill(s.id);(d.type==='support'?supportCooldowns:actorCooldowns)[memberKey(x)+'-'+adapter(x,d).index]=Math.max(0,(a.ready[s.id]-engine.now)/1e6);}
  }
 }
 function addTimer(id,actorId,duration,interval,payload,control=false,priority=0){
  if(!engine||!unit(actorId))return;
  if(!engine.actors.some(a=>a.definition.id===actorId)){if(engine.executing)return;syncRoster();}
  // A residue below the timeline resolution (1 µs, e.g. a cooldown left at 1e-9 s by float subtraction) has already
  // expired; the timeline rounds it to 0 and rejects it, which would abort combat and offline settlement.
  engine.removeStatus(id);if(duration!==null&&!(Math.round(duration*1e6)>=1))return;
  engine.addStatus({id,actorId,durationSeconds:duration,tickEverySeconds:interval,preventsAction:control,tickPriority:priority,payload,...(payload?.control==='freeze'?{pausesBar:true}:{})});
 }
 function scheduleEffects(before,t,sk){
  if(!engine)return;
  for(const fx of effects)if(!before.has(fx)){
   const byActions=Number.isFinite(fx.actionsLeft);
   if(t&&Number.isFinite(t.durationSeconds)){fx.until=byActions?Number.MAX_SAFE_INTEGER:partyClock+t.durationSeconds;fx.secondsSkillId=sk.id;}
   else if(sk&&!fx.secondsSkillId){fx.secondsSkillId=sk.id;}
   fx.secondsId??='support:'+ ++serial;
   const periodic=fx.kind==='regen'||fx.kind==='poison';
   // Taunt and blind last a number of the target's actions, not seconds: no expiry timer.
   if(byActions)continue;
   addTimer(fx.secondsId,fx.target,Math.max(.000001,fx.until-partyClock),periodic?(fx.tickInterval||t?.tickIntervalSeconds||config().periodicIntervalSeconds):null,{kind:'effect',id:fx.secondsId});
  }
 }
 function scheduleControls(t=null){
  if(!engine)return;
  const states=EmberwildControlState.states;
  for(const [actorId,c] of Object.entries(states))for(const kind of ['polymorph','freeze','fear','rage'])if(c[kind]){
   const row=c[kind];if(row.secondsUntil!==undefined)continue;if(kind==='rage'&&Number.isInteger(row.tauntHeroJob)||kind==='polymorph')continue;
   const x=unit(actorId),duration=t?((x?.kind==='boss'||x?.kind==='final')&&kind!=='fear'?t.bossDurationSeconds:t.durationSeconds):row.turns*config().actionReferenceSeconds;
   row.secondsUntil=partyClock+duration;row.total=duration;row.turns=duration;
   addTimer('control:'+actorId+':'+kind,actorId,duration,null,{kind:'control',control:kind},kind==='freeze');
  }
 }
 function scheduleStatus(inst,remaining=null){
  if(!ensure())return;
  const d=inst.definition,t=d.timing||source.statusDefinitions.find(s=>s.id===inst.statusId)?.timing||{durationSeconds:d.permanent?null:d.duration*config().durationReferenceSeconds,periodicIntervalSeconds:config().periodicIntervalSeconds,triggerIntervalSeconds:config().triggerIntervalSeconds};
  if(!t)return;
  inst.duration=t.durationSeconds??0;inst.remainingTurns=inst.duration;inst.expiresClock=t.durationSeconds===null?Number.MAX_SAFE_INTEGER:partyClock+t.durationSeconds;inst.seconds=true;
  const duration=remaining??t.durationSeconds;inst.expiresClock=duration===null?Number.MAX_SAFE_INTEGER:partyClock+duration;
  if(d.triggers?.some(t=>t.event==='targetTurnEnd'))addTimer('event:'+inst.id,inst.targetKey,duration,t.triggerIntervalSeconds,{kind:'statusEvent',id:inst.id},false,1);
  addTimer('status:'+inst.id,inst.targetKey,duration,null,{kind:'statusExpiry',id:inst.id},false);
 }
 function cleanTimers(){
  if(!engine)return;
  const ids=new Set(statusList().map(s=>s.id)),fx=new Set(effects.map(s=>s.secondsId));
  const stale=engine.statuses.filter(s=>{
   const p=s.payload;if(p?.kind==='control')return !EmberwildControlState.states[s.actorId]?.[p.control];
   if(p?.kind==='effect')return !fx.has(p.id);
   if(p?.id&&p.kind.startsWith('status'))return !ids.has(p.id);
   return false;
  });
  // removeStatus resumes an action bar that a removed 冰凍 had paused.
  for(const s of stale)engine.removeStatus(s.id);
 }
 function clock(at){
  const delta=Math.max(0,at-partyClock);partyClock=at;
  // v0.094: the per-second recovery regeneration updates HP through EmberwildBattleEffects.quiet; it plays no healing effect (that pulsed every second
  // and hid the effect of real regen ticks such as 晨光祝福).
  // v0.172: gear and token passives that restore a fixed amount of HP per second (regenPerSecond), in and out of battle, quietly.
  if(delta>0)globalThis.__EMBERWILD_GEAR_REGEN?.(delta);
  for(const h of heroes()){h.healPotionCooldownRemaining=Math.max(0,(h.healPotionCooldownRemaining||0)-delta);h.manaPotionCooldownRemaining=Math.max(0,(h.manaPotionCooldownRemaining||0)-delta);for(const id of Object.keys(h.eventPassiveCooldowns||{}))h.eventPassiveCooldowns[id]=Math.max(0,h.eventPassiveCooldowns[id]-delta);const b=h.imbue;if(b?.remainingTurns){b.remainingTurns=Math.max(0,b.remainingTurns-delta);if(!b.remainingTurns)h.imbue=null;}}
  for(const c of Object.values(EmberwildControlState.states))for(const s of Object.values(c))if(s.secondsUntil!==undefined)s.turns=Math.max(0,s.secondsUntil-at);
 }
 function periodicBody(event){
  const p=event.payload,x=unit(event.actorId);if(!p)return;
  if(event.type==='statusExpire'){
   if(p.kind==='supply')automaticSupplies();else if(p.kind==='control')EmberwildControlState.clear(x,p.control);
   else if(p.kind==='effect')effects=effects.filter(f=>f.secondsId!==p.id);
   else if(p.kind==='statusExpiry')EmberwildStatusCombatState.seconds.replaceInstances(statusList().filter(s=>s.id!==p.id));
   return;
  }
  if(!x||x.hp<=0)return;
  if(p.kind==='statusEvent')EmberwildCombatEvents.emit('targetTurnEnd',x,p.id);
  else if(p.kind==='effect'){
   const fx=effects.find(f=>f.secondsId===p.id);if(!fx)return;const caster=partyMember(fx.sourceKey??fx.source);
   if(fx.kind==='regen'){const before=x.hp;x.hp=Math.min(__EMBERWILD_STATUS_TEST_API.maxHp(x),x.hp+__EMBERWILD_STATUS_TEST_API.maxHp(x)*fx.value);if(caster&&x.hp>before)recordCombatContribution(caster,'healing',x.hp-before);}
   else if(fx.kind==='poison'){
    const before=x.hp,maxHp=__EMBERWILD_STATUS_TEST_API.maxHp(x);
    const raw=fx.maxHpPct>0?Math.min(fx.maxDamage||Infinity,maxHp*fx.maxHpPct):(Number(fx.flatDamage)||0);
    const dmg=Math.max(0,Number((raw*(Object.hasOwn(x,'job')?1:(globalThis.curseDamageTakenMultiplier?.(x)??1))).toFixed(2)));
    if(dmg>0){
     x.hp=Math.max(0,Number((x.hp-dmg).toFixed(2)));
     const dealt=Math.max(0,before-x.hp);
     globalThis.EmberwildBattleEffects?.result('resolved',x,caster||null,{label:'中毒'});
     if(caster&&dealt>0&&!Object.hasOwn(x,'job'))recordCombatContribution(caster,'damage',dealt);
     if(Object.hasOwn(x,'job')){
      const src=foes.find(e=>e.id===fx.source)||null;
      globalThis.EmberwildTokenRuntime?.afterDamage?.(x,src,before,x.hp);
      note(characterName(x)+' 因中毒受到 '+Number(dealt.toFixed(2))+' 點傷害','enemyDamage');
     }else{
      note((globalThis.combatEnemyName?.(x)||x.name)+' 因中毒受到 '+Number(dealt.toFixed(2))+' 點傷害','playerDamage');
     }
     if(x.hp<=0&&!Object.hasOwn(x,'job')&&!x.rewarded)rewardGroupKill(x);
    }
   }
  }else if(p.kind==='token'){
   const api=__EMBERWILD_TOKEN_TEST,g=api.item(x);if(g&&g.snapshot.ability.event==='round')api.trigger(x,'round');
  }
 }
 function periodic(event){
  const visual=globalThis.EmberwildBattleEffects;
  return visual?.capturing?visual.scope({mode:event.type==='statusExpire'?'skill':'damage',periodic:event.type!=='statusExpire',critical:false},()=>periodicBody(event)):periodicBody(event);
 }

 function castResolved(x,s){
  const d=skill(s.id),before=new Set(effects),t=timing(d);currentTiming=t;
  let ok;
  try{
   if(Object.hasOwn(x,'job'))ok=d.type==='support'?castSupport(x,adapter(x,d).index):castPartySkill(x,adapter(x,d).index,battleStats(x));
   else{const shared=sharedSkillById(d.id),old=x.atk,c=EmberwildControlState.states[x.id];x.atk*=1-(c?.fear?.damageReduction||0);try{ok=EmberwildCombatEvents.action(x,()=>castEnemySharedSkill(x,shared));}finally{x.atk=old;}EmberwildCombatEvents.endTurn(x,ok!==false);}
  }finally{currentTiming=null;}
  if(ok===false){const a=engine.find(key(x));engine.setMp(key(x),Math.min(a.definition.maxMp,engine.actor(key(x)).mp+s.mpCost*a.mpCostMultiplier));a.ready[s.id]=engine.now;engine.deferSkill(key(x),s.id,config().minimumActionIntervalSeconds);return false;}
  scheduleEffects(before,t,d);scheduleControls(t);
  if(Object.hasOwn(x,'job')){
   EmberwildCombatEvents.endTurn(x,true);
  }
  return true;
 }
 function basicAction(x){
   recordAction(key(x),Object.hasOwn(x,'job')?characterName(x):combatEnemyName(x),'普攻');
   if(Object.hasOwn(x,'job')){performHeroBasic(x);EmberwildCombatEvents.endTurn(x,true);}
   else{x.__secondsBasic=true;x.__secondsFearChecked=true;try{performEnemyAction(x);}finally{delete x.__secondsBasic;delete x.__secondsFearChecked;}}

 }
 // 變形 lasts a number of the enemy's actions: each action it would take is spent, while its bar keeps running.
 function polymorphAction(x,st){
  const p=st.polymorph;p.turns--;globalThis.EmberwildBattleEffects?.result('skip',x,x,{label:'變形・無法行動'});
  note(combatEnemyName(x)+' 因變形無法行動'+(p.turns>0?'（剩 '+p.turns+' 次）':'，變形解除')+'。');
  if(p.turns<=0)EmberwildControlState.clear(x,'polymorph');
 }
 function handleEvent(event){
  clock(event.timeSeconds);
  if(event.type==='statusTick'||event.type==='statusExpire'){periodic(event);return;}
  const x=unit(event.actorId);if(!x||x.hp<=0)return;
  x.mp=engine.actor(event.actorId).mp;
  if(event.type==='castStart'){recordAction(event.actorId,Object.hasOwn(x,'job')?characterName(x):combatEnemyName(x),'詠唱');note((Object.hasOwn(x,'job')?characterName(x):combatEnemyName(x))+'開始施放 '+skill(event.skillId).name);return;}
  if(event.type==='interrupt'){note((Object.hasOwn(x,'job')?characterName(x):combatEnemyName(x))+'的施法被中斷。');return;}
  if(event.type==='blocked'){if(x.__secondsHandled){delete x.__secondsHandled;return;}if(foes.some(e=>e.hp>0))note(combatEnemyName(x)+' 因畏懼延後行動。');return;}
  if(event.type==='basic'){
   basicAction(x);  }else if(event.type==='skill'||event.type==='castComplete'){
   const s=engine.find(event.actorId).definition.skills.find(s=>s.id===event.skillId);if(s){if(castResolved(x,s))recordAction(event.actorId,Object.hasOwn(x,'job')?characterName(x):combatEnemyName(x),skill(s.id).name);}
  }
  scheduleEffects(new Set(effects.filter(f=>f.secondsId)),null,null);scheduleControls();
 }
 // During recovery a hero acts only when a heal/regen skill is ready, affordable and allowed right now (v0.093). Otherwise the
 // timeline offered its basic attack, beforeAction refused it and the hero was "blocked" every attack interval: the card
 // flickered and the journal logged 「因畏懼延後行動」 although no fear was involved. Recovery re-checks at least once a second.
 function recoveryHealReady(view){
  const a=engine?.find?.(view.id);if(!a)return false;
  return a.definition.skills.some(s=>{const d=skill(s.id),effect=d?.effect||d?.kind;return ['heal','regen'].includes(effect)&&(a.ready[s.id]||0)<=engine.now&&(a.retryAt?.[s.id]||0)<=engine.now&&engine.mana(a,engine.now)>=engine.mpCost(a,s)&&canUse(view,s)!==false;});
 }
 const handlers={canAct:view=>{const x=unit(view.id);return !!x&&x.hp>0&&living().length>0&&(foes.some(e=>e.hp>0)||phase==='recovery'&&(recoveryHealer(x)&&recoveryHealReady(view)||!!recoveryAction(x)));},canUse,
  // A potion or a rest takes the action: the hero's bar restarts and the skill it would have used keeps its cooldown.
  beforeAction(view,skill){const x=unit(view.id);if(!foes.some(e=>e.hp>0)){if(skill)return recoveryHealer(x);if(phase==='recovery'&&performRecoveryAction(x))x.__secondsHandled=true;return false;}if(Object.hasOwn(x,'job')){if(combatPotionAction(x)){x.__secondsHandled=true;return false;}return true;}const st=EmberwildControlState.states[x.id];if(st?.polymorph?.turns>0){x.__secondsHandled=true;polymorphAction(x,st);return false;}const f=st?.fear;return !f||Math.random()>=f.skipChance;},onEvent:handleEvent};
 // v0.280: potions are taken as an action (beforeAction); nothing is drunk outside a hero's turn any more.
 function automaticSupplies(){}
 // Heroes who fell during a won encounter get back up at 25% HP; recovery then heals them like everyone else.
 function reviveFallen(){const down=heroes().filter(h=>h.hp<=0);for(const h of down){h.hp=Math.max(1,Math.round(stats(h).hp*GS('combat.victoryReviveHpRatio',.25)));h.shield=0;}if(down.length)note(down.map(h=>characterName(h)).join('、')+'在戰鬥結束後復活。');}
 // 地圖 BOSS（kind==='boss'）全數倒下時，剩下的小怪直接撤離，視為勝利；撤離的小怪不給獎勵。
 function retreatMinionsAfterBoss(){
  const bosses=foes.filter(e=>e.kind==='boss');
  if(!bosses.length||bosses.some(e=>e.hp>0))return;
  const rest=foes.filter(e=>e.hp>0);if(!rest.length)return;
  for(const e of rest){e.hp=0;e.rewarded=true;}
  note('首領倒下，其餘敵人撤退。');
 }
 function finish(){
  if(!ended&&living().length)retreatMinionsAfterBoss();
  if(ended||!foes.length||living().length&&foes.some(e=>e.hp>0))return false;
  ended=true;const victory=living().length>0,finalAttempt=foes.some(e=>e.kind==='final');
  EmberwildBattleSummary.finish(victory?'victory':'wipe');
  for(const e of foes)if(e.hp<=0&&!e.rewarded)rewardGroupKill(e);
  const quest=party.questChallenge,special=!!quest||!!party.bossChallenge?.active||finalAttempt;
  EmberwildCombatEvents.clear(false,victory&&!special);EmberwildTokenCombatState.restore([]);
  if(!victory||special){engine.statuses=[];effects=[];EmberwildStatusCombatState.seconds.replaceInstances([]);}else{effects=effects.filter(f=>f.kind!=='poison'&&f.kind!=='blind');cleanTimers();reviveFallen();phase='recovery';recoveryUntil=mono()+config().encounterDelaySeconds;syncResources();}
  if(!victory){running=false;party.members[0].gold-=Math.floor(party.members[0].gold*GS('combat.defeatGoldLoss',.05));note('全隊戰敗，生命已回滿。');refillParty();foes=[];enemy=null;}
  else{if(special)refillParty();note(special?'本次遭遇勝利。':'本次遭遇勝利，進入脫戰恢復。');if(foes.some(e=>e.kind==='final'))running=false;}
  if(activeBattleStat)finalizeBattleStatistics(victory?'victory':'wipe');
  if(finalAttempt){if(victory)EmberwildFinalEncounter.complete(party.map);else EmberwildFinalEncounter.fail(party.map);}
  if(quest)EmberwildQuestEncounter.complete(quest);else if(victory&&party.bossChallenge?.active)EmberwildBossEncounter.complete();
  // Quest and final-stage eligibility is taken before their completion hooks run.
  if(!victory&&!quest&&!finalAttempt)globalThis.EmberwildAutoRetry?.afterWipe();
  return true;
 }
 function thresholds(){return {...config().recovery,...party.explorationRecovery};}
 // v0.280: recovery lasts at least the encounter delay and until no living hero still needs to drink or rest.
 function recoveryWait(){const wait=Math.max(0,recoveryUntil-mono());return recoveryPending()?Infinity:wait;}
 const RECOVERY_STEP_SECONDS=1;
 function recoveryStep(){
  let at=Math.max(mono(),scheduledAt);const progress=engine.advanceTo(at,{maxEvents:2000});clock(engine.now/1e6);cleanTimers();syncResources();if(!progress.complete)return {delaySeconds:.000001};
  automaticSupplies();
  if(!living().length){ended=false;phase='combat';finish();return {delaySeconds:config().encounterDelaySeconds};}
  const wait=recoveryWait();if(wait<=.000001){phase='combat';return null;}
  // Advance at most one second per step so HP regeneration and the battle clock update visibly during a long recovery
  // (v0.089). Regeneration is linear in elapsed time, so splitting the wait does not change when recovery ends.
  const next=engine.nextEvent(),target=Math.min(Number.isFinite(wait)?mono()+wait:mono()+config().durationReferenceSeconds,mono()+RECOVERY_STEP_SECONDS,next?next.at/1e6:Infinity);scheduledAt=Math.max(mono()+.000001,target);return {delaySeconds:scheduledAt-mono()};
 }
 function step(){if(foes.some(e=>e.hp>0)&&!EmberwildBattleConfiguration.pending())EmberwildBattleConfiguration.begin();return EmberwildBattleConfiguration.combat(stepCore);}
 function stepCore(){
  ensure();
  if(phase==='recovery'){const waiting=recoveryStep();if(waiting)return waiting;}
  if(!foes.some(e=>e.hp>0)||ended){
   if(!ended&&foes.length&&finish()&&phase==='recovery'){scheduledAt=recoveryUntil;return {delaySeconds:Math.max(.000001,recoveryUntil-mono())};}
   if(!running)return {delaySeconds:config().encounterDelaySeconds};
   const next=Math.max(mono(),scheduledAt);engine.advanceTo(next,{maxEvents:1});clock(next);
   spawnGroup();ended=false;encounterStart=partyClock;syncRoster();startEncounterTimers();
   const before=new Set(effects);
   for(const h of heroes()){
    __EMBERWILD_TOKEN_TEST.ensureBattle(h);const g=__EMBERWILD_TOKEN_TEST.item(h);if(g?.snapshot.ability.event==='round'){const t=tokenTiming(g);addTimer('token:'+key(h),key(h),null,t.triggerIntervalSeconds,{kind:'token'});const timer=engine.statuses.find(s=>s.id==='token:'+key(h));timer.next=engine.now+Math.round(t.firstTriggerSeconds*1e6);}
   }
   scheduleEffects(before,null,null);
  }else if(!engine.actors.length||needsRoster){
   const fresh=!engine.actors.some(a=>foes.some(e=>key(e)===a.definition.id));
   encounterStart=partyClock;syncRoster();if(fresh)startEncounterTimers();
   const before=new Set(effects);
   for(const h of heroes()){
    __EMBERWILD_TOKEN_TEST.ensureBattle(h);const g=__EMBERWILD_TOKEN_TEST.item(h);if(g?.snapshot.ability.event==='round'){
     const t=tokenTiming(g);addTimer('token:'+key(h),key(h),null,t.triggerIntervalSeconds,{kind:'token'});engine.statuses.find(s=>s.id==='token:'+key(h)).next=engine.now+Math.round(t.firstTriggerSeconds*1e6);
    }
   }
   scheduleEffects(before,null,null);
  }
  needsRoster=false;
  scheduleControls();cleanTimers();syncResources();automaticSupplies();
  let next=engine.nextEvent();
  if(!next){const at=Math.max(mono(),scheduledAt);engine.advanceTo(at);clock(at);scheduledAt=at+config().actionReferenceSeconds;return {delaySeconds:config().actionReferenceSeconds};}
  if(next.at/1e6>scheduledAt){scheduledAt=next.at/1e6;return {delaySeconds:Math.max(.000001,scheduledAt-mono())};}
  const at=next.at/1e6;currentEvents=[];lastActionOrder=[];actionVisualTime=Date.now();let count=0,dotPhase=true;
  while((next=engine.nextEvent())&&next.at/1e6===at&&count++<2000){
   if(dotPhase&&next.priority>0){EmberwildCombatEvents.scanDeaths();EmberwildCombatEvents.drain();dotPhase=false;syncResources();if(!living().length||!foes.some(e=>e.hp>0))break;}
   clock(at);
   engine.advanceTo(at,{maxEvents:1});cleanTimers();syncResources();automaticSupplies();
   if(!dotPhase&&(!living().length||!foes.some(e=>e.hp>0)))break;
  }
  EmberwildCombatEvents.scanDeaths();EmberwildCombatEvents.drain();syncResources();
  for(const e of foes)if(e.hp<=0&&!e.rewarded)rewardGroupKill(e);
  if(finish()){scheduledAt=mono()+config().encounterDelaySeconds;return {delaySeconds:config().encounterDelaySeconds};}
  next=engine.nextEvent();scheduledAt=next?next.at/1e6:mono()+config().actionReferenceSeconds;return {delaySeconds:Math.max(.000001,scheduledAt-mono())};
 }
 function tokenTiming(g){const a=g?.snapshot?.ability;if(a?.timing)return a.timing;return {cooldownSeconds:(a?.cooldown||0)*config().actionReferenceSeconds,durationSeconds:(a?.duration||0)*config().durationReferenceSeconds,triggerIntervalSeconds:config().durationReferenceSeconds,firstTriggerSeconds:(a?.threshold||1)*config().durationReferenceSeconds};}
 function install(doc){
  source=doc;GAMEPLAY_SETTINGS.combat.seconds=copy(config());
  for(const [j,group] of ITEM_FORMS.entries())for(const [k,slot] of group.entries())for(const [i,form] of slot.entries()){const mana=doc.equipmentForms?.[j]?.[k]?.[i]?.mana;if(mana)form.mana=copy(mana);else delete form.mana;}
  for(const s of S.system().definitions){const original=doc.skillSystem.definitions.find(x=>x.id===s.id);if(original)s.timing=copy(original.timing);}
  for(const d of statusDefs()){const original=doc.statusDefinitions.find(x=>x.id===d.id);if(original)d.timing=copy(original.timing);}
  for(const item of SHOP){const original=doc.items.find(x=>x.id===item.id);if(original?.timing)item.timing=copy(original.timing);}
 }
 function pack(){if(!party)return null;ensure();syncResources();return {version:1,timeline:engine.snapshot(),uidSerial,serial,ended,phase,recoveryUntil,encounterStart,scheduledAt,procReady:copy(procReady)};}
 function restore(raw){engine=null;owner=party;ended=false;phase="combat";recoveryUntil=0;pendingRestore=raw;
  if(raw){engine=E.restore(raw.timeline,handlers);serial=raw.serial;if(raw.uidSerial!==undefined)uidSerial=raw.uidSerial;ended=raw.ended;phase=raw.phase||"combat";recoveryUntil=raw.recoveryUntil||0;encounterStart=raw.encounterStart;scheduledAt=raw.scheduledAt??engine.now/1e6;needsRoster=false;procReady=copy(raw.procReady);partyClock=engine.now/1e6;/* v0.196: a snapshot from before the speed rule holds heroes in the old speed mode; rebuild them from current stats on the next step. */if(engine.actors.some(a=>!engine.player(a)&&party?.members.some(h=>key(h)===a.definition.id)))needsRoster=true;purgeRetiredSkills();syncResources();}
 }
 function migrateLegacy(){
  if(!party)return;const before=partyClock,oldCds=copy(actorCooldowns),oldSupports=copy(supportCooldowns);partyClock=0;scheduledAt=0;restore(null);ensure();syncRoster();
  for(const h of party.members){if(h.imbue&&h.imbue.clock!=='battleSeconds'){h.imbue.remainingTurns*=config().durationReferenceSeconds;h.imbue.totalTurns=(h.imbue.totalTurns||0)*config().durationReferenceSeconds;h.imbue.clock='battleSeconds';}h.healPotionCooldownRemaining=(h.healPotionCooldownRemaining||0)*actorInterval(h);}
  for(const fx of effects){fx.until=Math.max(0,fx.until-before)*config().durationReferenceSeconds;delete fx.secondsId;}
  for(const c of Object.values(EmberwildControlState.states))for(const row of Object.values(c))delete row.secondsUntil;
  for(const inst of statusList()){const left=inst.definition.permanent?null:Math.max(.000001,(inst.expiresClock===Number.MAX_SAFE_INTEGER?inst.remainingTurns:inst.expiresClock-before)*config().durationReferenceSeconds);inst.appliedClock=0;delete inst.seconds;scheduleStatus(inst,left);}
  scheduleEffects(new Set(),null,null);scheduleControls();
  for(const h of heroes()){const a=engine.find(key(h));for(const s of a.definition.skills){const d=skill(s.id),old=(d.type==='support'?oldSupports:oldCds)[memberKey(h)+'-'+adapter(h,d).index]||0;a.ready[s.id]=Math.round(old*actorInterval(h)*1e6);}}
  const enemyCds=EmberwildEnemyCombatState.pack();for(const e of foes){const a=engine.find(key(e)),base=source.balanceSettings.monsters.catalog.find(m=>m.id===e.monsterId)?.timing.baseIntervalSeconds??config().actionReferenceSeconds;for(const s of a.definition.skills)a.ready[s.id]=Math.round((enemyCds[e.id]?.[s.id]||0)*base*1e6);}
  const c=party.offlineExploration;if(c){c.version=3;c.combat=null;}
 }
 const oldValidate=validateBalanceConfig,oldApply=applyBalanceConfig,oldExport=exportableBalance;
 const potionMigrate=input=>input&&typeof input==='object'&&globalThis.EmberwildHealingPotions?EmberwildHealingPotions.migrate(copy(input)):input;
 validateBalanceConfig=function(input){if(importing)return oldValidate(input);Schema.assertJSON(input);input=potionMigrate(input);const d=Schema.normalize(input);return Schema.attach(oldValidate(Schema.legacy(d)),d);};
 // A failed import is rolled back by inner layers with a document exported while importing, which has no seconds fields;
 // restore the seconds rules in force before this import so monster intervals and skill timing are not reset to defaults.
 applyBalanceConfig=function(input,options={}){Schema.assertJSON(input);input=potionMigrate(input);const d=Schema.normalize(input),prior=source;importing++;let out,failed=true;try{out=oldApply(Schema.legacy(d),{...options,persist:false});failed=false;}finally{importing--;if(failed&&importing===0)install(prior);}install(Schema.normalize(Schema.attach(oldExport(),d)));engine=null;owner=party;if(party?.offlineExploration?.combat?.seconds)restore(party.offlineExploration.combat.seconds);else if(party&&foes.length)migrateLegacy();if(options.persist!==false)localStorage.setItem(BALANCE_KEY,JSON.stringify(exportableBalance()));return out;};
 exportableBalance=function(){const d=oldExport();return importing?d:Schema.attach(d,source);};
 const oldEnemyCast=castEnemySharedSkill;castEnemySharedSkill=function(e,s,...args){const d=skill(s?.id);if(d?.type!=='proc')return oldEnemyCast(e,s,...args);const k=key(e)+':'+d.id;if((procReady[k]||0)>partyClock)return false;const out=oldEnemyCast(e,s,...args);if(out!==false)procReady[k]=partyClock+(timing(d)?.cooldownSeconds||0);return out;};
 const oldCast=castPartySkill,oldSupport=castSupport;
 castPartySkill=function(h,i,v){const d=S.byPosition(h?.job,'core',i),k=key(h)+':'+d?.id;if(d?.type==='proc'&&(procReady[k]||0)>partyClock)return false;const before=new Set(effects),t=timing(d);const out=oldCast(h,i,v);if(out!==false){if(d?.type==='proc')procReady[k]=partyClock+(t?.cooldownSeconds||0);scheduleEffects(before,t,d);scheduleControls(t);}return out;};
 castSupport=function(h,i){const before=new Set(effects),d=S.byPosition(h?.job,'support',i),out=oldSupport(h,i);if(out!==false){scheduleEffects(before,timing(d),d);scheduleControls(timing(d));}return out;};
 const oldNote=note;note=function(text,type){const secs=partyClock||0,stamp=String(Math.floor(secs/60)).padStart(2,'0')+':'+(secs%60).toFixed(1).padStart(4,'0');let value=String(text);if(currentTiming)value=value.replace(/\d+(?:\.\d+)? 回合/g,currentTiming.durationSeconds+' 秒');value=value.replace(/回合/g,'秒');return oldNote('['+stamp+'] '+value,type);};
 skillManaCost=function(i,h=state){return timing(S.byPosition(h.job,'core',i))?.mpCost||0;};
 skillCooldown=function(i,h=state){const s=S.byPosition(h.job,'core',i);return s?(s.type==='proc'?timing(s).cooldownSeconds:skillCooldownSeconds(h,s)):0;};
 supportSkillCooldown=function(h,i){const s=S.byPosition(h.job,'support',i);return s?(s.type==='proc'?timing(s).cooldownSeconds:skillCooldownSeconds(h,s)):0;};
 const oldReset=resetEncounter;resetEncounter=function(...args){const out=oldReset(...args);engine=null;owner=party;ended=false;phase="combat";recoveryUntil=0;scheduledAt=partyClock;needsRoster=true;procReady={};return out;};
 const MAX_FOES=5;
 const oldSpawn=spawnGroup;spawnGroup=function(...args){
  const normal=!party.bossChallenge?.active&&!party.questChallenge&&!isFinalMap(party.map),cds=copy(actorCooldowns),supports=copy(supportCooldowns),ids=new Set(party.members.map(key)),vitals=party.members.map(h=>({h,hp:h.hp,mp:h.mp,shield:h.shield})),kept=effects.filter(f=>ids.has(f.target)),statuses=statusList().filter(s=>ids.has(s.targetKey)),controls=EmberwildControlCombatState.pack();
  continuing=normal;let out;try{out=oldSpawn(...args);}finally{continuing=false;}
  // At most five foes per encounter. Bosses are kept first; the rest keep their
  // configured order, which is also the order simultaneous deaths resolve in.
  if(foes.length>MAX_FOES){const keep=new Set(foes.filter(e=>['boss','final'].includes(e.kind)).slice(0,MAX_FOES));for(const e of foes){if(keep.size>=MAX_FOES)break;keep.add(e);}foes=foes.filter(e=>keep.has(e));enemy=foes[0];}
  if(normal){for(const v of vitals){v.h.hp=Math.min(v.hp,stats(v.h).hp);if(v.mp!==undefined)v.h.mp=v.mp;v.h.shield=v.shield;}effects=kept;EmberwildStatusCombatState.seconds.replaceInstances(statuses);EmberwildControlCombatState.restore({...controls,states:Object.fromEntries(Object.entries(controls.states).filter(([id])=>ids.has(id))),summons:[]});}
  actorCooldowns=cds;supportCooldowns=supports;needsRoster=true;return out;
 };
 const oldPack=packParty,oldPartyValidate=validateParty;
 packParty=function(){const out=oldPack();if(party){delete out.huntingMode;delete out.currentHuntingMode;if(party.explorationRecovery)out.explorationRecovery=copy(party.explorationRecovery);}return out;};
 validateParty=function(raw){const out=oldPartyValidate(raw);/* v0.215: the hunting mode (single/group) is gone; older saves drop huntingMode and currentHuntingMode. */delete out.huntingMode;delete out.currentHuntingMode;if(raw?.explorationRecovery!==undefined){const r=raw.explorationRecovery;if(!r||['minimumHpRatio','minimumMpRatio'].some(k=>typeof r[k]!=='number'||!Number.isFinite(r[k])||r[k]<0||r[k]>1))throw Error('探索恢復門檻無效');if(r.restWhileWaiting!==undefined&&typeof r.restWhileWaiting!=='boolean')throw Error('探索恢復門檻無效');out.explorationRecovery=copy(r);}return out;};
 globalThis.setRecoveryThresholds=function(hp,mp){if(!party||![hp,mp].every(x=>Number.isFinite(x)&&x>=0&&x<=1))return false;EmberwildOffline.sync();if(EmberwildOffline.busy||EmberwildOffline.failed)return false;party.explorationRecovery={...(party.explorationRecovery||{}),minimumHpRatio:hp,minimumMpRatio:mp};save();render();return true;};
 globalThis.setRestWhileWaiting=function(on){if(!party)return false;EmberwildOffline.sync();if(EmberwildOffline.busy||EmberwildOffline.failed)return false;const t=thresholds();party.explorationRecovery={...(party.explorationRecovery||{}),minimumHpRatio:t.minimumHpRatio,minimumMpRatio:t.minimumMpRatio,restWhileWaiting:on===true};save();render();return true;};
 globalThis.DreamingAbyssSecondsCombat={active:true,/* v0.226 monster effects: a summon joins at the next step; 纏藤 restarts one hero's action bar. */rosterChanged(){needsRoster=true;},resetActionBar(id){if(engine?.actors.some(a=>a.definition.id===id))engine.resetBar(id);},
  // v0.264: the action the unit will take when its bar runs out, from the same rule the timeline executes (null when it cannot act).
  purgeRetiredSkills,previewNextAction(id,atSeconds){if(!engine?.actors.some(a=>a.definition.id===id))return null;let p;try{p=engine.previewNextAction(id,atSeconds);}catch{return null;}if(p?.type==='basic'&&phase==='recovery'&&!foes.some(e=>e.hp>0)){const x=unit(id);if(!x||!Object.hasOwn(x,'job'))return {type:'idle'};return {type:recoveryAction(x)||'idle'};}return p;},actorTiming,maxEncounterSize:MAX_FOES,config,thresholds,get phase(){return phase;},get nextSimulationAt(){return scheduledAt;},get continuing(){return continuing;},resourceProfile:mana,step,pack,restore,migrateLegacy,tokenTiming,statusApplied:scheduleStatus,get timeline(){return engine;},get source(){return source;},ensure,sync:syncResources,
  encounterSize(){return Schema.encounterCount(config().encounterByTeamSize,heroes().length,Math.random);},
  // v0.215: the encounter size range for the deployed team (seconds-schema encounterByTeamSize).
  encounterRange(){return Schema.encounterRange(config().encounterByTeamSize,heroes().length);},
  validateSnapshot(raw){if(raw!==null){if(raw.phase!==undefined&&!['combat','recovery'].includes(raw.phase)||raw.recoveryUntil!==undefined&&(!Number.isFinite(raw.recoveryUntil)||raw.recoveryUntil<0)||raw.version!==1||!Number.isSafeInteger(raw.serial)||raw.serial<0||typeof raw.ended!=='boolean'||!Number.isFinite(raw.encounterStart)||raw.scheduledAt!==undefined&&(!Number.isFinite(raw.scheduledAt)||raw.scheduledAt<0)||raw.uidSerial!==undefined&&(!Number.isSafeInteger(raw.uidSerial)||raw.uidSerial<0))throw Error('秒數快照無效');E.restore(raw.timeline);}},
  // Enemy-death passives cut the remaining cooldowns by their rule: fixed seconds, or a percent of each skill's reuse cooldown.
  reduceCooldowns(h,points){if(!engine?.actors.some(a=>a.definition.id===key(h)))return;const r=cdr().sources.enemyDeath,a=engine.find(key(h)),now=engine.now;
   for(const box of [a.ready,a.readyArchive])for(const id of Object.keys(box)){const sk=a.definition.skills.find(x=>x.id===id),amount=r.mode==='percent'?(sk?.cooldownSeconds||0)*points*r.value/100:points*r.value;box[id]=Math.max(now,box[id]-Math.round(amount*1e6));}},
  // 天賦樹 法力湧動: every remaining cooldown of the hero is cut by a fixed number of seconds.
  reduceCooldownSeconds(h,seconds){if(!engine?.actors.some(a=>a.definition.id===key(h))||!(seconds>0))return false;const a=engine.find(key(h)),now=engine.now;for(const box of [a.ready,a.readyArchive])for(const id of Object.keys(box))box[id]=Math.max(now,box[id]-Math.round(seconds*1e6));return true;},
  cooldownReductionText(source,points){return Schema.cooldownReductionText(source,points,cdr());},
  cooldownReductionSummary(points){const t=Schema.cooldownReductionTotals(points,cdr()),r=n=>Math.round(n*1e6)/1e6,parts=[];if(t.percent>0)parts.push('−'+r(t.percent)+'%');if(t.flat>0)parts.push('−'+r(t.flat)+' 秒');return parts.join(' ')||'−0 秒';},
  bossMultiplier(e){const f=GAMEPLAY_SETTINGS.combat.finalBoss,schedule=config().finalBoss,elapsed=partyClock-encounterStart;if(elapsed>schedule.enrageAfterSeconds)return f.enrageMultiplier;e.secondsSpecialAt??=encounterStart+schedule.specialIntervalSeconds;if(partyClock>=e.secondsSpecialAt){while(e.secondsSpecialAt<=partyClock)e.secondsSpecialAt+=schedule.specialIntervalSeconds;return f.specialMultiplier;}return 1;}
 };
 install(source);
 if(party)migrateLegacy();
})();
