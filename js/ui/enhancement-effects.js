/* Presentation of committed enhancement results only; never changes equipment or RNG. */
(()=>{
 'use strict';
 const lifetimeMs=1500;
 let layer=null,currentGear=null;
 // v0.277: enhancing happens in the floating enhancement window (the workshop page was removed); the text shows over it.
 const gearWindow=()=>{const w=document.getElementById('enhance-window');if(w?.open)return w;const m=document.getElementById('modal');return m?.open&&m.dataset.view==='unified-gear'?m:null;};
 const visible=()=>!!party&&!!gearWindow()&&!document.hidden&&!globalThis.isEmberwildTitleOpen?.();
 function clear(){layer?.remove();layer=null;currentGear=null;}
 function present(result){
  if(!result||!['success','failure','destroyed'].includes(result.outcome)||!visible())return false;
  const success=result.outcome==='success';
  if(success&&(!Number.isInteger(result.level)||result.level<1||result.level>(typeof RULES!=='undefined'&&RULES.enhanceMax||12)))return false;
  clear();currentGear=String(result.gearId);layer=document.createElement('div');layer.className='forge-enhance-layer '+(success?'forge-enhance-success':'forge-enhance-failure');layer.setAttribute('role','status');layer.dataset.outcome=result.outcome;layer.dataset.gearId=currentGear;
  layer.textContent=success?'強化成功！':'失敗 ...';
  layer.style.setProperty('--enhance-lifetime',lifetimeMs+'ms');
  layer.addEventListener('animationend',event=>{if(event.target===layer)clear();});layer.addEventListener('animationcancel',event=>{if(event.target===layer)clear();});
  // A manual popover sits in the top layer above the open gear window and survives its redraws.
  layer.setAttribute('popover','manual');document.body.appendChild(layer);layer.showPopover?.();return true;
 }
 function safePresent(result){try{return present(result);}catch(error){clear();console.warn('強化演出已清理',error);return false;}}
 const enhanceBase=enhance;
 enhance=function(id,...args){
  const g=findGear(id),before=g?.plus,out=enhanceBase.call(this,id,...args),after=findGear(id);
  // A rejected action, insufficient materials or a rolled-back save is not a failed roll.
  if(g&&after&&after.plus>before)safePresent({outcome:'success',level:after.plus,gearId:id});
  else if(out&&['failure','destroyed'].includes(out.outcome))safePresent({outcome:out.outcome,level:out.level,gearId:id});
  return out;
 };
 // Presentation contract for committed failure/destruction results.
 addEventListener('emberwild:enhancement-result',event=>safePresent(event.detail));
 const tabBase=setTab;setTab=function(...args){clear();return tabBase.apply(this,args);};
 const chooseBase=chooseForge;chooseForge=function(...args){clear();return chooseBase.apply(this,args);};
 const clearBefore=base=>function(...args){clear();return base.apply(this,args);};
 for(const name of ['resetSession','returnToTitle'])if(typeof globalThis[name]==='function')globalThis[name]=clearBefore(globalThis[name]);
 EmberwildSteps.wrap('loadParty','enhancement-effects',clearBefore);
 // The gear window redraws its content; keep the text on it while it stays open, clear it once the window closes.
 EmberwildSteps.wrap('render','enhancement-effects',renderBase=>function(...args){const out=renderBase.apply(this,args);if(layer&&!gearWindow()&&layer.dataset.outcome!=='destroyed')clear();return out;});/* a destroyed item closes the window; its result stays visible */
 const closeBase=closeModal;closeModal=function(...args){if(layer?.dataset.outcome!=='destroyed')clear();return closeBase.apply(this,args);};
 for(const event of ['pagehide','visibilitychange','resize'])addEventListener(event,clear);
 globalThis.EmberwildEnhancementEffects={present:safePresent,clear,get activeCount(){return layer?1:0;}};
})();
