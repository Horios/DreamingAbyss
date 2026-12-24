
/* Editable main-screen/interface copy. */
const UI_TEXT_DEFAULTS={"browserTitle":"夢淵 · Dreaming Abyss","gameTitle":"夢淵","gameSubtitle":"DREAMING ABYSS","chapterTitle":"","chapterSubtitle":"","homeEyebrow":"DREAMING ABYSS · 選擇你的遠征者","homeTitle":"","homeDescription":"一場沒有主線束縛的遠征。探索、收集、雕琢你的技能。\n擊敗各地首領開放新地圖。","homeFooter":"自動存檔 · 無離線戰鬥"};
let UI_TEXT=structuredClone(UI_TEXT_DEFAULTS);
function normalizeUIText(input){
  const src=input&&typeof input==='object'&&!Array.isArray(input)?input:{};
  const out={};
  for(const [key,def] of Object.entries(UI_TEXT_DEFAULTS)){
    const value=src[key]===undefined?def:src[key];
    if(typeof value!=='string')throw Error('介面文字 '+key+' 必須是文字');
    if(value.length>4000)throw Error('介面文字 '+key+' 過長（最多 4000 字元）');
    out[key]=value;
  }
  return out;
}
function resolveUIText(value){
  const g=globalThis.__EMBERWILD_GAMEPLAY_SETTINGS||GAMEPLAY_SETTINGS||{};
  const values={
    afterClearLevel:g.equipment?.maxLevel??60,
  };
  return String(value??'').replace(/\{\{\s*(afterClearLevel)\s*\}\}/g,(_,key)=>String(values[key]));
}
function applyUITextDOM(){
  document.title=resolveUIText(UI_TEXT.browserTitle);
  const brandSpan=document.querySelector('header .brand span');
  if(brandSpan){
    let textNode=[...brandSpan.childNodes].find(n=>n.nodeType===Node.TEXT_NODE);
    if(!textNode){textNode=document.createTextNode('');brandSpan.prepend(textNode);}
    textNode.nodeValue=resolveUIText(UI_TEXT.gameTitle);
    const small=brandSpan.querySelector('small');if(small)small.textContent=resolveUIText(UI_TEXT.gameSubtitle);
  }
  const chapter=document.querySelector('header .chapter');
  if(chapter){
    let textNode=[...chapter.childNodes].find(n=>n.nodeType===Node.TEXT_NODE);
    if(!textNode){textNode=document.createTextNode('');chapter.prepend(textNode);}
    textNode.nodeValue=resolveUIText(UI_TEXT.chapterTitle)+' ';
    const b=chapter.querySelector('b');if(b)b.textContent=resolveUIText(UI_TEXT.chapterSubtitle);
  }
  const start=document.querySelector('#app .start');
  if(start){
    const eyebrow=start.querySelector(':scope > .eyebrow');if(eyebrow)eyebrow.textContent=resolveUIText(UI_TEXT.homeEyebrow);
    const h1=start.querySelector(':scope > h1');if(h1)h1.textContent=resolveUIText(UI_TEXT.homeTitle);
    const desc=start.querySelector(':scope > p:not(.small)');if(desc){desc.textContent=resolveUIText(UI_TEXT.homeDescription);desc.style.whiteSpace='pre-line';}
    const footer=[...start.querySelectorAll(':scope > p.small')].at(-1);if(footer)footer.textContent=resolveUIText(UI_TEXT.homeFooter);
  }
}
EmberwildSteps.wrap('render','ui-text-config',uiTextRenderBase=>function(){const out=uiTextRenderBase();applyUITextDOM();return out;});
EmberwildSteps.wrap('exportableBalance','ui-text-config',uiTextExportBase=>function(){const out=uiTextExportBase();out.uiText=structuredClone(UI_TEXT);return out;});
EmberwildSteps.wrap('validateBalanceConfig','ui-text-config',uiTextValidateBase=>function(input){
  const copy=JSON.parse(JSON.stringify(input));copy.uiText=normalizeUIText(copy.uiText);
  const out=uiTextValidateBase(copy);out.uiText=copy.uiText;return out;
});
EmberwildSteps.wrap('applyBalanceConfig','ui-text-config',uiTextApplyBase=>function(input){
  const copy=JSON.parse(JSON.stringify(input));copy.uiText=normalizeUIText(copy.uiText);
  const nextText=structuredClone(copy.uiText);
  const result=uiTextApplyBase(copy);
  UI_TEXT=nextText;
  render();
  return result;
});

// Compact master-detail equipment inventory. Keep the existing filters and
// equipment actions, but show a dense selectable list at left and one detailed
// equipment pane at right.
let inventorySelectedGearId=null;
function selectInventoryGear(id){inventorySelectedGearId=id;render();}
// The bag never lists worn equipment; worn items are managed on 裝備與信物 and in the forge.

// Later reward/combat wrappers had replaced the pending-loot wrapper and the
// defeat branch stopped exploration. Keep these behaviors attached to the final
// installed functions so future view-only overrides do not bypass them.
(function installFinalGameplayIntegrationFixes(){
  // Update 12 redefined initial() after the party-system wrapper, which left
  // newly recruited heroes without supportLevels/supportSlots. Re-attach the
  // party initializer to the final character factory.
  {
    EmberwildSteps.wrap('initial','ui-text-config',finalInitialBase=>function(job){const h=initHero(finalInitialBase(job));syncHeroSkillArrays(h);return h;});
  }

  // Shared by the legacy round cursor and the seconds timeline: an ordinary
  // (non-quest, non-final) wipe keeps exploring after the existing refill.
  function autoRetryAfterWipe(){
    if(party&&!party.questChallenge&&!running&&!foes.length&&!enemy&&living().length){
      if(party.bossChallenge?.active){
        const action=party.bossDefeatAction==='retry'?'retry':'explore';
        if(action==='retry'){
          party.bossChallenge.stagePaid=false;
          running=true;
          note('BOSS 挑戰戰敗（保留挑戰次數），全隊恢復後自動重試 BOSS 關卡。');
        }else{
          party.bossChallenge=null;
          running=true;
          note('BOSS 挑戰戰敗（保留挑戰次數），全隊恢復後自動退回一般探索。');
        }
      }else{
        running=true;
        note('全隊恢復後，自動重新挑戰目前區域。');
      }
      save();
      if(tab==='battle'||!isEditingControl())render();
      else refreshGlobalJournal();
      return true;
    }
    return false;
  }
  globalThis.EmberwildAutoRetry={afterWipe:autoRetryAfterWipe};

  {
    EmberwildSteps.wrap('resetSession','ui-text-config',finalInventoryResetSessionBase=>function(){
      const result=finalInventoryResetSessionBase();
      inventorySelectedGearId=null;
      return result;
    });
  }
})();

// These steps keep persisted state, configurable rules and player-facing text
// aligned with the final functions installed by all earlier update layers.
(function installFullFunctionalAuditFixes(){
  function clampQualityRank(value){return Math.max(0,Math.min(3,Math.round(Number(value)||0)));}

  // The unified equipment system defines quality by the highest affix rank.
  // Build a single affix at an exact requested rank using the game's own final
  // affix generator, rather than the obsolete g.rar field.
  function guaranteedRankAffix(g,rank){
    rank=clampQualityRank(rank);
    if(rank<=0)return null;
    const q=GAME_BALANCE.affixes.qualityChance,saved={...q};
    try{
      for(const key of balanceQualityKeys())q[key]=0;
      q[balanceQualityKey(rank)]=1;
      return rollAffixes(g)[0]||null;
    }finally{Object.assign(q,saved);}
  }
  globalThis.forceGearQuality=function(g,rank){
    rank=clampQualityRank(rank);g.rar=0;
    if(rank<=0){g.affix=[];return g;}
    const affix=guaranteedRankAffix(g,rank);
    g.affix=affix?[affix]:[];
    return g;
  };

  // Recruiting a hero must not mint account-wide currency/items. The new hero's
  // starter weapon is intentional, while gold/ore/dust/gems/materials/potions
  // and consumables belong to the shared account and are restored after recruit.

  // Tutorial/board rewards expose a quality in the balance JSON and UI. Make
  // that quality exact under the final affix-based equipment quality model.

  // Configured ordinary equipment drops also describe "fine/rare" quality.
  // Preserve all non-equipment reward behavior and only repair this mapping.
  {
    EmberwildSteps.wrap('grantConfiguredDrop','ui-text-config',auditedGrantConfiguredDropBase=>function(rule,e,rng=Math.random){
      if(rule?.type!=='gear')return auditedGrantConfiguredDropBase(rule,e,rng);
      const qty=randomQuantity(rule,rng),mode=e.difficulty||0,r=GAMEPLAY_SETTINGS.rewards;
      for(let q=0;q<qty;q++){
        const first=rng(),quality=first<r.equipmentQuality.rareChance?2:(rng()<r.equipmentQuality.fineConditionalChance?1:0);
        const g=gear(Math.floor(rng()*4),0);
        forceGearQuality(g,quality);modeAffixes(g,mode);addGear(g);
      }
      return {name:rule.name,count:qty};
    });
  }

  // Battle descriptions must report the same configurable group size and pacing
  // that spawnGroup()/tick() actually use.

})();

