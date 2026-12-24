/* v0.349 Browser back button (and the phone's back gesture), v0.352 also Escape and a press outside a window: closes the top window first, then returns to the previous page
   with its scroll position, then to the exploration page. Pressing it there leaves the game as before.
   The rules are in page-trail-model.js. Every possible step owns one history entry; the entries are matched to the steps
   after an action has settled, because one click may close a window and change the page. */
(()=>{
  const M=globalThis.EmberwildPageTrailModel;
  if(!M||typeof history==='undefined'||typeof history.pushState!=='function')return;
  const STATE='dreamingAbyssDepth',main=()=>document.querySelector('#app>.layout>main:not(.side-dock)');
  const playing=()=>typeof state!=='undefined'&&!!state&&!!party&&!globalThis.isEmberwildTitleOpen?.();
  let trail=[],current=null,restore=null,drawn=null,depth=Math.max(0,Number(history.state?.[STATE])||0),moving=0,queued=false;

  function view(){
    const sub=tab==='town'?globalThis.currentTownSubMode?.()||'shop':tab==='story'?globalThis.currentStoryCategory?.()||'main':'';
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
  const dialogs=[],openedAt=new WeakMap();
  function syncDialogs(){
    for(let i=dialogs.length-1;i>=0;i--)if(!dialogs[i].open||!dialogs[i].isConnected)dialogs.splice(i,1);
    for(const d of document.querySelectorAll('dialog[open]'))if(!dialogs.includes(d)){dialogs.push(d);openedAt.set(d,performance.now());}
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
  // Escape on #modal follows the game's own closing steps, so no marker of the closed window stays behind.
  document.getElementById('modal')?.addEventListener('cancel',event=>{
    if(event.target!==event.currentTarget)return;
    event.preventDefault();closeModal();
  });
  /* A press outside closes a window that only shows something: it has 關閉 and asks for no decision (取消／確認…).
     The press has to start outside too, and the second tap of a double tap that opened the window does not count. */
  const label=b=>(b.getAttribute('aria-label')||b.textContent).trim();
  function viewOnly(d){
    const buttons=[...d.querySelectorAll('button')];
    return buttons.some(b=>label(b).startsWith('關閉'))&&!buttons.some(b=>/^取消$|^確認/.test(b.textContent.trim()));
  }
  const outside=(d,event)=>{const r=d.getBoundingClientRect();return event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom;};
  let pressed=null;
  document.addEventListener('pointerdown',event=>{const d=event.target;pressed=d?.nodeName==='DIALOG'&&outside(d,event)?d:null;},true);
  document.addEventListener('click',event=>{
    const d=event.target,from=pressed;pressed=null;
    if(!d||d!==from||!outside(d,event))return;
    syncDialogs();
    if(d!==dialogs[dialogs.length-1]||performance.now()-(openedAt.get(d)||0)<400||!viewOnly(d))return;
    closeTop();
  });
  // The second tap of a double tap must not press a button of the window the first tap opened: same spot, moments after it
  // opened. A quick press anywhere else in the window still counts. (detail is 0 for keys and scripts.)
  let lastTap=null;
  document.addEventListener('click',event=>{
    if(!event.detail)return;
    const tap={x:event.clientX,y:event.clientY},from=lastTap,d=event.target.closest?.('dialog');lastTap=tap;
    if(!d||!from||Math.hypot(tap.x-from.x,tap.y-from.y)>24)return;
    syncDialogs();
    if(performance.now()-(openedAt.get(d)??-1e9)<400){event.preventDefault();event.stopImmediatePropagation();}
  },true);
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
  // The scroll position is set here, after every other wrapper has added its rows: redrawing a page leaves it where it was,
  // and another town facility starts at its top.
  EmberwildSteps.wrap('render','page-trail',renderBase=>function(...args){
    const before=playing()&&main()?view().key:null,shown=drawn,top=main()?.scrollTop||0;
    const out=renderBase.apply(this,args);
    globalThis.EmberwildPageMarks?.sync();
    globalThis.applyCollapsibleSections?.();
    const el=main(),now=playing()&&el?view():null;
    if(now&&!restore){if(shown===now.key&&before===now.key)el.scrollTop=top;else if(now.tab==='town')el.scrollTop=0;}
    drawn=now?.key||null;
    track();settleScroll();queue();return out;
  });
  globalThis.EmberwildPageTrail=Object.freeze({get pages(){return trail.map(v=>v.key);},get depth(){return depth;}});
  queue();
})();
