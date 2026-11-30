
/* Update 16: validation hardening for monster/drop editor round-trip. */
const update16NormalizeGameplayBase=normalizeGameplaySettings;
normalizeGameplaySettings=function(input){validateMonsterDropDynamicInput({balanceSettings:input});return update16NormalizeGameplayBase(input);};
const update16ValidateGameplayBase=validateGameplaySettings;
validateGameplaySettings=function(cfg){
  cfg=update16ValidateGameplayBase(cfg);
  const byId=new Map(cfg.monsters.catalog.map(m=>[m.id,m]));
  for(const m of cfg.monsters.catalog){const expected=(cfg.maps?.catalog?.[m.mapIndex]?.mapType==='final'||(!cfg.maps?.catalog&&m.mapIndex===6))?'final':'boss';if(!['normal','elite'].includes(m.kind)&&m.kind!==expected)throw Error('怪物類型與地圖不相容：'+m.id);}
  for(const d of cfg.drops.entries){const kinds=new Set(d.kinds);for(const id of d.sources){const m=byId.get(id),compatible=m.kind==='normal'?['normal','elite']:[m.kind];if(!compatible.some(k=>kinds.has(k)))throw Error('掉落規則來源與遭遇種類不相容：'+d.id+' → '+id);}}
  return cfg;
};
// Rebind the normalizer after wrapping the validator above.
normalizeGameplaySettings=function(input){validateMonsterDropDynamicInput({balanceSettings:input});return validateGameplaySettings(mergeGameplayShape(GAMEPLAY_SETTINGS_DEFAULTS,input||{}));};

// Compatibility fields stay importable, but exported documentation names their effective replacements.
const balanceSourceReferenceBase=balanceReference;
balanceReference=function(){
  const out=balanceSourceReferenceBase(),legacy={};
  const add=(paths,replacement,note='僅保留舊 JSON 相容，不參與最終遊戲計算。')=>{
    for(const path of paths)legacy['balanceSettings.'+path]={status:'deprecated',replacement,note};
  };
  add(['difficulty.modes[].equipmentChance','difficulty.modes[].gemChance','difficulty.modes[].bossGearChance','difficulty.modes[].legendaryGearChance','difficulty.materialChance','rewards.potionDropChance','rewards.radiant.normalElite','rewards.radiant.bossFinal'],'balanceSettings.drops.entries');
  add(['equipment.difficultyAffix.baseAttackPerTier','equipment.difficultyAffix.baseHpPerTier','equipment.difficultyAffix.defenseBasePerTier','equipment.difficultyAffix.defensePerRankPerTier','equipment.difficultyAffix.critBase','equipment.difficultyAffix.critPerRank','equipment.difficultyAffix.skillChance'],'balance.affixes.poolBySlotRank');
  add(['equipment.boss.powerByDifficulty','equipment.boss.skillEffectByDifficulty'],'equipmentPowerSystem.bossAffixes / equipmentPowerSystem.strength');
  add(['monsters.encounter.bossChance','maps.catalog[].bossChance'],'balanceSettings.monsters.bossMeter','一般地圖固定視為 0；BOSS 由進度與手動挑戰生成。終局地圖仍使用固定關卡規則。');
  out.legacySettings=legacy;
  out.balancePaths['balanceSettings.drops.entries']='所有可配置物品掉落的唯一機率來源；各規則依來源怪物、遭遇種類與難度獨立判定，並受 maxDrops 與掉寶率加成影響。';
  out.balancePaths['balanceSettings.equipment.difficultyAffix']='hardChance / hellChance 與各品質累積門檻只決定難度品質處理；最終種類與數值由 balance.affixes.poolBySlotRank 抽取。';
  
  return out;
};
