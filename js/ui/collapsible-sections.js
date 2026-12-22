/* Pages with two or more panels: each panel's title (first h2) folds the panel, and panels drop their own scrollbars so
   the page scrolls as one column. Fold state is kept per page and title for the session. */
(function(){
  const folded=new Set();
  const pageKey=()=>{try{return String(typeof tab!=='undefined'?tab:'')+'/'+String(globalThis.currentTownSubMode?.()||'');}catch{return '';}};
  const keyOf=h=>pageKey()+'|'+h.textContent.trim();
  function panels(main){
    return [...main.querySelectorAll('.panel')].filter(p=>p.firstElementChild?.tagName==='H2'&&!p.parentElement.closest('.panel,dialog,.modal,#modal')&&p.tagName!=='DETAILS');
  }
  function apply(){
    const main=document.querySelector('#app main');if(!main)return;
    const list=panels(main),on=list.length>=2;
    main.classList.toggle('has-collapsible-panels',on);
    for(const p of list){
      const h=p.firstElementChild;
      if(!on){p.classList.remove('is-collapsible','is-collapsed');continue;}
      const shut=folded.has(keyOf(h));
      if(!p.classList.contains('is-collapsible'))p.classList.add('is-collapsible');
      if(p.classList.contains('is-collapsed')!==shut)p.classList.toggle('is-collapsed',shut);
      if(!h.classList.contains('collapsible-title')){h.classList.add('collapsible-title');h.setAttribute('role','button');h.tabIndex=0;}
      if(h.getAttribute('aria-expanded')!==String(!shut))h.setAttribute('aria-expanded',String(!shut));
    }
  }
  function toggle(h){const p=h.parentElement;if(!p?.classList.contains('is-collapsible'))return;const k=keyOf(h);if(folded.has(k))folded.delete(k);else folded.add(k);apply();}
  document.addEventListener('click',e=>{const h=e.target.closest?.('.is-collapsible>h2.collapsible-title');if(h)toggle(h);});
  document.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const h=e.target.closest?.('.is-collapsible>h2.collapsible-title');if(h){e.preventDefault();toggle(h);}});
  // page-trail.js applies this right after a redraw, before it sets the scroll position: the page is only that tall afterwards.
  globalThis.applyCollapsibleSections=apply;
  let queued=false;
  const schedule=()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;apply();});};
  function start(){const app=document.getElementById('app');if(!app)return;new MutationObserver(schedule).observe(app,{childList:true,subtree:true});apply();}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
