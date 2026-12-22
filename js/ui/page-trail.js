/* v0.349 Browser back button (and the phone's back gesture): closes the top window first, then returns to the previous page
   with its scroll position, then to the exploration page. Pressing it there leaves the game as before.
   The rules are in page-trail-model.js. Every possible step owns one history entry; the entries are matched to the steps
   after an action has settled, because one click may close a window and change the page. */
(()=>{
  const M=globalThis.EmberwildPageTrailModel;
  if(!M||typeof history==='undefined'||typeof history.pushState!=='function')return;
  const STATE='dreamingAbyssDepth',main=()=>document.querySelector('#app>.layout>main:not(.side-dock)');
  const playing=()=>typeof state!=='undefined'&&!!state&&!!party&&!globalThis.isEmberwildTitleOpen?.();
  let trail=[],current=null,restore=null,depth=Math.max(0,Number(history.state?.[STATE])||0),moving=0,queued=false;

  function view(){
    const sub=tab==='town'?globalThis.currentTownSubMode?.()||'':tab==='story'?globalThis.currentStoryCategory?.()||'main':'';
    return {key:sub?tab+'/'+sub:tab,tab,sub,top:0};
  }
  function track(){
    if(!playing()){trail=[];current=null;return;}
    const next=view();
    if(current?.key===next.key)return;
    trail=M.visit(trail,current,next);current=next;
  }
  function open(target){
    if(target.key===M.ROOT)setTab(M.ROOT);
    else if(target.tab==='town')openTownHub(target.sub);
    else if(target.tab==='story')setStoryCategory(target.sub);
    else setTab(target.tab);
  }

  /* ---------- windows above the page ---------- */
  const dialogs=[];
  function syncDialogs(){
    for(let i=dialogs.length-1;i>=0;i--)if(!dialogs[i].open||!dialogs[i].isConnected)dialogs.splice(i,1);
    for(const d of document.querySelectorAll('dialog[open]'))if(!dialogs.includes(d))dialogs.push(d);
  }
  const covers=[
    {open:()=>document.querySelector('.mobile-report-open'),close:()=>toggleMobileReport(false)},
    {open:()=>document.querySelector('.utility-more-menu.open'),close:()=>document.getElementById('utilityMoreButton')?.click()},
    {open:()=>globalThis.currentDetailSheet?.(),close:()=>closeDetailSheet()}
  ];
  // The mail detail sheet lies inside its dialog, so it closes before the dialog does.
  const innerSheet=()=>globalThis.currentDetailSheet?.()==='mail';
  const layers=()=>dialogs.length+covers.filter(c=>c.open()).length;
  // Story scenes and the offline settlement have their own buttons; back neither closes them nor changes the page behind them.
  const blocked=()=>['prologue-layer','offline-settlement'].some(id=>{const el=document.getElementById(id);return !!el&&!el.hidden;});
  function closeTop(){
    if(innerSheet()){closeDetailSheet();return true;}
    const d=dialogs[dialogs.length-1];
    if(d){
      // Windows with their own closing steps handle "cancel", the event Escape sends.
      if(d.dispatchEvent(new Event('cancel',{cancelable:true}))&&d.open){if(d.id==='modal')closeModal();else d.close();}
      return true;
    }
    const cover=covers.find(c=>c.open());if(cover){cover.close();return true;}
    return false;
  }
  function stepBack(){
    if(!playing()||blocked())return;
    syncDialogs();track();
    if(closeTop())return;
    const step=M.back(trail,current);if(!step)return;
    const from=current;trail=step.trail;current=step.view;
    open(step.view);
    // Set after opening: on phones changing the page resets the scroll position last.
    restore=step.view;
    // A page that can no longer be opened (locked by a story) leaves the player where they were.
    if(view().key!==step.view.key){current=view().key===from.key?from:view();restore=null;}
    settleScroll();
  }
  function settleScroll(){
    if(!restore||globalThis.isEmberwildUIInteracting?.())return;
    const target=restore;if(view().key!==target.key){restore=null;return;}
    const el=main();if(!el)return;
    el.scrollTop=target.top||0;restore=null;
  }

  /* ---------- history entries ---------- */
  function queue(){if(queued)return;queued=true;setTimeout(()=>{queued=false;match();},0);}
  function match(){
    if(moving)return;
    syncDialogs();track();
    const wanted=playing()?M.depth(trail,current,layers()):0;
    try{
      while(depth<wanted)history.pushState({...history.state,[STATE]:++depth},'');
      if(depth>wanted){
        const extra=depth-wanted;depth=wanted;
        // The matching popstate only confirms this move; the timer covers a browser that sends none.
        moving=setTimeout(()=>{moving=0;depth=Math.max(0,Number(history.state?.[STATE])||0);queue();},1000);
        history.go(-extra);
      }
    }catch(error){console.warn('瀏覽紀錄無法更新',error);}
  }
  addEventListener('popstate',event=>{
    const at=Math.max(0,Number(event.state?.[STATE])||0);
    if(moving){clearTimeout(moving);moving=0;depth=at;queue();return;}
    const steps=depth-at;depth=at;
    for(let i=0;i<steps;i++)stepBack();
    queue();
  });

  document.addEventListener('scroll',event=>{
    if(!current||restore||event.target!==main()||!playing()||view().key!==current.key)return;
    current.top=event.target.scrollTop;
  },{capture:true,passive:true});
  document.addEventListener('click',queue,true);
  if(typeof MutationObserver==='function')new MutationObserver(rows=>{if(rows.some(r=>r.target.nodeName==='DIALOG')){syncDialogs();queue();}}).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['open']});
  const renderBase=render;
  render=function(...args){const out=renderBase.apply(this,args);track();settleScroll();queue();return out;};
  globalThis.EmberwildPageTrail=Object.freeze({get pages(){return trail.map(v=>v.key);},get depth(){return depth;}});
  queue();
})();
