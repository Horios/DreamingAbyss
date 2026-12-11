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

  function bind(e){
    const T=globalThis.EmberwildSecondsCombat?.timeline;
    try{T.resetBar(e.id);return true;}catch{return false;}
  }
  const castBase=castPartySkill;
  castPartySkill=function(h,i,v){
    const sk=S()?.byPosition?.(h?.job,'core',i);
    if(!sk||!['haste','bind'].includes(sk.systemEffect))return castBase(h,i,v);
    if(!S().validCast(h,i,'core'))return false;
    const alive=foes.filter(e=>e.hp>0);if(!alive.length)return false;
    if(sk.systemEffect==='haste'){
      const key=heroKey(h);effects=effects.filter(e=>!(e.target===key&&e.kind===HASTE&&e.skill===sk.id));
      const pct=EmberwildActionSpeed.checkPct(Math.round(sk.speedPct*(Number(globalThis.__EMBERWILD_TALENT_GEAR_SKILL_SCALE?.(h))||1)*100)/100);
      effects.push({source:memberKey(h),skill:sk.id,target:key,kind:HASTE,value:pct,until:partyClock+sk.duration,name:HASTE_NAME});
      note(characterName(h)+'・'+sk.name+'：獲得「'+HASTE_NAME+'」，速度 +'+pct+'%，持續 '+sk.duration+' 秒');
    }else{
      const e=alive[Math.floor(Math.random()*alive.length)];bind(e);
      note(characterName(h)+'・'+sk.name+' → '+(globalThis.combatEnemyName?.(e)||e.name)+' 被綑綁，普通攻擊重新蓄力');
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
  function migrateOldGear(){let changed=0;for(const g of state?.bag||[])if(g?.skillId==='gel-guard'){g.skillId='gel-recovery';changed++;}return changed;}
  const loadBase=loadParty;loadParty=function(...args){const out=loadBase.apply(this,args);if(party&&migrateOldGear()){globalThis.__EMBERWILD_SKILL_REFRESH?.();save();}return out;};
  if(party&&migrateOldGear()){globalThis.__EMBERWILD_SKILL_REFRESH?.();save();}
  globalThis.__EMBERWILD_GEAR_SKILLS={gearSkillIds,regenPerSecond,bind,revival,checkRevival,resetRevival:h=>revivedAt.delete(h)};
})();
