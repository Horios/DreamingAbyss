
GAME_BALANCE_DEFAULTS.affixes.extendedValues.allCooldownReduction ??= {normal:0,fine:0,rare:0,legendary:1};
GAME_BALANCE=normalizeRuntimeBalance(GAME_BALANCE);
EmberwildSteps.wrap('balanceReference','action-turn-cooldown',actionTurnBalanceReferenceBase=>function(){const r=actionTurnBalanceReferenceBase();r.affixTypes['16']='全主動技能冷卻縮減';r.balancePaths['balance.affixes.extendedValues.allCooldownReduction']='全技能冷卻縮減詞條；只影響有冷卻的主動技能，數值為冷卻縮減點數（換算見 balanceSettings.combat.seconds.cooldownReduction）';return r;});
EXTRA_AFFIX_NAMES[16]='全技能冷卻';
EmberwildSteps.wrap('affixLabel','action-turn-cooldown',actionTurnAffixLabelBase=>function(a,g){
  if(a?.type===16)return `全主動技能冷卻 ${DreamingAbyssSecondsCombat.cooldownReductionText('affixAll',a.value)}`;
  if(a?.type===5){const sk=CLASSES[g?.job??state.job]?.skills?.[a.skill??0];if(sk?.[1]==='active')return `${sk[0]} 冷卻 ${DreamingAbyssSecondsCombat.cooldownReductionText('affixSkill',a.value)}`;}
  return actionTurnAffixLabelBase(a,g);
});
/* Keep the unified equipment filter model; affix type 16 needs no separate filter override. */
function cooldownLeft(cds,key){return Math.max(0,Math.floor(cds[key]||0));}
globalThis.performEnemyActionCore ??= (e=>performEnemyBasic(e));
function performEnemyAction(e){return globalThis.performEnemyActionCore(e);}
function actionTurnElementLabel(element){return element==='physical'?'無屬性':`${ELEMENTS[element]}屬性`;}
