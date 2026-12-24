/* Progression settings validation and source documentation (character levels removed in v0.161). */
(()=>{
  // v0.161: character levels and XP were removed. Saves drop the old XP-curve snapshot fields.
  EmberwildSteps.wrap('packParty','progression-runtime',packBase=>function(){const out=packBase();if(out){delete out.progressionCurveVersion;delete out.progressionXpRequirements;}return out;});
  const validateBase=validateGameplaySettings;
  validateGameplaySettings=function(cfg){
    const out=validateBase(cfg);
    for(const [k,v] of Object.entries(out.equipment.baseStats||{}))if(!Number.isFinite(v)||v<0)throw Error('裝備基礎白值 '+k+' 必須為非負有限數值');
    return out;
  };
  const referenceBase=balanceReference;
  balanceReference=function(){
    const out=referenceBase();out.balancePaths??={};out.legacySettings??={};
    Object.assign(out.balancePaths,{
      'balanceSettings.equipment.baseStats':'各部位固定基礎白值：武器攻擊、防具生命與防禦、副手攻擊與生命（防禦型副手只有防禦）、飾品攻擊與生命。沒有裝備階級。',
      'balanceSettings.equipment.enhance.levels[].stats':'強化到該等級時的累計固定白值，依裝備類型分欄（weapon、armor、attackHp、defense），只加在裝備原本大於 0 的基礎白值上；null 表示該等級尚未開放。',
      'balanceSettings.equipment.enhance.levels[].tokenBonus':'信物屬性在該強化等級的累計加成比例。',
      'classes[].initialStats':'職業固定基礎能力（v0.161 起沒有角色等級成長）。',
      'balanceSettings.progression.characterLevel':'人物等級的經驗曲線（xpBase + L×xpLinear + L²×xpQuadratic，L 為目前等級減 1）與上限 maxLevel（Lv.1 起算）；達上限後不再累積。',
      'balanceSettings.rewards.gold':'金幣採獨立曲線和各怪物種類倍率，不共用 EXP。',
      'balanceSettings.difficulty.modes[].goldMultiplier':'各難度獨立金幣倍率。'
    });
    for(const path of ['classes[].growthPerLevel','classes[].growthSteps','balanceSettings.progression.statsPerLevel','balanceSettings.progression.xpCurve','balanceSettings.progression.xpLevelGap','balanceSettings.progression.levelCaps','balanceSettings.progression.mapAheadAllowance','balanceSettings.rewards.xp','balanceSettings.difficulty.modes[].xpMultiplier','balanceSettings.drops.levelGap','balanceSettings.equipment.dropLevelGap','balanceSettings.monsters.encounter.levelLeadInterval','balanceSettings.combat.levelGapDamagePerLevel'])out.legacySettings[path]={status:'removed',note:'v0.161 移除角色等級與經驗後不再使用。'};
    return out;
  };
})();
