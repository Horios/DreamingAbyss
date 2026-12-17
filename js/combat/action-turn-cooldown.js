
GAME_BALANCE_DEFAULTS.affixes.extendedValues.allCooldownReduction ??= {normal:0,fine:0,rare:0,legendary:1};
GAME_BALANCE=normalizeRuntimeBalance(GAME_BALANCE);
const actionTurnBalanceReferenceBase=balanceReference;
balanceReference=function(){const r=actionTurnBalanceReferenceBase();r.affixTypes['16']='全主動技能冷卻縮減';r.balancePaths['balance.affixes.extendedValues.allCooldownReduction']='全技能冷卻縮減詞條；只影響有冷卻的主動技能，數值為冷卻縮減點數（換算見 balanceSettings.combat.seconds.cooldownReduction）';return r;};
EXTRA_AFFIX_NAMES[16]='全技能冷卻';
const actionTurnAffixLabelBase=affixLabel;
affixLabel=function(a,g){
  if(a?.type===16)return `全主動技能冷卻 ${DreamingAbyssSecondsCombat.cooldownReductionText('affixAll',a.value)}`;
  if(a?.type===5){const sk=CLASSES[g?.job??state.job]?.skills?.[a.skill??0];if(sk?.[1]==='active')return `${sk[0]} 冷卻 ${DreamingAbyssSecondsCombat.cooldownReductionText('affixSkill',a.value)}`;}
  return actionTurnAffixLabelBase(a,g);
};
/* Keep the unified equipment filter model; affix type 16 needs no separate filter override. */
var supportSkillCooldown;
function cooldownLeft(cds,key){return Math.max(0,Math.floor(cds[key]||0));}
globalThis.performEnemyActionCore ??= (e=>performEnemyBasic(e));
function performEnemyAction(e){return globalThis.performEnemyActionCore(e);}
function actionTurnElementLabel(element){return element==='physical'?'無屬性':`${ELEMENTS[element]}屬性`;}
coreSkillDetail=function(job,id,h=state){const sk=coreSkillById(job,id);if(!sk)return '';const old=state;if(h&&h!==state)state=h;let power=0,cdText='',proc=0;try{power=Math.round(skillPower(id,h)*100);if(sk[1]==='active')cdText=`冷卻 ${skillCooldown(id,h)} 回合`;else{proc=Math.round(procChance(id,h)*100);cdText=`普攻觸發率 ${proc}% · 冷卻 無`;}}finally{state=old;}const effectLabel={damage:'傷害倍率',heal:'治療倍率',shield:'護盾倍率',drain:'傷害／吸血倍率'}[sk[5]]||'效果倍率';return `${actionTurnElementLabel(coreSkillElement(job,id))} · ${effectLabel} ${power}% · 目標 ${coreSkillTargetText(sk)} · ${cdText} · 需求人物等級 Lv.${Math.max(1,Number(sk[2])||1)}`;};
const actionTurnApplyGameplaySettingsBase=applyGameplaySettingsSideEffects;
applyGameplaySettingsSideEffects=function(){actionTurnApplyGameplaySettingsBase();};
applyGameplaySettingsSideEffects();
const actionTurnGuideBase=guideView;
guideView=function(){return `<section class="panel"><h2>技能冷卻與行動</h2><p>主動技能各有初始冷卻與再使用冷卻：每場戰鬥開始時套用初始冷卻，施放後改以再使用冷卻依戰鬥時間倒數，其他單位的行動不影響冷卻。每場戰鬥開始時行動讀條重新開始、冷卻重新初始化，不繼承上一場的剩餘冷卻。MP 不足時不會施放該技能，普攻與其他可用技能照常進行。</p><p>每個單位有自己的行動間隔讀條，讀條結束時只做一個動作：條件型救援技能（復活、隊友受傷時的治療）優先；其次是冷卻完成的主動技能，冷卻較長者優先；都沒有時普攻。動作後讀條重新開始；有詠唱或動作時間的技能，讀條至少持續該秒數。裝備的全技能冷卻詞條與指定技能冷卻詞條可同時生效。</p></section>`+actionTurnGuideBase();};
try{GAMEPLAY_SETTINGS=normalizeGameplaySettings(GAMEPLAY_SETTINGS);globalThis.__EMBERWILD_GAMEPLAY_SETTINGS=GAMEPLAY_SETTINGS;applyGameplaySettingsSideEffects();}catch(e){console.warn('戰鬥設定初始化失敗',e);}
if(state&&party){resetEncounter();save();render();}
