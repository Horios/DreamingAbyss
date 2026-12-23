/* v0.354 Page marks: #app and the main column carry data-holds, the list of page parts they contain, and the style sheets
   read it instead of :has(). A :has() rule on such an outer container made the browser recalculate the styles of the whole
   page for every damage number and log line inserted during combat.
   The marks are written when a page is built: by the core render, by modules that replace the page, and by the outermost
   render (page-trail.js) once every module has added its parts. */
(function(root){
  'use strict';
  const APP={layout:':scope>.layout','title-screen':':scope>.title-screen'};
  const MAIN={
    'seconds-battlefield':'.seconds-battlefield','seconds-battle-header':'.seconds-battle-header','seconds-toolbar-actions':'.seconds-toolbar-actions',
    'skill-system-page':'.skill-system-page','gear-management-panel':'.gear-management-panel','account-item-list':'.account-item-list','account-material-row':'.account-material-row',
    'readability-page':':scope>.readability-page','worn-reading-page':':scope>.worn-reading-page',
    'page-list':':scope>:is(.story-list,.statistics-layout,.companion-management-page,.cards)',
    'lesson-task':':scope>.lesson-task','prologue-action':'.prologue-task button.primary:not(:disabled)'
  };
  const tokens=(box,parts)=>Object.keys(parts).filter(name=>box.querySelector(parts[name])).join(' ');
  function mark(box,parts){const next=tokens(box,parts);if(box.dataset.holds!==next)box.dataset.holds=next;}
  function sync(){
    const app=document.getElementById('app');if(!app?.querySelector||!app.dataset)return;
    mark(app,APP);
    const main=app.querySelector(':scope>.layout>main:not(.side-dock)');if(main?.dataset)mark(main,MAIN);
  }
  const api={APP,MAIN,tokens,sync};
  root.EmberwildPageMarks=api;
  if(typeof module==='object'&&module.exports){module.exports=api;return;}
  // The title screen and other whole-page changes replace the children of #app outside render().
  const app=root.document?.getElementById?.('app');
  if(app&&typeof MutationObserver==='function')new MutationObserver(sync).observe(app,{childList:true});
})(typeof globalThis!=='undefined'?globalThis:this);
