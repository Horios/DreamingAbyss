/* Account actions live in Options.
   Options are grouped into 一般 (appearance), 教學回顧 (js/story/tutorial-runtime.js), 存檔 (save, export, import, title) and 其他 (codes, test data). */
(function(){
  const menuPositionKey='emberwild-menu-position';
  const menuPositions=[
    {id:'left',name:'左側',description:'功能列垂直固定於畫面左側（預設）。'},
    {id:'top',name:'上方',description:'功能列橫向顯示於遊戲區域上方。'},
    {id:'bottom',name:'下方',description:'功能列橫向顯示於遊戲區域下方。'}
  ];
  const validMenuPosition=id=>menuPositions.some(pos=>pos.id===id);
  let menuPosition='left';
  try{const saved=localStorage.getItem(menuPositionKey);if(validMenuPosition(saved))menuPosition=saved;}catch{}
  document.documentElement.dataset.menuPosition=menuPosition;
  function refreshMenuPositionChoices(){
    document.querySelectorAll('[data-menu-position-choice]').forEach(button=>{
      const active=button.dataset.menuPositionChoice===menuPosition;
      button.setAttribute('aria-pressed',String(active));
      const label=button.querySelector('.menu-position-choice-state');if(label)label.textContent=active?'使用中':'選擇位置';
    });
  }
  globalThis.getMenuPosition=()=>menuPosition;
  globalThis.setMenuPosition=function(id){
    if(!validMenuPosition(id))return false;
    menuPosition=id;
    document.documentElement.dataset.menuPosition=id;
    refreshMenuPositionChoices();
    try{localStorage.setItem(menuPositionKey,id);}catch{globalThis.toast?.('功能列位置已套用，但瀏覽器無法保存，下次開啟需重新選擇。');}
    try{if(typeof Event==='function'&&typeof dispatchEvent==='function')dispatchEvent(new Event('resize'));}catch{}
    return true;
  };
  globalThis.menuPositionOptionsView=function(){
    const preview=id=>id==='bottom'?'<i></i><i class="bar"></i>':'<i class="bar"></i><i></i>';
    return `<section class="panel menu-position-options"><h2>功能列位置</h2><p class="small">切換遊戲選單功能列的擺放位置，並記住此瀏覽器的選擇。</p><div class="menu-position-choices" role="group" aria-label="功能列位置">${menuPositions.map(pos=>`<button type="button" class="menu-position-choice" data-menu-position-choice="${pos.id}" aria-pressed="${menuPosition===pos.id}" onclick="setMenuPosition('${pos.id}')"><span class="menu-position-preview pos-${pos.id}" aria-hidden="true">${preview(pos.id)}</span><strong>${pos.name}</strong><span>${pos.description}</span><span class="menu-position-choice-state">${menuPosition===pos.id?'使用中':'選擇位置'}</span></button>`).join('')}</div></section>`;
  };
  addEventListener('storage',event=>{
    if(event.key!==menuPositionKey&&event.key!==null)return;
    menuPosition=validMenuPosition(event.newValue)?event.newValue:'left';
    document.documentElement.dataset.menuPosition=menuPosition;
    refreshMenuPositionChoices();
  });

  const tabs=[['general','一般'],['tutorials','教學回顧'],['save','存檔'],['other','其他']];
  let current='general';
  globalThis.setOptionsTab=function(id){if(!tabs.some(([key])=>key===id))return false;current=id;render();return true;};
  const row=(title,text,action)=>`<section class="panel option-row"><div><h2>${title}</h2><p class="small">${text}</p></div>${action}</section>`;
  function general(){return `${globalThis.uiThemeOptionsView?.()||''}${globalThis.menuPositionOptionsView?.()||''}${globalThis.itemDisplayOptionsView?.()||''}${globalThis.numberReminderOptionsView?.()||''}${globalThis.battleEffectsOptionsView?.()||''}${globalThis.storyTextOptionsView?.()||''}`;}
  function saves(){
    return row('儲存','立即儲存目前進度到這個存檔欄位。','<button onclick="save(true)">儲存</button>')
      +row('匯出存檔 JSON','下載目前進度的 JSON 備份檔。','<button onclick="exportSave()">匯出存檔 JSON</button>')
      +row('匯入存檔','從 JSON 備份檔讀入進度；目前進度會被取代，建議先匯出備份。','<label class="button">匯入存檔<input id="options-save-import" type="file" accept=".json,application/json" onchange="importSave(event)" hidden></label>')
      +row('返回標題','儲存目前進度、暫停探索，返回存檔選擇畫面。','<button onclick="returnToTitle()">返回標題</button>');
  }
  function other(){
    // Balance JSON imports belong to the balance designer's developer mode, not to player settings.
    return row('兌換碼','輸入兌換碼並領取獎勵。','<button onclick="showTestCodes()">兌換碼</button>');
  }
  globalThis.optionsView=function(){
    const body={general,tutorials:()=>globalThis.tutorialReviewView?.()||'',save:saves,other}[current]();
    return heading('OPTIONS / 選項','選項')+`<div class="options-tabs" role="tablist" aria-label="設定分類">${tabs.map(([key,label])=>`<button type="button" role="tab" data-options-tab="${key}" aria-selected="${key===current}" class="${key===current?'primary':''}" onclick="setOptionsTab('${key}')">${label}</button>`).join('')}</div><div class="options-list" role="tabpanel" data-options-panel="${current}">${body}</div>`;
  };
})();
