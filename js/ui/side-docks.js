/* v0.285 Left column: on desktop screens with room, a fixed-width column sits left of the game area.
   Its default page is 總覽 (character summary, gold, bag use and tracked items); its tabs also show 裝備、背包、任務、委託、商店.
   Opening one of those pages from the menu shows it here and keeps the centre page. 「擴大到中央」 moves the page to the
   centre (the exploration page steps aside, with a 返回探索 bar) and the column returns to 總覽, so the column never
   disappears and the centre does not move. The report column stays on the right and only folds by its own button.
   The column is a second <main> after the real one, so page styles written for `#app>.layout>main` apply to it; scripts
   that look up `.layout>main` still find the real one first.
   Item tracking: stackable items can be tracked (at most MAX_TRACKED kinds, kept in the save as party.trackedItems). */
(()=>{
  const DOCK_WIDTH=360,MIN_MAIN=760,MIN_VIEWPORT=901,MAX_TRACKED=8;
  const PAGES=[['overview','總覽'],['worn','裝備'],['equipment','背包'],['story','任務'],['quests','委託'],['shop','商店']];
  const VIEWS={
    overview:()=>overviewHTML(),
    worn:()=>globalThis.wornEquipmentView?.()||'',
    equipment:()=>globalThis.equipmentView?.()||'',
    story:()=>globalThis.storyView?.()||'',
    quests:()=>globalThis.questView?.()||'',
    shop:()=>globalThis.shopView?.()||''
  };
  const isDockPage=page=>page!=='overview'&&Object.hasOwn(VIEWS,page);
  let dock='overview',scrollTop=0;
  const desktop=matchMedia(`(min-width:${MIN_VIEWPORT}px)`);
  const safe=s=>typeof esc==='function'?esc(String(s)):String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
  function journalWidth(){
    const j=document.getElementById('globalBattleJournal');
    if(!j||document.body.classList.contains('journal-collapsed'))return 0;
    return j.getBoundingClientRect().width||0;
  }
  function blocked(){
    // A running lesson points at controls on the centre page; keep its pages there.
    return !!document.querySelector('#app .lesson-task, #app .prologue-task, body[data-prologue]');
  }
  function available(){
    if(!desktop.matches||blocked()||typeof state==='undefined'||!state)return false;
    return innerWidth-journalWidth()-DOCK_WIDTH>=MIN_MAIN;
  }
  function centrePage(){
    if(typeof tab==='undefined')return '';
    if(tab==='town')return globalThis.currentTownSubMode?.()==='shop'?'shop':'town';
    return tab;
  }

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
  }
  function settle(){if(dock!=='overview'&&dock===centrePage())dock='overview';}
  const renderBase=render;
  render=function(...args){
    const out=renderBase.apply(this,args);
    if(typeof state==='undefined'||!state)return out;
    settle();apply(available());return out;
  };
  globalThis.setSideDock=function(side,page){
    if(side!=='left')return false;
    const next=page||'overview';
    if(!Object.hasOwn(VIEWS,next))return false;
    if(!available())return false;
    dock=next;scrollTop=0;render();return true;
  };
  globalThis.getSideDocks=()=>({left:available()?dock:'',right:''});
  globalThis.moveSideDockToCentre=function(){
    const page=dock;if(page==='overview')return false;
    dock='overview';scrollTop=0;
    if(page==='shop')return openTownHubBase?openTownHubBase('shop'):false;
    return setTabBase(page);
  };
  globalThis.returnToExploration=function(){return setTabBase('battle');};
  const setTabBase=setTab;
  setTab=function(id,...rest){
    if(!isDockPage(id)||typeof tab==='undefined'||tab===id||isDockPage(centrePage())||!available())return setTabBase.call(this,id,...rest);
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
      if(mode!=='shop'||centrePage()==='shop'||!available())return openTownHubBase(mode);
      dock='shop';scrollTop=0;render();return true;
    };
  }
  const toggleJournalBase=globalThis.toggleJournalCollapsed;
  if(typeof toggleJournalBase==='function')globalThis.toggleJournalCollapsed=function(...args){const out=toggleJournalBase.apply(this,args);render();return out;};
  let wasAvailable=null;
  addEventListener('resize',()=>{const now=available();if(now!==wasAvailable){wasAvailable=now;render();}});
})();
