/* Compact utility dialogs and account-owned number reminders. */
(()=>{
  const A=EmberwildAchievements,labels={mailbox:'信箱',achievements:'成就',equipment:'背包',quests:'委託'},utilityIds=['mailbox','achievements','options','guide'],names={mailbox:'信箱',achievements:'成就',options:'設定',guide:'冒險指南'};
  const settings=()=>party?(party.numberReminders??=A.numberReminderDefaults()):A.numberReminderDefaults();
  function counts(){
    if(!party||!state)return {mailbox:0,achievements:0,equipment:0,quests:0};
    EmberwildCompanionUnlocks.sync();
    const a=party.achievements,read=new Set(a.readCompleted),gearIds=new Set();
    for(const g of party.sharedGear?.items||state.bag||[])if(inlineAffixDrafts.has(affixDraftKey(g))||pendingAffix?.id===g.id)gearIds.add(g.id);
    const quests=questReadyCount();
    return {mailbox:party.mailbox.messages.filter(m=>!m.read||!m.claimed).length,achievements:a.completed.filter(id=>!read.has(id)).length,equipment:gearIds.size,quests};
  }
  // Share a snapshot only while the synchronous page HTML is being built.
  // Direct calls and post-render updates always read the current account state.
  let buildingPage=false,pageCounts=null,pageRefreshed=false;
  const pageBadgeCounts=()=>buildingPage?(pageCounts??=counts()):counts();
  globalThis.numberReminderCount=id=>Object.hasOwn(labels,id)&&settings()[id]?(pageBadgeCounts()[id]||0):0;
  globalThis.numberBadgeHTML=function(id){if(!Object.hasOwn(labels,id))return '';const n=numberReminderCount(id);return `<span id="navReminder-${id}" class="number-badge" ${n?'':'hidden'} aria-label="${labels[id]}提醒 ${n}" title="${id==='equipment'?'有 '+n+' 件裝備的洗鍊結果尚未確認':labels[id]+'提醒 '+n}">${n||''}</span>`;};
  globalThis.numberReminderOptionsView=function(){return `<section class="panel number-reminder-options"><h2>數字提醒開關</h2><p class="small">各入口的紅色數字可分別開關；關閉不影響信件、成就、裝備或任務功能。</p><div class="number-reminder-settings">${Object.entries(labels).map(([id,label])=>`<label><input type="checkbox" data-number-reminder="${id}" onchange="setNumberReminder('${id}',this.checked)" ${settings()[id]?'checked':''}> ${label}</label>`).join('')}</div></section>`;};
  globalThis.setNumberReminder=function(id,enabled){if(!party||!Object.hasOwn(labels,id)||typeof enabled!=='boolean')return false;const old={...settings()};party.numberReminders[id]=enabled;if(!save()){party.numberReminders=old;lastDialogHTML='';render();return false;}render();return true;};
  const svg=name=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${(__EMBERWILD_LUCIDE.nodes[name]||[]).map(([tag,attrs])=>`<${tag} ${Object.entries(attrs).map(([key,value])=>`${key}="${esc(value)}"`).join(' ')}></${tag}>`).join('')}</svg>`;
  for(const [selector,name] of [['header>label.button','upload']])document.querySelector(selector)?.insertAdjacentHTML('afterbegin',svg(name));
  const container=$('utilityNavigation');
  const headerUtilityIds=['mailbox','achievements','options'];
  // Header tools: 信箱／成就／設定／儲存／冒險指南.
  container.innerHTML=headerUtilityIds.map(id=>`<button id="utilityButton-${id}" type="button" class="utility-icon-button" data-utility="${id}" title="${labels[id]||'設定'}" aria-label="${labels[id]||'設定'}" onclick="openUtilityPanel('${id}')">${svg({mailbox:'mail',achievements:'medal',options:'settings'}[id])}<span class="utility-label">${labels[id]||'設定'}</span><span id="utilityReminder-${id}" class="number-badge" hidden></span></button>`).join('')
    +`<button id="utilityButton-save" type="button" class="utility-icon-button" title="儲存" aria-label="儲存" onclick="save(true)">${svg('save')}<span class="utility-label">儲存</span></button>`
    +`<button id="utilityButton-guide" type="button" class="utility-icon-button" data-utility="guide" title="冒險指南" aria-label="冒險指南" onclick="openUtilityPanel('guide')">${svg('book-open')}<span class="utility-label">冒險指南</span></button>`;
  globalThis.isUtilityDialogOpen=id=>$('modal').open&&$('modal').dataset.view==='utility-'+id;
  let lastDialogHTML='';
  function clearUtilityMarker(){const modal=$('modal');if(String(modal.dataset.view||'').startsWith('utility-'))delete modal.dataset.view;modal.classList.remove('utility-dialog');lastDialogHTML='';}
  function refreshDialog(){const modal=$('modal');if(!modal.open||!String(modal.dataset.view||'').startsWith('utility-'))return;const id=modal.dataset.view.slice(8),view={mailbox:mailboxView,achievements:achievementsView,options:optionsView,guide:guideView}[id];if(!view)return;const html=`<div class="utility-dialog-controls"><button onclick="closeModal()" aria-label="關閉彈窗">關閉</button></div>`+view();if(html!==lastDialogHTML){modal.innerHTML=html;lastDialogHTML=html;}}
  globalThis.openUtilityPanel=function(id){
    if(!party||!state||!utilityIds.includes(id)||isEmberwildTitleOpen())return false;
    EmberwildCompanionUnlocks.sync();
    if(id==='achievements'){const old=[...party.achievements.readCompleted];party.achievements.readCompleted=[...party.achievements.completed];if(!save())party.achievements.readCompleted=old;}
    const modal=$('modal');modal.dataset.view='utility-'+id;modal.classList.add('utility-dialog');modal.setAttribute('aria-label',names[id]);lastDialogHTML='';if(!modal.open)modal.showModal();refreshDialog();refreshBadges();return true;
  };
  function setAttributeIfChanged(node,key,value){
    if(node.getAttribute(key)!==value)node.setAttribute(key,value);
  }
  function refreshBadges(){
    const active=!!party&&!!state&&!isEmberwildTitleOpen();
    if(container.hidden!==!active)container.hidden=!active;
    document.body.classList.toggle('in-game',active);
    if(!active)return;
    const current=counts(),preferences=settings();
    for(const id of Object.keys(labels)){
      const n=preferences[id]?current[id]:0;
      for(const prefix of ['navReminder-','utilityReminder-']){
        const badge=document.getElementById(prefix+id);
        if(!badge)continue;
        const hidden=n===0,text=n?String(n):'';
        if(badge.hidden!==hidden)badge.hidden=hidden;
        if(badge.textContent!==text)badge.textContent=text;
        setAttributeIfChanged(badge,'aria-label',labels[id]+'提醒 '+n);
      }
    }
    for(const id of utilityIds){
      const button=$('utilityButton-'+id);
      if(!button)continue;
      const n=preferences[id]?current[id]||0:0;
      setAttributeIfChanged(button,'aria-pressed',String(isUtilityDialogOpen(id)));
      setAttributeIfChanged(button,'aria-label',names[id]+(n?'，'+n+' 項提醒':''));
    }
  }
  EmberwildSteps.wrap('setTab','utility-navigation',baseSetTab=>function(id){if(utilityIds.includes(id))return openUtilityPanel(id);return baseSetTab(id);});
  EmberwildSteps.wrap('render','utility-navigation',baseRender=>function(...args){
    const previousBuilding=buildingPage,previousCounts=pageCounts,previousRefreshed=pageRefreshed;
    buildingPage=true;pageCounts=null;pageRefreshed=false;
    try{const out=baseRender(...args);if(!pageRefreshed&&!globalThis.isEmberwildUIInteracting?.()){refreshBadges();refreshDialog();}return out;}
    finally{buildingPage=previousBuilding;pageCounts=previousCounts;pageRefreshed=previousRefreshed;}
  });
  EmberwildSteps.wrap('__EMBERWILD_AFTER_RENDER','utility-navigation',after=>function(...args){after(...args);refreshBadges();refreshDialog();if(buildingPage)pageRefreshed=true;});
  EmberwildSteps.wrap('closeModal','utility-navigation',baseClose=>function(...args){clearUtilityMarker();const out=baseClose(...args);refreshBadges();return out;});
  // The close event is dispatched asynchronously. If the dialog was reopened first (closeModal then
  // openUtilityPanel in one task), the stale event must not strip the new utility view's marker.
  $('modal').addEventListener('close',()=>{if(!$('modal').open)clearUtilityMarker();refreshBadges();});
  EmberwildSteps.wrap('showTestCodes','utility-navigation',baseCodes=>function(...args){clearUtilityMarker();return baseCodes(...args);});
  EmberwildSteps.wrap('returnToTitle','utility-navigation',baseReturn=>function(...args){closeModal();return baseReturn(...args);});
  let refreshQueued=false;
  function queueBadgeRefresh(){if(refreshQueued)return;refreshQueued=true;queueMicrotask(()=>{refreshQueued=false;refreshBadges();});}
  EmberwildSteps.wrap('save','utility-navigation',baseSave=>function(...args){const out=baseSave(...args);queueBadgeRefresh();return out;});
  EmberwildSteps.wrap('inventoryTabs','utility-navigation',baseTabs=>function(){return baseTabs().replace(/<button\b[^>]*onclick="showTestCodes\(\)"[^>]*>兌換碼<\/button>/g,'');});
  setInterval(()=>{if(!globalThis.isEmberwildUIInteracting?.())refreshBadges();},500);
  refreshBadges();
})();
