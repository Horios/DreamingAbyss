/* Common optional effects. Old skills delegate to their existing implementation. */
(()=>{
  'use strict';
  const schema=EmberwildSkillEffects,copy=x=>JSON.parse(JSON.stringify(x)),status=()=>globalThis.__EMBERWILD_STATUS_TEST_API;
  const configured=def=>schema.EFFECTS.includes(def?.effect)&&(def.effect==='revive'||(def.commonEffectKeys||[]).length>0);
  const options=meta=>({...meta,target:meta.commonEffectKeys?.includes('target')?meta.target:undefined});
  const isHero=t=>t&&Object.prototype.hasOwnProperty.call(t,'job');
  const name=t=>isHero(t)?characterName(t):combatEnemyName(t);
  const maxHp=t=>status().maxHp(t);
  function members(caster,fallen=false){
    const list=isHero(caster)?heroes():foes;
    return list.filter(t=>fallen?t.hp<=0:t.hp>0);
  }
  function targets(caster,sk,meta){
    const mode=meta.target||schema.defaults(sk.effect).target;
    if(mode==='self')return [caster];
    if(mode==='fallen'||mode==='fallenAllies'){const dead=members(caster,true);return mode==='fallenAllies'?dead:dead.slice(0,Math.max(1,sk.maxTargets||1));}
    if(mode==='allies')return members(caster);
    if(mode==='weakest')return members(caster).sort((a,b)=>a.hp/maxHp(a)-b.hp/maxHp(b)).slice(0,1);
    const opponents=isHero(caster)?foes.filter(e=>e.hp>0):living();
    if(mode==='enemies'||sk.maxTargets>=99)return preferCursed(meta.targetLimit?opponents.slice(0,sk.maxTargets||1):opponents,caster);
    const n=Math.max(1,Math.floor(sk.maxTargets||1)),pool=isHero(caster)&&n===1?opponents.filter(enemyAvailableForSingleTarget):opponents;
    // 第一個目標為主目標（法師優先選受詛咒的敵人）。
    return preferCursed(shuffleCopy(pool),isHero(caster)?caster:null).slice(0,n);
  }
  function healing(caster,target,amount){
    const before=target.hp,value=Math.max(0,Math.round(isHero(caster)?healingAmount(caster,amount):amount));
    target.hp=Math.min(maxHp(target),target.hp+value);const healed=Math.max(0,target.hp-before);
    if(isHero(caster)&&healed>0)recordCombatContribution(caster,'healing',healed);
    return healed;
  }
  function cast(caster,sk,meta,v,power,profile){
    const xs=targets(caster,sk,meta);if(!xs.length)return false;
    const effect=sk.effect;
    let total=0;
    for(const target of xs){
      if(effect==='revive'){
        target.hp=Math.max(1,Math.min(maxHp(target),Math.round(maxHp(target)*(meta.reviveHpRatio??.25))));target.shield=0;
        if(isHero(caster))recordCombatContribution(caster,'healing',target.hp);
        note(name(caster)+'・'+sk.name+' → '+name(target)+' 復活，生命 '+target.hp);continue;
      }
      const raw=v.atk*power*(target!==xs[0]&&Number(meta.secondaryPowerRatio)>0?Number(meta.secondaryPowerRatio):1);
      if(effect==='heal'){
        const amount=healing(caster,target,raw);
        note(name(caster)+'・'+sk.name+' → '+name(target)+' 恢復 '+amount+' 生命');continue;
      }
      if(effect==='shield'){
        if(isHero(target))applyPureShield(target,raw);else target.shield=Math.max(Number(target.shield)||0,Math.max(0,Math.round(raw)));
        note(name(caster)+'・'+sk.name+' → '+name(target)+' 護盾 '+Math.round(target.shield));continue;
      }
      let dealt=0,crits=0,evades=0;
      for(let n=0;n<(meta.hitCount??1)&&target.hp>0;n++){
        const crit=isHero(caster)&&Math.random()<profile.critChance;if(crit)crits++;
        const part=isHero(caster)?resolveHit(target,raw,caster,sk.element,crit,{critDamage:profile.critDamage,defensePenetration:profile.defensePenetration,defenseIgnore:profile.defenseIgnore}):sharedEnemySkillDamage(caster,target,raw,sk.element,sk);
        if(isHero(caster)&&!part&&globalThis.__EMBERWILD_LAST_EVADED===target)evades++;dealt+=part;
      }
      const hits=meta.hitCount??1,tags=[];if(crits)tags.push(hits>1?'暴擊 '+crits+' 次':'暴擊');if(evades&&dealt>0)tags.push('閃避 '+evades+' 次');
      total+=dealt;
      note(name(caster)+'・'+sk.name+' → '+name(target)+' '+(evades&&!dealt?'閃避':dealt+' 傷害')+(hits>1?'（'+hits+' 段）':'')+(tags.length?'（'+tags.join('，')+'）':''),isHero(caster)?'playerDamage':'enemyDamage');
    }
    if(effect==='drain')healing(caster,caster,total);
    return true;
  }
  const baseCast=castPartySkill;
  castPartySkill=function(h,id,v){
    const runtime=coreSkillById(h?.job,id),meta=runtime?.[6]||{},sk=runtime?{name:runtime[0],activation:runtime[1],effect:runtime[5],element:coreSkillElement(h.job,id),maxTargets:meta.maxTargets}:null;
    if(!configured({...meta,effect:sk?.effect}))return baseCast(h,id,v);
    if(!h||h.hp<=0||!skillLevel(h,'core',id)||!coreSkillAvailableToHero(h.job,id,h)||globalThis.__EMBERWILD_CHARACTER_LEVEL?.coreMissingRequirements(h,id,true).length)return false;
    v=v||battleStats(h);
    const tracker=status();tracker?.beginSkillCast?.(h,id);let ok=false;
    try{
      const power=skillPower(id,h)*(1+effectTotal(heroKey(h),'power'));ok=cast(h,sk,options(meta),v,power,skillCombatProfile(h,id,v));
      
      return ok;
    }finally{tracker?.endSkillCast?.(h,id,ok);}
  };
  globalThis.EmberwildSkillEffectRuntime={configured,castEnemy(e,sk){const v=enemyBattleStats(e),power=sk.power*(1+effectTotal(e.id,'power'))*(1-Math.min(GAMEPLAY_SETTINGS.combat.caps.weaken,effectTotal(e.id,'weaken')));return cast(e,sk,options(sk.meta||{}),v,power,null);}};
  EmberwildSteps.wrap('validateBalanceConfig','skill-effect-runtime',validateBase=>function(input){
    for(const [job,c] of (input?.classes||[]).entries())for(const [i,sk] of (c.skills||[]).entries()){
      const issues=schema.validateSkill(sk);if(issues.length)throw Error('技能 '+job+'-'+i+'：'+issues.join('；'));
    }
    return validateBase(input);
  });
  EmberwildSteps.wrap('exportableBalance','skill-effect-runtime',exportBase=>function(){
    const doc=exportBase();for(const [job,c] of doc.classes.entries())for(const [i,sk] of c.skills.entries()){
      const meta=CLASSES[job]?.skills?.[i]?.[6]||{};for(const k of schema.KEYS)if(meta.commonEffectKeys?.includes(k))sk[k]=copy(meta[k]);
    }
    return doc;
  });
  EmberwildSteps.wrap('applyBalanceConfig','skill-effect-runtime',applyBase=>function(input,{persist=true}={}){
    validateBalanceConfig(input);const out=applyBase(input,{persist:false});
    for(const [job,c] of (input.classes||[]).entries())for(const [i,sk] of c.skills.entries()){
      const meta=CLASSES[job]?.skills?.[i]?.[6];if(!meta)continue;meta.commonEffectKeys=[];
      for(const k of schema.KEYS)if(sk[k]!==undefined){meta[k]=copy(sk[k]);meta.commonEffectKeys.push(k);}
    }
    if(persist)localStorage.setItem(BALANCE_KEY,JSON.stringify(exportableBalance()));if(state)render();return out;
  });
  const detailBase=coreSkillDetail;
  coreSkillDetail=function(job,id,h=state){
    const sk=coreSkillById(job,id),m=sk?.[6]||{};let text=detailBase(job,id,h);
    if(!configured({...m,effect:sk?.[5]}))return text;
    const targets={self:'自己',weakest:'最低生命隊友',allies:'我方全體',enemy:'敵人',enemies:'敵方全體',fallen:'陣亡隊友',fallenAllies:'全體陣亡隊友'};
    const damage=['damage','drain'].includes(sk[5]),mode=m.commonEffectKeys?.includes('target')?m.target:schema.defaults(sk[5]).target;
    text=text.replace(/ · 目標 [^·]*/g,'');
    if(sk[5]==='revive')text='復活 · '+(sk[1]==='active'?'冷卻 '+skillCooldown(id,h)+' 回合':'普攻觸發率 '+Math.round(procChance(id,h)*100)+'% · 冷卻 無')+' · 需求人物等級 Lv.'+Math.max(1,Number(sk[2])||1);
    text+=' · 目標 '+(mode==='enemy'?(m.maxTargets>=99?'敵方全體':'敵人（最多 '+(m.maxTargets||1)+' 個）'):mode==='enemies'&&m.maxTargets>0&&m.maxTargets<99?'敵方最多 '+m.maxTargets+' 名':targets[mode]);
    if(damage&&m.maxTargets>1&&Number(m.secondaryPowerRatio)>0)text+=' · 其他目標傷害為主目標的 '+Math.round(m.secondaryPowerRatio*100)+'%';
    if(damage&&(m.hitCount??1)>1)text+=' · 每目標 '+m.hitCount+' 段（每段完整倍率）';
    if(sk[5]==='revive')text+=' · 恢復最大生命 '+Math.round((m.reviveHpRatio??.25)*100)+'%';
    return text;
  };
  // Earlier import layers run before this optional module is installed.
  try{const saved=JSON.parse(balanceTextToReapply()||'null');if(saved)applyBalanceConfig(saved,{persist:false});}catch(e){console.warn('共用技能效果還原失敗',e);}
})();
