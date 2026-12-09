/* v0.280 Side docks: on wide desktop screens the blank space beside the game area holds a second page.
   Left dock: 裝備 / 背包. Right dock: 任務 / 委託 / 商店.
   Opening one of these pages while its side has room keeps the centre page (usually the battle) and shows the page in
   the dock instead. Without room (narrow screens, the report column open, a lesson running) the page opens in the centre as before.
   A dock is a second <main> after the real one, so page styles written for `#app>.layout>main` apply to it; scripts
   that look up `.layout>main` still find the real one first. */
(()=>{
  const DOCK_WIDTH=400,GAP=16,MIN_VIEWPORT=901;
  const SIDES={
    left:{label:'裝備與背包',pages:[['worn','裝備'],['equipment','背包']]},
    right:{label:'任務與商店',pages:[['story','任務'],['quests','委託'],['shop','商店']]}
  };
  const VIEWS={
    worn:()=>globalThis.wornEquipmentView?.()||'',
    equipment:()=>globalThis.equipmentView?.()||'',
    story:()=>globalThis.storyView?.()||'',
    quests:()=>globalThis.questView?.()||'',
    shop:()=>globalThis.shopView?.()||''
  };
  const sideOf=page=>Object.keys(SIDES).find(side=>SIDES[side].pages.some(([id])=>id===page));
  const docks={left:'',right:''},scroll={left:0,right:0};
  const desktop=matchMedia(`(min-width:${MIN_VIEWPORT}px)`);
  const css=name=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name))||0;
  function journalWidth(){
    const j=document.getElementById('globalBattleJournal');
    if(!j||document.body.classList.contains('journal-collapsed'))return 0;
    return j.getBoundingClientRect().width||0;
  }
  function blocked(){
    // A running lesson points at controls on the centre page; keep its pages there.
    return !!document.querySelector('#app .lesson-task, #app .prologue-task, body[data-prologue]');
  }
  function fits(side){
    if(!desktop.matches||blocked())return false;
    const other=side==='left'?'right':'left';
    const used=(css('--game-main-width')||1040)+journalWidth()+(docks[other]?DOCK_WIDTH+GAP:0);
    return innerWidth-used>=DOCK_WIDTH+GAP*2;
  }
  function centrePage(){
    if(typeof tab==='undefined')return '';
    if(tab==='town')return globalThis.currentTownSubMode?.()==='shop'?'shop':'town';
    return tab;
  }
  function viewHTML(page){
    const saved=tab;
    try{tab=page==='shop'?saved:page;return VIEWS[page]();}
    catch(e){console.warn(e);return '<p class="small">無法顯示此頁面。</p>';}
    finally{tab=saved;}
  }
  function headerHTML(side){
    const current=docks[side];
    const buttons=SIDES[side].pages.map(([id,name])=>`<button type="button" class="${id===current?'active':''}" aria-pressed="${id===current}" onclick="setSideDock('${side}','${id}')">${name}</button>`).join('');
    return `<div class="side-dock-head"><div class="side-dock-tabs" role="group" aria-label="${SIDES[side].label}">${buttons}</div><div class="side-dock-actions"><button type="button" title="在中央視窗開啟" aria-label="在中央視窗開啟" onclick="moveSideDockToCentre('${side}')">⇱</button><button type="button" title="關閉" aria-label="關閉側欄" onclick="setSideDock('${side}','')">✕</button></div></div>`;
  }
  function apply(){
    const layout=document.querySelector('#app>.layout');
    document.body.classList.toggle('dock-left',!!docks.left);
    document.body.classList.toggle('dock-right',!!docks.right);
    if(!layout)return;
    for(const side of ['left','right']){
      let el=layout.querySelector(`:scope>main.side-dock[data-dock="${side}"]`);
      if(!docks[side]){el?.remove();continue;}
      if(el)scroll[side]=el.scrollTop;
      const html=headerHTML(side)+`<div class="side-dock-body">${viewHTML(docks[side])}</div>`;
      if(!el){el=document.createElement('main');el.className='side-dock';el.dataset.dock=side;el.setAttribute('role','complementary');el.setAttribute('aria-label',SIDES[side].label);layout.appendChild(el);}
      if(el.__html!==html){el.innerHTML=html;el.__html=html;el.scrollTop=scroll[side];}
    }
  }
  function settle(){
    // Close what no longer has room (window narrowed, report column opened) or now shows in the centre.
    const centre=centrePage();
    for(const side of ['right','left']){
      if(!docks[side])continue;
      if(docks[side]===centre||docks[side]==='story'&&centre==='story'){docks[side]='';continue;}
      const page=docks[side];docks[side]='';
      if(fits(side))docks[side]=page;
    }
  }
  const renderBase=render;
  render=function(...args){
    const out=renderBase.apply(this,args);
    if(typeof state==='undefined'||!state)return out;
    settle();apply();return out;
  };
  globalThis.setSideDock=function(side,page){
    if(!SIDES[side])return false;
    if(page&&!VIEWS[page])return false;
    docks[side]=page||'';scroll[side]=0;
    if(page&&!fits(side)){docks[side]='';return false;}
    render();return true;
  };
  globalThis.getSideDocks=()=>({...docks});
  globalThis.moveSideDockToCentre=function(side){
    const page=docks[side];if(!page)return false;
    docks[side]='';
    if(page==='shop')return openCentreShop();
    return setTabBase(page);
  };
  const setTabBase=setTab;
  function openCentreShop(){return typeof openTownHubBase==='function'?openTownHubBase('shop'):false;}
  setTab=function(id,...rest){
    const side=sideOf(id);
    if(!side||typeof tab==='undefined'||tab===id||!fits(side))return setTabBase.call(this,id,...rest);
    const previous=tab;
    // The normal path still runs first so page locks and per-page resets apply; the centre page then returns.
    const result=setTabBase.call(this,id,...rest);
    if(result===false||tab!==id)return result;
    tab=previous;
    docks[side]=id;scroll[side]=0;
    render();return result;
  };
  globalThis.setTab=setTab;
  const openTownHubBase=globalThis.openTownHub;
  if(typeof openTownHubBase==='function'){
    globalThis.openTownHub=function(mode=''){
      if(mode!=='shop'||centrePage()==='shop'||!fits('right'))return openTownHubBase(mode);
      docks.right='shop';scroll.right=0;render();return true;
    };
  }
  addEventListener('resize',()=>{if(docks.left||docks.right)render();});
})();
