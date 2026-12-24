/* 技能效果說明：核心與輔助技能的效果、目標、觸發率與需求等級；時間一律以秒表示。
   冷卻、MP、來源與天賦備註由 js/ui/seconds-battle.js 的 detail() 接在後面。
   bonus 為天賦等加成：[{factor,note}]，依序乘上傷害或治療倍率並標註來源。 */
(()=>{
  'use strict';
  const schema=EmberwildSkillEffects,num=n=>Number(Number(n).toFixed(2)),pct=n=>Math.round((Number(n)||0)*100)+'%';
  const requirement=level=>'需求人物等級 Lv.'+Math.max(1,Number(level)||1);
  const actionSeconds=turns=>num(turns*DreamingAbyssSecondsCombat.config().actionReferenceSeconds)+' 秒';
  const lasts=seconds=>seconds===null?'永久':num(seconds)+' 秒';
  // 倍率先四捨五入到整數，再逐一套用加成並保留一位小數。
  function ratio(percent,bonus=[]){
    let value=percent,notes='';
    for(const b of bonus){value=Math.round(value*b.factor*10)/10;notes='（'+b.note+'）'+notes;}
    return {value,text:value+'%'+notes};
  }
  const EFFECT_LABELS={damage:'傷害倍率',heal:'治療倍率',shield:'護盾倍率',drain:'傷害／吸血倍率'};
  const CONTROL_TEXT={
    polymorph:(m,power)=>['變形護盾＝攻擊×'+num(power),'無法行動 '+m.duration+' 次行動（行動條照常累積）','不會成為單體目標','護盾破裂立即解除','BOSS 無效'],
    freeze:m=>['冰凍：無法行動 '+actionSeconds(m.duration)+'；BOSS '+actionSeconds(m.bossDuration)+'；冰凍期間行動條暫停'],
    frost:m=>['敵方全體結霜：速度 -'+pct(m.slowPct),'持續至遭遇結束或被陷阱轉為冰凍'],
    summonMorphTrap:m=>['召喚生命 1 的變形陷阱','被擊破時使攻擊者變形 '+m.duration+' 次行動','BOSS 無效'],
    summonFreezeTrap:m=>['召喚生命 '+m.trapHp+' 的冰凍陷阱','每次受擊固定 -1','敵方全體結霜；已結霜者轉為冰凍 '+actionSeconds(1)],
    fear:m=>['畏懼 '+actionSeconds(m.duration),'傷害 -'+pct(m.damageReduction),pct(m.skipChance)+' 不行動；BOSS '+pct(m.bossSkipChance)],
    tauntRage:m=>['敵方攻擊最高者狂暴 '+TAUNT_ACTIONS+' 次行動','禁用技能','普攻 +'+pct(m.basicAttackBonus),'優先攻擊戰士']
  };
  const {TAUNT_ACTIONS}=EmberwildSkillSystem;
  const statusTime=def=>lasts(DreamingAbyssSecondsCombat.statusTiming(def).durationSeconds);
  // 設定了共通效果欄位（目標、段數、復活比例）的技能，目標說明放在最後。
  function commonTarget(effect,meta){
    const mode=meta.commonEffectKeys?.includes('target')?meta.target:schema.defaults(effect).target;
    if(mode==='enemy')return meta.maxTargets>=99?'敵方全體':'敵人（最多 '+(meta.maxTargets||1)+' 個）';
    if(mode==='enemies'&&meta.maxTargets>0&&meta.maxTargets<99)return '敵方最多 '+meta.maxTargets+' 名';
    return {self:'自己',weakest:'最低生命隊友',allies:'我方全體',enemies:'敵方全體',fallen:'陣亡隊友',fallenAllies:'全體陣亡隊友'}[mode];
  }
  const STATUS_TARGET_LABELS={enemy:'目前敵人',enemies:'敵方全體',self:'自己',weakest:'生命比例最低隊友',allies:'我方全體',rankedAllies:'依能力排序的我方單位',rankedEnemies:'依能力排序的敵方單位'};
  function statusTarget(meta){
    const cap=Number(meta.statusMaxTargets)||99;
    return meta.statusTarget==='enemies'&&cap<99?'敵方最多 '+cap+' 名':STATUS_TARGET_LABELS[meta.statusTarget]||STATUS_TARGET_LABELS.enemy;
  }
  globalThis.coreSkillEffectText=function(job,id,h,bonus=[]){
    const row=coreSkillById(job,id);if(!row)return '';
    const effect=row[5],meta=row[6]||{},element=actionTurnElementLabel(coreSkillElement(job,id)),level=requirement(row[2]);
    const common=schema.EFFECTS.includes(effect)&&(effect==='revive'||meta.commonEffectKeys?.length>0);
    const chance=row[1]==='active'?[]:['普攻觸發率 '+pct(procChance(id,h)),'冷卻 無'];
    let parts;
    if(effect==='revive')parts=['復活',...chance,level];
    else if(CONTROL_TEXT[effect])parts=[element,level,...CONTROL_TEXT[effect](meta,skillPower(id,h))];
    else if(effect==='applyStatus'){
      const def=EmberwildStatuses.definition(meta.statusId);
      parts=['套用狀態：'+(def?.name||'未指定'),'目標 '+statusTarget(meta),...(def?[statusTime(def),EmberwildStatuses.summary(def)]:['請在平衡設計器指定狀態'])];
    }else{
      const boosted=['damage','drain','heal'].includes(effect)?bonus:[];
      parts=[element,(EFFECT_LABELS[effect]||'效果倍率')+' '+ratio(Math.round(skillPower(id,h)*100),boosted).text,...(common?[]:['目標 '+coreSkillTargetText(row)]),...chance,level];
    }
    if(common){
      parts.push('目標 '+commonTarget(effect,meta));
      if(['damage','drain'].includes(effect)){
        if(meta.maxTargets>1&&Number(meta.secondaryPowerRatio)>0)parts.push('其他目標傷害為主目標的 '+pct(meta.secondaryPowerRatio));
        if((meta.hitCount??1)>1)parts.push('每目標 '+meta.hitCount+' 段（每段完整倍率）');
      }
      if(effect==='revive')parts.push('恢復最大生命 '+pct(meta.reviveHpRatio??.25));
    }
    return parts.join(' · ');
  };
  // 系統效果技能（嘲諷、減傷、中毒等）：說明由 skill-system-model 產生，只有傷害倍率會受加成影響。
  globalThis.systemSkillEffectText=function(sk,h,bonus=[]){
    const scaled=['poison','blind'].includes(sk.systemEffect),power=scaled?ratio(num(skillPower(sk.id,h)*100),sk.effect==='damage'?bonus:[]):null;
    const text=EmberwildSkillSystem.systemEffectText(sk,scaled?power.value/100:sk.power,scaled?power.text:undefined);
    return [actionTurnElementLabel(sk.element||'physical'),text,requirement(sk.requiredLevel)].join(' · ');
  };
  const STAT_LABELS={attack:'攻擊',defense:'防禦',maxHp:'最大生命',currentHp:'目前生命',missingHp:'已損生命',shield:'護盾',level:'等級',crit:'暴擊率'};
  function supportEffect(sk,value){
    if(sk.kind==='followup')return '受擊時追打：施放者攻擊 '+value+'% 的'+ELEMENTS[sk.element]+'屬性傷害（吃防禦、屬性克制與減傷）';
    if(sk.kind==='damageAmp')return '受到攻擊時：該次攻擊傷害增加 '+value+'%';
    return (EFFECT_NAMES[sk.kind]||sk.kind)+' '+value+'%';
  }
  globalThis.supportSkillEffectText=function(job,id,h,durationSeconds){
    const sk=supportSkillById(job,id);if(!sk)return '';
    if(sk.kind==='applyStatus'){
      const def=EmberwildStatuses.definition(sk.statusId);
      return ['套用狀態：'+(def?.name||sk.statusId||'未指定'),'目標 '+(sk.statusTarget==='rankedEnemies'?'敵方':'我方')+(sk.statusTargetOrder==='lowest'?'最低':'最高')+(STAT_LABELS[sk.statusTargetStat]||'攻擊')+(sk.statusTargetIncludeSelf?'（包含自己）':'（不含自己）'),def?EmberwildStatuses.summary(def):'狀態不存在'].join(' · ');
    }
    const level=Math.max(1,skillLevel(h,'support',id)||1),perLevel=Number.isFinite(sk.effectPerLevel)?sk.effectPerLevel:GS('skills.support.effectPerExtraLevel',.2);
    const value=+((sk.value+(level-1)*perLevel)*100).toFixed(1),follow=sk.kind==='followup',tenth=n=>Number((n*100).toFixed(1));
    return [...(follow?[actionTurnElementLabel(sk.element)]:[]),'目標 '+TARGET_NAMES[sk.target],supportEffect(sk,value),
      ...(follow?['基礎暴率 +'+tenth(sk.baseCritRate)+'%','基礎暴傷 '+tenth(sk.baseCritDamage)+'%','防穿 +'+num(sk.defensePenetration),'防無 +'+tenth(sk.defenseIgnore)+'%']:[]),
      '持續 '+lasts(durationSeconds),requirement(sk.level)].join(' · ');
  };
})();
