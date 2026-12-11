/* v0.285 Left column: on desktop screens with room, a fixed-width column sits left of the game area.
   Its default page is 總覽 (character summary, gold, bag use, tracked items, tracked quests and the foldable daily
   commissions); its tabs also show 裝備、背包、角色能力、技能、商店.
   v0.301: only shortcuts (the side menu, through openFromShortcut) open those pages here and keep the centre page.
   Buttons on the centre page (for example 城鎮 → 商店) open the page in the centre; when the column shows the same page
   it returns to 總覽. 「擴大到中央」 moves the page to the
   centre (the exploration page steps aside, with a 返回探索 bar) and the column returns to 總覽, so the column never
   disappears and the centre does not move. The report column stays on the right and only folds by its own button.
   The column is a second <main> after the real one, so page styles written for `#app>.layout>main` apply to it; scripts
   that look up `.layout>main` still find the real one first.
   Item tracking: stackable items can be tracked (at most MAX_TRACKED kinds, kept in the save as party.trackedItems). */
(()=>{
  const MIN_MAIN=760,MIN_VIEWPORT=901,MAX_TRACKED=8;
  const PAGES=[['overview','總覽'],['worn','裝備'],['equipment','背包'],['character','角色能力'],['skills','技能'],['shop','商店']];
  const VIEWS={
    overview:()=>overviewHTML(),
    worn:()=>globalThis.wornEquipmentView?.()||'',
    equipment:()=>globalThis.equipmentView?.()||'',
    character:()=>typeof characterView==='function'?characterView():'',
    skills:()=>typeof skillsView==='function'?skillsView():'',
    shop:()=>globalThis.shopView?.()||''
  };
  const isDockPage=page=>page!=='overview'&&Object.hasOwn(VIEWS,page);
  let dock='overview',scrollTop=0;
  const desktop=matchMedia(`(min-width:${MIN_VIEWPORT}px)`);
  const safe=s=>typeof esc==='function'?esc(String(s)):String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
  // The journal's width is cached from a ResizeObserver: measuring it on every render forced a layout right after each redraw.
  let observedJournal=null,observedWidth=0,observedViewport=0;
  const journalObserver=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{for(const e of entries)if(e.target===observedJournal){observedWidth=e.borderBoxSize?.[0]?.inlineSize??e.target.getBoundingClientRect().width;observedViewport=innerWidth;}}):null;
  function journalWidth(){
    const j=document.getElementById('globalBattleJournal');
    if(!j||document.body.classList.contains('journal-collapsed'))return 0;
    if(!journalObserver)return j.getBoundingClientRect().width||0;
    if(j!==observedJournal){if(observedJournal)journalObserver.unobserve(observedJournal);observedJournal=j;journalObserver.observe(j);observedWidth=0;}
    // The observer reports after the next layout. A viewport change (or a journal that was hidden) can render
    // before that report arrives, so the cache only counts when it was taken at the current viewport width.
    if(!observedWidth||observedViewport!==innerWidth){observedWidth=j.getBoundingClientRect().width||0;observedViewport=innerWidth;}
    return observedWidth;
  }
  function blocked(){
    // A running lesson points at controls on the centre page; keep its pages there.
    return !!document.querySelector('#app .lesson-task, #app .prologue-task, body[data-prologue]');
  }
  function available(){
    if(!desktop.matches||typeof state==='undefined'||!state)return false;
    return innerWidth-journalWidth()-sizes.dock>=MIN_MAIN+24;
  }
  function centrePage(){
    if(typeof tab==='undefined')return '';
    if(tab==='town')return globalThis.currentTownSubMode?.()==='shop'?'shop':'town';
    return tab;
  }


  /* ---------- draggable column widths (v0.286) ----------
     Two handles: between the left column and the game area, and between the game area and the open report column.
     Widths stay within limits, never squeeze the game area below MIN_MAIN, and are kept for this browser.
     Text size never changes; pages reflow (cards wrap, grids drop columns) at the new width. */
  const LIMITS={dock:[280,640],journal:[260,560]},KEYS={dock:'dreamingAbyss.dockWidth',journal:'dreamingAbyss.journalWidth'};
  const sizes={dock:360,journal:0};
  for(const k of ['dock','journal']){try{const v=Number(localStorage.getItem(KEYS[k]));if(v>=LIMITS[k][0]&&v<=LIMITS[k][1])sizes[k]=v;}catch{}}
  function applySizes(){
    const root=document.documentElement?.style;if(!root||typeof root.setProperty!=='function')return;
    root.setProperty('--dock-width',sizes.dock+'px');
    if(sizes.journal)root.setProperty('--journal-width',sizes.journal+'px');else root.removeProperty('--journal-width');
  }
  applySizes();
  globalThis.getColumnWidths=()=>({...sizes});
  globalThis.setColumnWidth=function(which,px,{persist=true}={}){
    if(!LIMITS[which])return false;
    const [lo,hi]=LIMITS[which];let v=Math.round(Math.max(lo,Math.min(hi,Number(px)||0)));
    const other=which==='dock'?journalWidth():(document.body.classList.contains('dock-left')?sizes.dock:0);
    v=Math.max(lo,Math.min(v,innerWidth-other-MIN_MAIN-24));
    sizes[which]=v;applySizes();placeHandles();
    if(persist)try{localStorage.setItem(KEYS[which],String(v));}catch{}
    return v;
  };
  function handle(which){
    let el=document.querySelector(`.column-resizer[data-resize="${which}"]`);
    if(!el){
      el=document.createElement('div');el.className='column-resizer';el.dataset.resize=which;el.setAttribute('role','separator');el.setAttribute('aria-orientation','vertical');el.tabIndex=0;
      el.setAttribute('aria-label',which==='dock'?'調整左側欄寬度':'調整戰報欄寬度');el.title='拖曳調整寬度（雙擊恢復預設）';
      el.addEventListener('pointerdown',startDrag);
      el.addEventListener('dblclick',()=>{if(which==='dock')setColumnWidth('dock',360);else{sizes.journal=0;try{localStorage.removeItem(KEYS.journal);}catch{}applySizes();placeHandles();}render();});
      el.addEventListener('keydown',e=>{const d=e.key==='ArrowLeft'?-16:e.key==='ArrowRight'?16:0;if(!d)return;e.preventDefault();const cur=which==='dock'?sizes.dock:journalWidth();setColumnWidth(which,which==='dock'?cur+d:cur-d);render();});
      document.body.appendChild(el);
    }
    return el;
  }
  function placeHandles(){
    const on=document.body.classList.contains('dock-left');
    const d=handle('dock'),j=handle('journal');
    const dockEl=document.querySelector('#app>.layout>main.side-dock'),journal=document.getElementById('globalBattleJournal');
    d.hidden=!on||!dockEl;
    if(!d.hidden)d.style.left=(dockEl.getBoundingClientRect().right-4)+'px';
    const jw=journalWidth();j.hidden=!on||!jw;
    if(!j.hidden)j.style.left=(journal.getBoundingClientRect().left-4)+'px';
  }
  let drag=null;
  function startDrag(event){
    const which=event.currentTarget.dataset.resize;
    drag={which,id:event.pointerId,el:event.currentTarget};
    event.currentTarget.setPointerCapture?.(event.pointerId);
    document.body.classList.add('column-resizing');
    event.preventDefault();
  }
  addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id)return;
    if(drag.which==='dock')setColumnWidth('dock',event.clientX,{persist:false});
    else setColumnWidth('journal',innerWidth-event.clientX,{persist:false});
  });
  addEventListener('pointerup',event=>{
    if(!drag||event.pointerId!==drag.id)return;
    const which=drag.which;drag=null;document.body.classList.remove('column-resizing');
    try{localStorage.setItem(KEYS[which],String(sizes[which]||journalWidth()));}catch{}
    if(which==='journal'&&!sizes.journal)sizes.journal=Math.round(journalWidth());
    render();
  });

  /* ---------- item tracking ---------- */
  const validItemId=id=>typeof id==='string'&&/^[a-z]+:.{1,80}$/.test(id);
  function tracked(){
    if(typeof party==='undefined'||!party)return [];
    return Array.isArray(party.trackedItems)?party.trackedItems:[];
  }
  function normalizeTracked(raw){
    if(!Array.isArray(raw))return [];
    return [...new Set(raw.filter(validItemId))].slice(0,MAX_TRACKED);
  }
  function itemCount(id){try{return globalThis.EmberwildItems?.count(id)||0;}catch{return 0;}}
  function itemName(id){
    try{const d=globalThis.EmberwildItems?.definition(id);if(d&&globalThis.__EMBERWILD_ITEM_PRESENTATION?.name)return __EMBERWILD_ITEM_PRESENTATION.name(d.kind,d.key);return d?.name||id.split(':').slice(1).join(':');}
    catch{return id.split(':').slice(1).join(':');}
  }
  function itemIcon(id){
    try{const d=globalThis.EmberwildItems?.definition(id);return d&&globalThis.__EMBERWILD_ITEM_PRESENTATION?.icon?__EMBERWILD_ITEM_PRESENTATION.icon(d.kind,d.key):'';}catch{return '';}
  }
  globalThis.isItemTracked=id=>tracked().includes(id);
  globalThis.toggleItemTracking=function(id){
    if(!validItemId(id))return false;
    const list=tracked(),at=list.indexOf(id);
    if(typeof party==='undefined'||!party)return false;
    if(!Array.isArray(party.trackedItems))party.trackedItems=list;
    if(at>=0){list.splice(at,1);if(!list.length)delete party.trackedItems;}
    else{
      if(list.length>=MAX_TRACKED){globalThis.toast?.(`最多追蹤 ${MAX_TRACKED} 種物品，請先取消其他追蹤。`);return false;}
      list.push(id);
    }
    try{globalThis.save?.();}catch{}
    render();return true;
  };
  globalThis.itemTrackButtonHTML=function(id){
    if(!validItemId(id))return '';
    const on=globalThis.isItemTracked(id),full=!on&&tracked().length>=MAX_TRACKED;
    return `<button type="button" class="item-track-button${on?' is-tracked':''}" aria-pressed="${on}" ${full?`title="最多追蹤 ${MAX_TRACKED} 種"`:''} onclick="toggleItemTracking('${safe(id)}')">${on?'★ 取消追蹤':'☆ 追蹤'}<span class="small"> ${tracked().length}/${MAX_TRACKED}</span></button>`;
  };
  globalThis.trackedItemsMax=()=>MAX_TRACKED;
  if(typeof validateParty==='function'){
    const validateBase=validateParty;
    validateParty=function(data){const p=validateBase(data);const list=normalizeTracked(data?.trackedItems);if(list.length)p.trackedItems=list;else delete p.trackedItems;return p;};
  }

  /* ---------- folded sections of 總覽 (kept for this browser) ---------- */
  const FOLD_KEY='dreamingAbyss.dockFolds',folds={};
  try{Object.assign(folds,JSON.parse(localStorage.getItem(FOLD_KEY)||'{}'));}catch{}
  globalThis.setDockFold=function(id,folded){
    if(typeof id!=='string')return false;
    if(!!folds[id]===!!folded)return true;
    if(folded)folds[id]=true;else delete folds[id];
    try{localStorage.setItem(FOLD_KEY,JSON.stringify(folds));}catch{}
    const el=document.querySelector('#app>.layout>main.side-dock');if(el)el.__html='';
    return true;
  };

  function overviewHTML(){
    const h=typeof playerHero==='function'?playerHero():null;
    const name=h&&typeof characterName==='function'?characterName(h):'';
    const job=h&&globalThis.CLASSES?.[h.job]?.name||'';
    let bag='';
    try{const tabs=globalThis.EmberwildItems?.slots?.()?.tabs||{};bag=Object.values(tabs).map(t=>`<li><span>${safe(t.label)}</span><b>${(t.used||0).toLocaleString()} / ${(t.capacity||0).toLocaleString()}</b></li>`).join('');}catch{}
    const list=tracked();
    const rows=list.map(id=>`<li class="tracked-item"><span class="tracked-item-art">${itemIcon(id)}</span><span class="tracked-item-name">${safe(itemName(id))}</span><b class="tracked-item-count" data-tracked-count="${safe(id)}">${itemCount(id).toLocaleString()}</b><button type="button" class="tracked-item-remove" aria-label="取消追蹤 ${safe(itemName(id))}" onclick="toggleItemTracking('${safe(id)}')">✕</button></li>`).join('');
    return `<section class="dock-overview" aria-label="人物簡要">
      <div class="dock-overview-hero"><b>${safe(name)}</b><span class="small">${safe(job)}</span></div>
      ${typeof playerProgressView==='function'?playerProgressView('sidebar'):''}
      <div class="dock-overview-gold">◈ ${(state?.gold||0).toLocaleString()} 金幣</div>
      <h3>追蹤物品 <span class="small">${list.length} / ${MAX_TRACKED}</span></h3>
      ${rows?`<ul class="tracked-items">${rows}</ul>`:'<p class="small">在背包點選有數量的物品，按「☆ 追蹤」即可在這裡看到目前數量。</p>'}
      ${bag?`<h3>背包空間</h3><ul class="dock-overview-bag">${bag}</ul>`:''}
      <h3>追蹤任務 <span class="small">${(party?.trackedQuests||[]).length} / ${globalThis.trackedQuestsMax?.()||0}</span></h3>
      ${(()=>{try{return globalThis.trackedQuestSummaryHTML?.()||'';}catch(e){console.warn(e);return '';}})()}
      ${(()=>{try{const html=globalThis.dailyCommissionSummaryHTML?.()||'';return html?`<details class="dock-fold" data-fold="daily" ${folds.daily?'':'open'} ontoggle="setDockFold('daily',!this.open)">${html.replace(/^<h3>([\s\S]*?)<\/h3>/,'<summary><h3>$1</h3></summary>')}</details>`:'';}catch(e){console.warn(e);return '';}})()}
    </section>`;
  }

  /* ---------- column ---------- */
  function viewHTML(page){
    const saved=tab;
    try{if(page!=='shop'&&page!=='overview')tab=page;return VIEWS[page]();}
    catch(e){console.warn(e);return '<p class="small">無法顯示此頁面。</p>';}
    finally{tab=saved;}
  }
  function headerHTML(){
    const buttons=PAGES.map(([id,name])=>`<button type="button" class="${id===dock?'active':''}" aria-pressed="${id===dock}" onclick="setSideDock('left','${id}')">${name}</button>`).join('');
    const expand=dock!=='overview'?`<button type="button" class="side-dock-expand" title="擴大到中央" aria-label="擴大到中央" onclick="moveSideDockToCentre('left')">⇱ 擴大</button>`:'';
    return `<div class="side-dock-head"><div class="side-dock-tabs" role="group" aria-label="左側欄">${buttons}</div>${expand}</div>`;
  }
  function backBarHTML(){
    return `<div class="dock-return-bar"><button type="button" onclick="returnToExploration()">← 返回探索</button></div>`;
  }
  function apply(on){
    document.body.classList.toggle('dock-left',on);
    document.body.classList.remove('dock-right');
    const layout=document.querySelector('#app>.layout');
    if(!layout)return;
    const main=layout.querySelector(':scope>main:not(.side-dock)');
    if(main&&on&&centrePage()!=='battle'&&!main.querySelector(':scope>.dock-return-bar'))main.insertAdjacentHTML('afterbegin',backBarHTML());
    let el=layout.querySelector(':scope>main.side-dock');
    if(!on){el?.remove();return;}
    if(el)scrollTop=el.scrollTop;
    const html=headerHTML()+`<div class="side-dock-body">${viewHTML(dock)}</div>`;
    if(!el){el=document.createElement('main');el.className='side-dock';el.dataset.dock='left';el.setAttribute('role','complementary');el.setAttribute('aria-label','左側欄');layout.appendChild(el);}
    if(el.__html!==html){el.innerHTML=html;el.__html=html;el.scrollTop=scrollTop;}
    // Item details float beside the column (full size) after a bag slot is chosen; ✕, Esc or switching pages closes them.
    const pane=el.querySelector('.inventory-detail-wrap');
    if(pane&&!pane.querySelector(':scope>.dock-detail-close'))pane.insertAdjacentHTML('afterbegin','<button type="button" class="dock-detail-close" aria-label="關閉道具詳情" onclick="closeDockDetail()">✕</button>');
    if(!pane)closeDockDetail();
  }
  globalThis.closeDockDetail=function(){delete document.body.dataset.dockDetail;return true;};
  document.addEventListener('click',event=>{
    const target=event.target;
    if(target.closest?.('main.side-dock .bag-cell[data-bag-ref]')){document.body.dataset.dockDetail='1';return;}
    if(!document.body.dataset.dockDetail)return;
    if(target.closest?.('main.side-dock .inventory-detail-wrap, dialog, #modal, .side-dock-head'))return;
    if(!target.isConnected)return;
    if(target.closest?.('main.side-dock'))return;
    closeDockDetail();
  },true);
  document.addEventListener('keydown',event=>{if(event.key==='Escape')closeDockDetail();});
  function settle(){if(dock!=='overview'&&dock===centrePage())dock='overview';}
  const renderBase=render;
  render=function(...args){
    const out=renderBase.apply(this,args);
    if(typeof state==='undefined'||!state)return out;
    settle();apply(available());placeHandles();return out;
  };
  globalThis.setSideDock=function(side,page){
    if(side!=='left')return false;
    const next=page||'overview';
    if(!Object.hasOwn(VIEWS,next))return false;
    if(!available())return false;
    dock=next;scrollTop=0;closeDockDetail();render();return true;
  };
  globalThis.getSideDocks=()=>({left:available()?dock:'',right:''});
  globalThis.moveSideDockToCentre=function(){
    const page=dock;if(page==='overview')return false;
    dock='overview';scrollTop=0;
    if(page==='shop')return openTownHubBase?openTownHubBase('shop'):false;
    return setTabBase(page);
  };
  globalThis.returnToExploration=function(){return setTabBase('battle');};
  let shortcut=false;
  // The side menu and other shortcuts open pages through this; everything else opens them in the centre.
  globalThis.openFromShortcut=function(page){
    shortcut=true;
    try{return page==='shop'?globalThis.openTownHub('shop'):setTab(page);}
    finally{shortcut=false;}
  };
  const setTabBase=setTab;
  setTab=function(id,...rest){
    if(!shortcut||!isDockPage(id)||typeof tab==='undefined'||tab===id||isDockPage(centrePage())||blocked()||!available())return setTabBase.call(this,id,...rest);
    const previous=tab;
    // The normal path still runs first so page locks and per-page resets apply; the centre page then returns.
    const result=setTabBase.call(this,id,...rest);
    if(result===false||tab!==id)return result;
    tab=previous;dock=id;scrollTop=0;
    render();return result;
  };
  globalThis.setTab=setTab;
  const openTownHubBase=globalThis.openTownHub;
  if(typeof openTownHubBase==='function'){
    globalThis.openTownHub=function(mode=''){
      if(!shortcut||mode!=='shop'||centrePage()==='shop'||blocked()||!available())return openTownHubBase(mode);
      dock='shop';scrollTop=0;render();return true;
    };
  }
  const toggleJournalBase=globalThis.toggleJournalCollapsed;
  if(typeof toggleJournalBase==='function')globalThis.toggleJournalCollapsed=function(...args){const out=toggleJournalBase.apply(this,args);render();return out;};
  let wasAvailable=null;
  addEventListener('resize',()=>{const now=available();if(now!==wasAvailable){wasAvailable=now;render();}else placeHandles();});
})();
