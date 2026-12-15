/* v0.172 gear skills of the forest monsters' exclusive gear.
   - 野狼怒吼 (systemEffect 'haste', v0.196): the caster gains 狼奔, attack speed +`speedPct` percent points (18 = +18%)
     for `duration` seconds. It is an effect of kind 'speedPct'; recasting replaces it, it never stacks with itself.
   - 藤蔓纏繞 (systemEffect 'bind'): a random living enemy has its action bar restarted from a full interval, once.
   - 凝膠復原 (passive effect key 'regenPerSecond'): while worn (or carried by a companion's token) restores a fixed amount of HP
     each second, in and out of battle. The HP changes through EmberwildBattleEffects.quiet, without a healing effect, because
     a pulse every second would flicker.
   - 古木之心 (passive effect key 'lowHpFullHeal', value = HP % threshold): when the wearer's HP falls below the threshold
     (including a hit that would be lethal) it is restored to full at once; the skill then waits timing.cooldownSeconds (60 s).
     Checked after every enemy hit (EmberwildTokenRuntime.afterDamage) and on each tick for other damage sources.
   Who has a gear skill: the wearer of an item whose skillId is that skill, or a companion whose token carries it
   (globalThis.__EMBERWILD_TOKEN_SKILL, installed by skill-extraction.js). */
(()=>{
  'use strict';
  const S=()=>globalThis.__EMBERWILD_SKILLS;
  const HASTE='speedPct',HASTE_NAME='狼奔';
  function gearSkillIds(h){
    const out=new Set();if(!h)return out;
    for(const g of S()?.worn?.(h)||[])if(g?.skillId)out.add(g.skillId);
    const token=globalThis.__EMBERWILD_TOKEN_SKILL?.(h);if(token)out.add(token);
    return out;
  }
  globalThis.__EMBERWILD_GEAR_SKILL_IDS=gearSkillIds;
  function regenPerSecond(h){
    let total=0;
    for(const id of gearSkillIds(h)){
      const sk=S()?.byId(id);if(!sk||sk.disabled||sk.type!=='passive')continue;
      if(S().passiveEnabled?.(h,id)===false)continue;
      for(const e of sk.effects||[])if(e.key==='regenPerSecond')total+=Number(e.value)||0;
    }
    return total*(Number(globalThis.__EMBERWILD_TALENT_GEAR_SKILL_SCALE?.(h))||1);
  }
  // 古木之心: the strongest threshold among worn gear skills, and the cooldown of that skill.
  function revival(h){
    let best=null;
    for(const id of gearSkillIds(h)){
      const sk=S()?.byId(id);if(!sk||sk.disabled||sk.type!=='passive')continue;
      if(S().passiveEnabled?.(h,id)===false)continue;
      for(const e of sk.effects||[])if(e.key==='lowHpFullHeal'&&(!best||e.value>best.threshold))best={id,name:sk.name,threshold:Math.min(100,(Number(e.value)||0)*(Number(globalThis.__EMBERWILD_TALENT_GEAR_SKILL_SCALE?.(h))||1)),cooldown:Math.max(0,Number(sk.timing?.cooldownSeconds)||0)};
    }
    return best;
  }
  const revivedAt=new WeakMap();
  function checkRevival(h){
    if(!party||!h)return false;const r=revival(h);if(!r||!(r.threshold>0))return false;
    const max=stats(h).hp;if(!(max>0)||h.hp>=max*r.threshold/100)return false;
    const now=Date.now(),last=revivedAt.get(h);if(last!==undefined&&now-last<r.cooldown*1000)return false;
    revivedAt.set(h,now);h.hp=max;
    note(characterName(h)+'・'+r.name+'：生命降到 '+r.threshold+'% 以下，立即恢復為滿血（冷卻 '+r.cooldown+' 秒）');
    return true;
  }
  const tokenRuntime=globalThis.EmberwildTokenRuntime;
  if(tokenRuntime?.afterDamage){const after=tokenRuntime.afterDamage;tokenRuntime.afterDamage=function(h,e,before,hp){const out=after.apply(this,arguments);if(before>0)checkRevival(h);return out;};}
  globalThis.__EMBERWILD_GEAR_REGEN=function(delta){
    if(!party||!(delta>0))return;
    const apply=()=>{for(const h of heroes()){if(!(h.hp>0))continue;checkRevival(h);const r=regenPerSecond(h);if(r>0)h.hp=Math.min(stats(h).hp,h.hp+r*delta);}};
    const fx=globalThis.EmberwildBattleEffects;if(fx?.quiet)fx.quiet(apply);else apply();
  };
  globalThis.__EMBERWILD_GEAR_REGEN_RATE=regenPerSecond;
  // 修復凝膠 (passive effect key 'smallPotionHealPct'): the wearer's own 治療藥水(小) heals this many percent more.
  function smallPotionHealPct(h){
    let total=0;
    for(const id of gearSkillIds(h)){
      const sk=S()?.byId(id);if(!sk||sk.disabled||sk.type!=='passive')continue;
      if(S().passiveEnabled?.(h,id)===false)continue;
      for(const e of sk.effects||[])if(e.key==='smallPotionHealPct')total+=Number(e.value)||0;
    }
    return total*(Number(globalThis.__EMBERWILD_TALENT_GEAR_SKILL_SCALE?.(h))||1);
  }
  globalThis.__EMBERWILD_SMALL_POTION_HEAL_PCT=smallPotionHealPct;

  function bind(e){
    const T=globalThis.DreamingAbyssSecondsCombat?.timeline;
    try{T.resetBar(e.id);return true;}catch{return false;}
  }
  const unitIdOf=x=>x&&(Object.hasOwn(x,'job')?heroKey(x):x.id);
  function applyPoison(target,{name='中毒',skill='poison',source=null,sourceKey=null,sourceName='',duration=5,flatDamage=0,maxHpPct=0,maxDamage=Infinity,tickInterval=1}={}){
    const tid=unitIdOf(target);if(!tid||!(target.hp>0))return false;
    const dur=Math.max(1,Number(duration)||5);
    effects=effects.filter(e=>!(e.target===tid&&e.kind==='poison'&&e.skill===skill));
    effects.push({
      source,sourceKey:sourceKey??source,sourceName,skill,target:tid,kind:'poison',name,
      flatDamage:Math.max(0,Number(flatDamage)||0),
      maxHpPct:Math.max(0,Number(maxHpPct)||0),
      maxDamage:Number.isFinite(maxDamage)&&maxDamage>0?Number(maxDamage):Infinity,
      tickInterval:Math.max(0.1,Number(tickInterval)||1),
      value:maxHpPct>0?Number(maxHpPct):Math.max(0,Number(flatDamage)||0),
      until:partyClock+dur
    });
    return true;
  }
  function applyBlind(target,{name='致盲',skill='blind',source=null,sourceKey=null,sourceName='',actionsLeft=1}={}){
    const tid=unitIdOf(target);if(!tid||!(target.hp>0))return false;
    const charges=Math.max(1,Math.floor(Number(actionsLeft)||1));
    effects=effects.filter(e=>!(e.target===tid&&e.kind==='blind'));
    effects.push({
      source,sourceKey:sourceKey??source,sourceName,skill,target:tid,kind:'blind',name,
      actionsLeft:charges,value:1,until:Number.MAX_SAFE_INTEGER
    });
    return true;
  }
  function consumeBlind(targetId){
    if(!targetId)return false;
    const idx=effects.findIndex(e=>e.target===targetId&&e.kind==='blind'&&(e.actionsLeft===undefined||e.actionsLeft>0));
    if(idx<0)return false;
    const fx=effects[idx];
    if(Number.isFinite(fx.actionsLeft)){
      fx.actionsLeft-=1;
      if(fx.actionsLeft<=0)effects.splice(idx,1);
    }else{
      effects.splice(idx,1);
    }
    return true;
  }
  globalThis.__EMBERWILD_CONSUME_BLIND=consumeBlind;
  const MONSTER_TRAITS=Object.freeze({
    map1_mob0:{
      id:'viper-venom',
      title:'毒牙噬咬',
      summary:'普通攻擊有 50% 機率使目標中毒，每秒造成 1 點真實傷害（不受防禦與減免影響），持續 5 秒。'
    },
    map1_mob1:{
      id:'bandit-swift',
      title:'疾速襲擊',
      summary:'沒有特殊異常狀態，但普通攻擊速度較快（基礎間隔 1.6 秒）。'
    },
    map1_mob2:{
      id:'vulture-blind',
      title:'揚沙致盲',
      summary:'普通攻擊有 30% 機率附加 1 次致盲，使目標下次普通攻擊不造成傷害，生效後移除。'
    },
    map1_boss:{
      id:'golem-earth-tremor',
      title:'大地震顫',
      summary:'高血量、低速度、高攻擊。每隔一段時間施放「大地震顫」，對我方全體造成群體物理傷害。'
    }
  });
  globalThis.EmberwildMonsterTraits=MONSTER_TRAITS;
  globalThis.__EMBERWILD_ON_ENEMY_BASIC_HIT=function(e,h){
    if(!e||!h||!(h.hp>0))return;
    if(e.monsterId==='map1_mob0'){
      if(Math.random()<0.5){
        applyPoison(h,{name:'中毒',skill:'enemy-viper-poison',source:e.id,sourceName:globalThis.combatEnemyName?.(e)||e.name,duration:5,flatDamage:1,tickInterval:1});
        note((globalThis.combatEnemyName?.(e)||e.name)+' 的毒液使 '+characterName(h)+' 中毒（每秒 1 點傷害，持續 5 秒）','enemyDamage');
      }
    }else if(e.monsterId==='map1_mob2'){
      if(Math.random()<0.3){
        applyBlind(h,{name:'致盲',skill:'enemy-vulture-blind',source:e.id,sourceName:globalThis.combatEnemyName?.(e)||e.name,actionsLeft:1});
        note((globalThis.combatEnemyName?.(e)||e.name)+' 揚起風沙，使 '+characterName(h)+' 陷入致盲（下次普攻不造成傷害）','enemyDamage');
      }
    }
  };
  globalThis.__EMBERWILD_PICKPOCKET_LOOT=function(e){
    const gained={gold:0,material:0};
    if(!e||e.kind==='boss'||e.kind==='final'||!party)return gained;
    const sk=S()?.byId('pickpocket');
    if(!sk||sk.disabled)return gained;
    for(const h of heroes()){
      if(!gearSkillIds(h).has('pickpocket'))continue;
      if(S().passiveEnabled?.(h,'pickpocket')===false)continue;
      const scale=Number(globalThis.__EMBERWILD_TALENT_GEAR_SKILL_SCALE?.(h))||1;
      const goldEff=(sk.effects||[]).find(x=>x.key==='killBonusGoldChance');
      const matEff=(sk.effects||[]).find(x=>x.key==='killBonusMaterialChance');
      const goldChance=Math.max(0,Math.min(1,((Number(goldEff?.value)||30)*scale)/100));
      const matChance=Math.max(0,Math.min(1,((Number(matEff?.value)||10)*scale)/100));
      if(goldChance>0&&Math.random()<goldChance){
        state.gold=(state.gold||0)+1;gained.gold+=1;
        note(characterName(h)+'・'+sk.name+'：額外獲得 1 金幣','item');
      }
      if(e.mat&&matChance>0&&Math.random()<matChance){
        state.materials[e.mat]=(state.materials[e.mat]||0)+1;gained.material+=1;
        note(characterName(h)+'・'+sk.name+'：額外獲得 '+e.mat+' ×1','item');
      }
    }
    return gained;
  };
  const basicBase=performHeroBasic;
  performHeroBasic=function(h){
    if(h&&h.hp>0&&consumeBlind(heroKey(h))){
      const target=foes.find(enemyAvailableForSingleTarget)||null;
      globalThis.EmberwildBattleEffects?.result('evade',target||h,h,{label:'致盲・未命中'});
      note(characterName(h)+' 因致盲，普通攻擊未造成傷害（致盲解除）','playerDamage');
      return;
    }
    return basicBase(h);
  };
  const castBase=castPartySkill;
  castPartySkill=function(h,i,v){
    const sk=S()?.byPosition?.(h?.job,'core',i);
    if(!sk||!['haste','bind','poison','blind','partyShield'].includes(sk.systemEffect))return castBase(h,i,v);
    if(!S().validCast(h,i,'core'))return false;
    const alive=foes.filter(e=>e.hp>0);if(!alive.length)return false;
    if(sk.systemEffect==='haste'){
      const key=heroKey(h);effects=effects.filter(e=>!(e.target===key&&e.kind===HASTE&&e.skill===sk.id));
      const pct=EmberwildActionSpeed.checkPct(Math.round(sk.speedPct*(Number(globalThis.__EMBERWILD_TALENT_GEAR_SKILL_SCALE?.(h))||1)*100)/100);
      effects.push({source:memberKey(h),skill:sk.id,target:key,kind:HASTE,value:pct,until:partyClock+sk.duration,name:HASTE_NAME});
      note(characterName(h)+'・'+sk.name+'：獲得「'+HASTE_NAME+'」，速度 +'+pct+'%，持續 '+sk.duration+' 秒');
    }else if(sk.systemEffect==='bind'){
      const e=alive[Math.floor(Math.random()*alive.length)];bind(e);
      note(characterName(h)+'・'+sk.name+' → '+(globalThis.combatEnemyName?.(e)||e.name)+' 被綑綁，普通攻擊重新蓄力');
    }else if(sk.systemEffect==='poison'){
      const pool=typeof singleTargetEnemyPool==='function'?singleTargetEnemyPool():alive;
      const target=pool[0];if(!target)return false;
      const profileV=v||battleStats(h);
      const crit=Math.random()<((Number(profileV.crit)||0)+(Number(sk.baseCritRate)||0));
      const dealt=resolveHit(target,profileV.atk*skillPower(i,h),h,sk.element||'physical',crit);
      const dur=Math.max(1,Number(sk.duration)||10);
      if(target.hp>0){
        applyPoison(target,{name:'中毒',skill:sk.id,source:memberKey(h),sourceKey:memberKey(h),sourceName:characterName(h),duration:dur,maxHpPct:0.01,maxDamage:10,tickInterval:1});
      }
      note(characterName(h)+'・'+sk.name+' → '+(globalThis.combatEnemyName?.(target)||target.name)+' '+combatHitText(target,dealt,crit)+(target.hp>0?'（中毒 '+dur+' 秒，每秒 1% 最大生命、上限 10 點）':''),'playerDamage');
    }else if(sk.systemEffect==='blind'){
      const pool=typeof singleTargetEnemyPool==='function'?singleTargetEnemyPool():alive;
      const target=pool[0];if(!target)return false;
      const profileV=v||battleStats(h);
      const crit=Math.random()<((Number(profileV.crit)||0)+(Number(sk.baseCritRate)||0));
      const dealt=resolveHit(target,profileV.atk*skillPower(i,h),h,sk.element||'wind',crit);
      if(target.hp>0){
        applyBlind(target,{name:'致盲',skill:sk.id,source:memberKey(h),sourceKey:memberKey(h),sourceName:characterName(h),actionsLeft:1});
      }
      note(characterName(h)+'・'+sk.name+' → '+(globalThis.combatEnemyName?.(target)||target.name)+' '+combatHitText(target,dealt,crit)+(target.hp>0?'（附加致盲 ×1）':''),'playerDamage');
    }else if(sk.systemEffect==='partyShield'){
      const allies=living();if(!allies.length)return false;
      const profileV=v||battleStats(h);
      const scale=Number(globalThis.__EMBERWILD_TALENT_GEAR_SKILL_SCALE?.(h))||1;
      const amount=Math.max(8,Math.round((profileV.atk*(Number(sk.power)||0.45)+profileV.hp*0.06)*scale));
      for(const ally of allies){
        if(typeof applyPureShield==='function')applyPureShield(ally,amount);
        else ally.shield=Math.max(Number(ally.shield)||0,amount);
        globalThis.EmberwildBattleEffects?.result?.('shield',ally,h,{amount});
      }
      note(characterName(h)+'・'+sk.name+' → 全隊獲得護盾 '+amount);
    }
    return true;
  };
  // Timed attack speed effects (狼奔, 疾行, statuses with an speedPct modifier) add to the permanent total.
  const statsBase=battleStats;
  battleStats=function(h){
    const v=statsBase(h);if(!h||!Object.hasOwn(h,'job'))return v;
    v.speedPct=(Number(v.speedPct)||0)+effectTotal(heroKey(h),HASTE);
    return v;
  };
  // Old saves: 凝膠護甲 dropped in v0.163–v0.169 carries 凝膠緩衝 (gel-guard, now disabled); it now carries 凝膠復原. The item keeps
  // its slot, so team plans that reference it stay valid. (活芯護符 keeps its skill id, which is now 藤蔓纏繞.)
  function migrateOldGear(){let changed=0;for(const g of state?.bag||[]){if(g?.skillId==='gel-guard'){g.skillId='gel-recovery';changed++;}
    // v0.322: 凝膠護符 now carries 修復凝膠 instead of 凝膠復原.
    if(g?.skillId==='gel-recovery'&&globalThis.__EMBERWILD_GEAR_CATALOGUE_KEY?.(g)?.key==='form:4:3:2'){g.skillId='gel-mending';changed++;}}return changed;}
  const loadBase=loadParty;loadParty=function(...args){const out=loadBase.apply(this,args);if(party&&migrateOldGear()){globalThis.__EMBERWILD_SKILL_REFRESH?.();save();}return out;};
  if(party&&migrateOldGear()){globalThis.__EMBERWILD_SKILL_REFRESH?.();save();}
  globalThis.__EMBERWILD_GEAR_SKILLS={gearSkillIds,regenPerSecond,bind,revival,checkRevival,resetRevival:h=>revivedAt.delete(h),applyPoison,applyBlind,consumeBlind,monsterTraits:MONSTER_TRAITS};
})();
