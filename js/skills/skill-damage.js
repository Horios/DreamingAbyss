/* Weapon base 技能傷害 (fixed effect skillDamagePct, percent points) adds damage to spells only; basic attacks and
   their follow-up hits are not spells. Loaded after every resolveHit override, so this wrapper sees all hits. */
(()=>{
  'use strict';
  let basicDepth=0;
  function skillDamageBonus(h){if(!h)return 0;const n=Number(globalThis.equipmentIdentityEffectNumber?.(h,'skillDamagePct'))||0;return n/100;}
  function multiplier(h,element,{basic=false}={}){return basic?1:1+skillDamageBonus(h);}
  const isHero=h=>!!h&&Array.isArray(party?.members)&&party.members.includes(h);
  const baseHit=resolveHit;
  resolveHit=function(e,amount,h,element,crit,options={},...rest){
    if(isHero(h)&&Number.isFinite(amount)){const m=multiplier(h,element,{basic:basicDepth>0||!!options?.tokenExtra});if(m!==1)amount=amount*m;}
    return baseHit.call(this,e,amount,h,element,crit,options,...rest);
  };
  const baseBasic=performHeroBasic;
  performHeroBasic=function(...args){basicDepth++;try{return baseBasic.apply(this,args);}finally{basicDepth--;}};
  globalThis.__EMBERWILD_SKILL_DAMAGE={skillDamageBonus,multiplier};
})();
