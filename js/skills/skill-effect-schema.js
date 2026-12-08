/* Optional common RPG effects; shared by the game and the balance editor. */
(function(root){
  'use strict';
  const EFFECTS=['damage','drain','heal','shield','revive'];
  const KEYS=['target','hitCount','reviveHpRatio'];
  const TARGETS={damage:['enemy','enemies'],drain:['enemy','enemies'],heal:['self','weakest','allies'],shield:['self','weakest','allies'],revive:['fallen','fallenAllies']};
  const defaults=effect=>({target:effect==='heal'?'weakest':effect==='shield'?'self':effect==='revive'?'fallen':'enemy',hitCount:1,reviveHpRatio:.25});
  function configured(sk){return EFFECTS.includes(sk?.effect)&&(sk.effect==='revive'||KEYS.some(k=>sk[k]!==undefined));}
  function validateSkill(sk){
    const issues=[],has=k=>sk?.[k]!==undefined,range=(k,min,max,int=false)=>{if(has(k)&&(!Number.isFinite(sk[k])||sk[k]<min||sk[k]>max||int&&!Number.isInteger(sk[k])))issues.push(k+' 必須介於 '+min+'～'+max+(int?'（整數）':''));};
    if(!EFFECTS.includes(sk?.effect))return issues;
    if(has('target')&&!TARGETS[sk.effect].includes(sk.target))issues.push('技能目標與主要效果不相容');
    range('hitCount',1,20,true);range('reviveHpRatio',.001,1);
    return issues;
  }
  const api={EFFECTS,KEYS,TARGETS,defaults,configured,validateSkill};
  root.EmberwildSkillEffects=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
