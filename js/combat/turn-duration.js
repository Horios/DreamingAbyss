
/* Supply items and support data normalization. Combat runs on battle seconds (seconds-runtime.js); the duration fields
   kept here are the legacy units that seconds-schema.js converts into timing.durationSeconds. */
(function installTurnDurationSystem(){
  const TIME_UNITS={supportDuration:'battleRounds',itemDuration:'battleRounds'};
  const SUPPLY_KEYS=['imbue','ward','elementTonic'];
  const api=EmberwildTimedBoosts;
  const roundReferenceMs=cfg=>Math.max(1,Number(cfg?.balanceSettings?.combat?.pacing?.roundMinimumMs ?? (typeof GS==='function'?GS('combat.pacing.roundMinimumMs',6000):6000))||6000);
  const clone=v=>(globalThis.__EMBERWILD_OWNED_DOC===v?v:JSON.parse(JSON.stringify(v)));
  function turnsFromLegacySeconds(seconds,cfg){return Math.max(1,Math.ceil(Math.max(0,Number(seconds)||0)/(roundReferenceMs(cfg)/1000)));}
  function normalizeTurnConfig(input){
    const out=clone(input||{}),legacyItems=out?.timeUnits?.itemDuration!=='battleRounds';
    api.migrateElementalConfig(out);
    if(Array.isArray(out.supportSkills))for(const list of out.supportSkills||[])for(const sk of list||[]){
      if(Number.isFinite(sk.duration))sk.duration=Math.max(0,Math.round(sk.duration));
      if(Number.isFinite(sk.cooldown))sk.cooldown=Math.max(0,Math.round(sk.cooldown));
    }
    if(Array.isArray(out.items))for(const item of out.items){
      if(api.isItem(item)||api.isElementalItem(item))continue;
      if(Number.isFinite(item.duration))item.duration=legacyItems&&item.duration>0?turnsFromLegacySeconds(item.duration,out):Math.max(0,Math.round(item.duration));
    }
    out.timeUnits={...(out.timeUnits||{}),...TIME_UNITS};
    return out;
  }
  function migrateSupplyBuff(buff){
    if(!buff||typeof buff!=='object')return null;
    if(Number.isFinite(buff.remainingTurns)){
      const left=Math.max(0,(buff.clock==='battleSeconds'?buff.remainingTurns:Math.ceil(buff.remainingTurns)));if(left<=0)return null;
      return {...buff,remainingTurns:left,totalTurns:Math.max(left,(buff.clock==='battleSeconds'?Number(buff.totalTurns)||left:Math.ceil(Number(buff.totalTurns)||left))),until:0};
    }
    if(Number.isFinite(buff.until)&&buff.until>Date.now()){
      const left=Math.max(1,Math.ceil((buff.until-Date.now())/roundReferenceMs()));
      return {element:buff.element,remainingTurns:left,totalTurns:left,until:0};
    }
    return null;
  }
  function migrateHeroSupplyTurns(h){if(!h)return;for(const key of SUPPLY_KEYS)h[key]=key==='imbue'?migrateSupplyBuff(h[key]):api.compactBuffs(api.buffRows(h[key]).map(b=>api.migrateElementalBuff(b,key,{item:SHOP.find(x=>x.id===b.itemId)||SHOP.find(x=>x.type===key&&x.element===b.element),settings:GAMEPLAY_SETTINGS})).filter(Boolean));}
  function migratePartySupplyTurns(){if(party?.members)for(const h of party.members)migrateHeroSupplyTurns(h);else if(state)migrateHeroSupplyTurns(state);}

  EFFECT_NAMES.regen='持續回復生命';
  globalThis.activeSupplies=function(h,key){const b=h?.[key];return api.ELEMENTAL_TYPES.includes(key)?api.elementalActive(b):b&&Number.isFinite(b.remainingTurns)&&b.remainingTurns>0?[b]:[];};
  activeSupply=function(h,key){return activeSupplies(h,key)[0]||null;};
  supplyStatus=function(h){return SUPPLY_KEYS.flatMap(key=>activeSupplies(h,key).map(b=>ELEMENTS[b.element]+{imbue:'附魔',ward:'抗性',elementTonic:'增幅'}[key]+' '+(key==='imbue'?Number(b.remainingTurns.toFixed(1))+' 秒':api.timeText(api.remainingMs(b))+'（現實時間）'))).join(' ／ ');};
  supplyDetail=function(item){const effect=item.type==='imbue'?`普通攻擊轉為${ELEMENTS[item.element]}屬性`:item.type==='ward'?`${ELEMENTS[item.element]}屬性傷害減少 ${item.effectPercent}%`:item.type==='elementTonic'?`${ELEMENTS[item.element]}屬性傷害增加 ${item.effectPercent}%`:'依道具效果生效',duration=api.isElementalItem(item)?`持續 ${item.durationMinutes} 分鐘（現實時間） · 同名同效果累加時間；不同倍率獨立計時；單一狀態上限 24 小時`:item.type==='imbue'&&item.timing?.durationSeconds?`持續 ${item.timing.durationSeconds} 秒（參戰時間）`:'立即生效';return `${effect} · ${duration} · 單價 ${item.cost} 金幣`;};
  globalThis.supplyBuffDetails=function(b,key){const real=api.ELEMENTAL_TYPES.includes(key),labels={imbue:['附魔藥水','普攻改為'+ELEMENTS[b.element]+'屬性'],ward:['抗性藥水',ELEMENTS[b.element]+'傷害減免 '+b.effectPercent+'%'],elementTonic:['增幅藥水',ELEMENTS[b.element]+'傷害增加 '+b.effectPercent+'%']};return {name:b.name||ELEMENTS[b.element]+labels[key][0],detail:labels[key][1],time:real?api.timeText(api.remainingMs(b))+'（剩餘）':Number(b.remainingTurns.toFixed(1))+' / '+Number((b.totalTurns||b.remainingTurns).toFixed(1))+' 秒',clock:real?'現實時間':'戰鬥秒數'};};


  showBattleEffects=function(){if(!party)return;const modal=$('modal');modal.innerHTML=`<h2>生效效果與持續時間</h2><p class="small">增益、減益與附魔依戰鬥秒數計時；抗性、屬性增幅依現實時間計時，可在探索控制區獨立停用；暫停、停止與關閉頁面仍會扣時。</p><div class="effects-modal-scroll"><table class="effects-modal-table"><thead><tr><th>對象</th><th>效果</th><th>能力變化</th><th>剩餘／總時間</th><th>計時方式</th></tr></thead><tbody id="battle-effect-modal-rows">${battleBuffRows()}</tbody></table></div><button onclick="closeModal()">關閉</button>`;modal.showModal();};


  if(typeof guideView==='function'){
    const turnDurationGuideBase=guideView;
    guideView=function(){return `<section class="panel"><h2>BUFF／DEBUFF 與消耗品計時</h2><p>增益、減益與控制依戰鬥秒數倒數。持續回復與持續傷害依各自的觸發間隔結算。附魔藥水依該角色參戰的戰鬥秒數扣時；抗性與屬性增幅藥水使用現實分鐘，暫停、停止或關閉頁面仍會扣時。同名且同效果的藥水累加剩餘時間；不同倍率、屬性或能力加成各自保留狀態並獨立計時。每個狀態最多累積 24 小時，超過時提醒且不消耗道具。</p><p>一般探索勝利後保留護盾與技能冷卻。護盾在耗盡、全隊戰敗或特殊關卡結束時消失。</p></section>`+turnDurationGuideBase();};
  }

  if(typeof exportableBalance==='function'){
    const turnDurationExportBase=exportableBalance;
    exportableBalance=function(){const out=turnDurationExportBase();out.timeUnits={...(out.timeUnits||{}),...TIME_UNITS,elementPotionDuration:'realMinutes'};out.notes=[...(out.notes||[]),'supportSkills[].duration 與附魔 items[].duration 為舊格式時間（戰鬥回合）；遊戲依 combat.seconds.durationReferenceSeconds 換算成 timing.durationSeconds，實際以秒數計時。','ward / elementTonic 使用 items[].durationMinutes（現實分鐘）與 effectPercent（百分比）；duration=0。同名同效果累加時間，不同倍率狀態各自計時；單一狀態上限 24 小時，超過時不消耗道具；暫停、停止與離線仍會扣時。'];return out;};
  }
  if(typeof validateBalanceConfig==='function'){
    const turnDurationValidateBase=validateBalanceConfig;
    validateBalanceConfig=function(input){const copy=normalizeTurnConfig(input),out=turnDurationValidateBase(copy);for(const [job,list] of (out.supportSkills||[]).entries())for(const [i,sk] of (list||[]).entries()){if(!Number.isInteger(sk.duration)||sk.duration<0)throw Error(`輔助技能持續時間（舊格式）無效：${job}-${i}`);if(!Number.isInteger(sk.cooldown)||sk.cooldown<0)throw Error(`輔助技能冷卻（舊格式）無效：${job}-${i}`);}for(const item of out.items||[])if(!Number.isInteger(item.duration)||item.duration<0)throw Error('道具持續時間（舊格式）無效：'+(item.id||'未知'));out.timeUnits={...(out.timeUnits||{}),...TIME_UNITS};return out;};
  }
  if(typeof balanceReference==='function'){
    const turnDurationReferenceBase=balanceReference;
    balanceReference=function(){const r=turnDurationReferenceBase();r.units??={};r.units.duration='增益、減益與附魔為戰鬥秒數（timing.durationSeconds）；抗性／屬性增幅為現實分鐘';r.units.cooldown='技能冷卻為戰鬥秒數（timing.cooldownSeconds）';r.balancePaths={...(r.balancePaths||{}),'items[].effectPercent':'抗性或屬性增幅百分比，各道具獨立設定。'};return r;};
  }
  if(typeof applyBalanceConfig==='function'){
    const turnDurationApplyBase=applyBalanceConfig;
    applyBalanceConfig=function(input,{persist=true}={}){const copy=normalizeTurnConfig(input),result=turnDurationApplyBase(copy,{persist:false});if(persist)localStorage.setItem(BALANCE_KEY,JSON.stringify(exportableBalance()));if(state)render();return result;};
  }

  /* Migrate an already loaded old balance/save once. Support duration numbers are
     preserved because the old runtime already advanced them by partyClock rounds. */
  try{
    const raw=balanceSourceText();let legacyBalance=null;
    if(raw){try{legacyBalance=JSON.parse(raw);}catch{}}
    if(!raw || legacyBalance?.timeUnits?.itemDuration!=='battleRounds'){
      const ref=legacyBalance||{balanceSettings:GAMEPLAY_SETTINGS};
      for(const item of SHOP)if(item.type!=='healPotion'&&!api.isItem(item)&&!api.isElementalItem(item))item.duration=turnsFromLegacySeconds(item.duration,ref);
      // Migrate the complete input; later module fields are not exportable yet.
      if(raw)localStorage.setItem(BALANCE_KEY,JSON.stringify(normalizeTurnConfig(legacyBalance)));
    }
    migratePartySupplyTurns();
    if(party)save();
  }catch(e){console.warn('BUFF／消耗品舊資料遷移失敗',e);}
  if(state)render();
})();
