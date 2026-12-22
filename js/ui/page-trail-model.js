/* v0.349 page trail: which page the back button returns to, and which page a menu category opens.
   Pure rules only (no DOM, no browser history, no storage); js/ui/page-trail.js applies them. */
(function(root){
  'use strict';
  // The exploration page is the starting point: reaching it empties the trail.
  const ROOT='battle';
  // trail: the pages behind the current one, oldest first. A view is {key,top,...}; key names the page.
  function visit(trail,from,to){
    if(!from||from.key===to.key)return trail;
    if(to.key===ROOT)return [];
    // Entering a page that is already behind the player cuts the trail back to it, so switching between two pages cannot grow it.
    const at=trail.findIndex(v=>v.key===to.key);
    return at>=0?trail.slice(0,at):[...trail,from];
  }
  function back(trail,current){
    if(trail.length)return {view:trail[trail.length-1],trail:trail.slice(0,-1)};
    return current&&current.key!==ROOT?{view:{key:ROOT,top:0},trail:[]}:null;
  }
  // One browser history entry per step the back button can take.
  const depth=(trail,current,layers)=>Math.max(trail.length,current&&current.key!==ROOT?1:0)+layers;
  // active: the page shown now when it belongs to this category. urgent: a page with something to hand in.
  function targetPage(pages,{active='',last='',urgent=''}={}){
    if(pages.includes(active))return active;
    if(pages.includes(urgent))return urgent;
    return pages.includes(last)?last:pages[0];
  }
  function readMemory(raw){
    let data=null;try{data=JSON.parse(raw||'null');}catch{}
    if(!data||typeof data!=='object'||Array.isArray(data))return {};
    return Object.fromEntries(Object.entries(data).filter(([,page])=>typeof page==='string'));
  }
  const api={ROOT,visit,back,depth,targetPage,readMemory};
  root.EmberwildPageTrailModel=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
