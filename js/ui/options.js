/* Account actions live in Options.
   Options are grouped into 一般, 視覺 (appearance), 存檔 (save, export, import, title) and 其他 (codes, test data). */
(function(){
  /* v0.283: the game menu is a fixed bar along the bottom of the screen; the old left/top/bottom choice is gone.
     A previously saved choice is ignored and removed. */
  try{localStorage.removeItem('emberwild-menu-position');}catch{}
  document.documentElement.dataset.menuPosition='desktop-bottom';
  globalThis.getMenuPosition=()=>'bottom';
  globalThis.setMenuPosition=id=>id==='bottom';

  const tabs=[['general','一般'],['visual','視覺'],['save','存檔'],['other','其他']];
  let current='general';
  globalThis.setOptionsTab=function(id){if(!tabs.some(([key])=>key===id))return false;current=id;render();return true;};
  const row=(title,text,action)=>`<section class="panel option-row"><div><h2>${title}</h2><p class="small">${text}</p></div>${action}</section>`;
  function general(){return `${globalThis.numberReminderOptionsView?.()||''}${globalThis.storyTextOptionsView?.()||''}`;}
  function visual(){return `${globalThis.uiThemeOptionsView?.()||''}${globalThis.itemDisplayOptionsView?.()||''}${globalThis.artStyleOptionsView?.()||''}${globalThis.battleEffectsOptionsView?.()||''}`;}
  function saves(){
    const help=`<section class="panel option-row option-save-help"><div><h2>什麼時候要匯出或匯入？</h2><p class="small">平常進度會自動保存，不需要操作。只有兩種情況要用：<br>・<b>搬移存檔</b>：換電腦、換瀏覽器，或在正式版與測試版之間移動。先在原本的地方「匯出存檔」，再到新的地方「匯入存檔」。<br>・<b>遊戲無法載入</b>：回到標題畫面點該存檔欄位，依提示先匯出備份，再匯入可用的 JSON 備份。</p></div></section>`;
    const copy=IS_PREVIEW?row('從正式版複製存檔',`把正式版欄位 ${ACTIVE_SAVE_SLOT} 的存檔複製到測試版欄位 ${ACTIVE_SAVE_SLOT}，取代目前的測試版進度。正式版存檔不會改變。`,'<button onclick="copyProductionSave()">從正式版複製存檔</button>'):'';
    return help
      +row('匯出存檔','下載目前進度的 JSON 檔，可用來備份或搬到其他地方。','<button onclick="exportSave()">匯出存檔</button>')
      +row('匯入存檔','讀入之前匯出的 JSON 檔，會取代目前欄位的進度；建議先匯出一份備份。','<label class="button">匯入存檔<input id="options-save-import" type="file" accept=".json,application/json" onchange="importSave(event)" hidden></label>')
      +copy
      +row('返回標題','儲存目前進度、暫停探索，返回存檔選擇畫面。','<button onclick="returnToTitle()">返回標題</button>');
  }
  // Preview only: copy the production save of this slot into the preview slot and reload it.
  globalThis.copyProductionSave=function(){
    if(!IS_PREVIEW)return false;
    const suffix=ACTIVE_SAVE_SLOT===1?'':'-slot-'+ACTIVE_SAVE_SLOT,base='emberwild-save-v1'+suffix;
    let raw=null;try{raw=localStorage.getItem(base)||localStorage.getItem(base+'-backup');}catch{}
    if(!raw){toast(`正式版欄位 ${ACTIVE_SAVE_SLOT} 沒有存檔`);return false;}
    try{validateParty(migrateWorldSave(JSON.parse(raw)));}catch(e){toast('正式版存檔無法讀取：'+e.message);return false;}
    if(!askConfirm(`正式版欄位 ${ACTIVE_SAVE_SLOT} 的存檔會取代目前的測試版進度。\n確定複製？`,()=>copyProductionSave(),{title:'複製正式版存檔',ok:'確認複製'}))return false;
    running=false;
    try{localStorage.setItem(KEY,raw);localStorage.setItem(BACKUP_KEY,raw);localStorage.removeItem(VERIFIED_KEY);
      const stats='emberwild-battle-statistics-v1'+suffix,v=localStorage.getItem(stats);if(v!==null)localStorage.setItem(environmentStorageKey(stats),v);}
    catch(e){toast('複製失敗：'+e.message);return false;}
    /* Nothing may save the old preview party over the copy while the page reloads. */
    try{clearInterval(timer);}catch{}party=null;state=null;
    sessionStorage.setItem(SAVE_SLOT_SESSION_KEY,String(ACTIVE_SAVE_SLOT));sessionStorage.setItem(SAVE_SLOT_INTENT_KEY,'open:'+ACTIVE_SAVE_SLOT);
    location.reload();return true;
  };
  function other(){
    // Balance JSON imports belong to the balance designer's developer mode, not to player settings.
    return row('兌換碼','輸入兌換碼並領取獎勵。','<button onclick="showTestCodes()">兌換碼</button>');
  }
  globalThis.optionsView=function(){
    const body={general,visual,save:saves,other}[current]();
    return heading('OPTIONS / 選項','選項')+`<div class="options-tabs" role="tablist" aria-label="設定分類">${tabs.map(([key,label])=>`<button type="button" role="tab" data-options-tab="${key}" aria-selected="${key===current}" class="${key===current?'primary':''}" onclick="setOptionsTab('${key}')">${label}</button>`).join('')}</div><div class="options-list" role="tabpanel" data-options-panel="${current}">${body}</div>`;
  };
})();
