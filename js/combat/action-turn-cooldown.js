
GAME_BALANCE_DEFAULTS.affixes.extendedValues.allCooldownReduction ??= {normal:0,fine:0,rare:1,legendary:2};
GAME_BALANCE_DEFAULTS.combat.minimumActiveCooldown=1;
function migrateActiveCooldownFloorDocument(input){
  if(!input||typeof input!=='object')return input;
  const out=JSON.parse(JSON.stringify(input));
  out.balanceSettings??={};out.balanceSettings.meta??={};
  if(Number(out.balanceSettings.meta.activeCooldownFloorVersion||0)<1){
    if(Number(out.balance?.combat?.minimumActiveCooldown)===2)out.balance.combat.minimumActiveCooldown=1;
    out.balanceSettings.meta.activeCooldownFloorVersion=1;
  }
  return out;
}
let actionTurnMigratedSaved=null;
try{
  const raw=balanceSourceText();
  if(raw){
    const parsed=JSON.parse(raw),migrated=migrateActiveCooldownFloorDocument(parsed);
    actionTurnMigratedSaved=migrated;
    if(JSON.stringify(parsed)!==JSON.stringify(migrated))localStorage.setItem(BALANCE_KEY,JSON.stringify(migrated));
  }
}catch(e){console.warn('冷卻下限設定 migration 失敗',e);}
GAME_BALANCE=normalizeRuntimeBalance(actionTurnMigratedSaved?.balance||GAME_BALANCE);
const actionTurnApplyBalanceConfigBase=applyBalanceConfig;
applyBalanceConfig=function(input,options){return actionTurnApplyBalanceConfigBase(migrateActiveCooldownFloorDocument(input),options);};
const actionTurnBalanceReferenceBase=balanceReference;
balanceReference=function(){const r=actionTurnBalanceReferenceBase();r.affixTypes['16']='全主動技能冷卻減少（回合）';r.balancePaths['balance.affixes.extendedValues.allCooldownReduction']='新全技能冷卻詞條；只影響有冷卻的主動技能，單位為角色回合';r.units.cooldown='回合；冷卻 N 表示施放後需經過 N 次該角色自身行動，之後才能再次施放';return r;};
EXTRA_AFFIX_NAMES[16]='全技能冷卻';
const actionTurnAffixLabelBase=affixLabel;
affixLabel=function(a,g){
  if(a?.type===16)return `全主動技能冷卻 ${globalThis.EmberwildSecondsCombat?.cooldownReductionText?.('affixAll',a.value)??'−'+a.value+' 回合'}`;
  if(a?.type===5){const sk=CLASSES[g?.job??state.job]?.skills?.[a.skill??0];if(sk?.[1]==='active')return `${sk[0]} 冷卻 −${a.value} 回合`;}
  return actionTurnAffixLabelBase(a,g);
};
/* Keep the unified equipment filter model; affix type 16 needs no separate filter override. */
var supportSkillCooldown;
function cooldownLeft(cds,key){return Math.max(0,Math.floor(cds[key]||0));}
globalThis.performEnemyActionCore ??= (e=>performEnemyBasic(e));
function performEnemyAction(e){return globalThis.performEnemyActionCore(e);}
function actionTurnElementLabel(element){return element==='physical'?'無屬性':`${ELEMENTS[element]}屬性`;}
coreSkillDetail=function(job,i,h=state){const sk=CLASSES[job]?.skills?.[i];if(!sk)return '';const old=state;if(h&&h!==state)state=h;let power=0,cdText='',proc=0;try{power=Math.round(skillPower(i,h)*100);if(sk[1]==='active')cdText=`冷卻 ${skillCooldown(i,h)} 回合`;else{proc=Math.round(procChance(i,h)*100);cdText=`普攻觸發率 ${proc}% · 冷卻 無`;}}finally{state=old;}const effectLabel={damage:'傷害倍率',heal:'治療倍率',shield:'護盾倍率',drain:'傷害／吸血倍率'}[sk[5]]||'效果倍率';return `${actionTurnElementLabel(coreSkillElement(job,i))} · ${effectLabel} ${power}% · 目標 ${coreSkillTargetText(sk)} · ${cdText} · 需求精通 Lv${sk[2]}`;};
const actionTurnApplyGameplaySettingsBase=applyGameplaySettingsSideEffects;
applyGameplaySettingsSideEffects=function(){actionTurnApplyGameplaySettingsBase();};
applyGameplaySettingsSideEffects();
const actionTurnGuideBase=guideView;
guideView=function(){return `<section class="panel"><h2>行動回合冷卻</h2><p>主動技能的冷卻只在該角色自己的行動回合推進；冷卻 N 代表施放後要完整經過 N 次自身行動，之後才能再次施放。其他隊員與敵人行動不會扣除冷卻。</p><p>每個角色自己的行動中，輔助技能不消耗主要行動；輔助處理完後，最多只會施放 1 個可用主動技能，若沒有主動技能可施放才會普通攻擊。主動技能或普通攻擊一旦執行，就結束該角色本回合。</p><p>主動技能最低冷卻為 ${GAME_BALANCE.combat.minimumActiveCooldown} 回合；因此 1 回合冷卻時，至少會隔一個自己的行動回合才再次施放。裝備的全技能冷卻詞條與指定技能冷卻詞條可同時生效。</p></section>`+actionTurnGuideBase();};
try{GAMEPLAY_SETTINGS=normalizeGameplaySettings(GAMEPLAY_SETTINGS);globalThis.__EMBERWILD_GAMEPLAY_SETTINGS=GAMEPLAY_SETTINGS;applyGameplaySettingsSideEffects();}catch(e){console.warn('行動回合設定初始化失敗',e);}
if(state&&party){resetEncounter();save();render();}
