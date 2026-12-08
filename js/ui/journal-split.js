
(function(){
  globalThis.journalLootOpen = globalThis.journalLootOpen ?? false;
  globalThis.journalLootHeight = globalThis.journalLootHeight ?? 180;
  const style=document.createElement('style');
  style.textContent=`
    .global-battle-journal{
      --journal-loot-height:180px;
      grid-template-rows:auto minmax(0,1fr) 7px var(--journal-loot-height) auto!important;
    }
    .global-battle-journal:has(.journal-loot-compact:not([open])){
      grid-template-rows:auto minmax(0,1fr) 7px auto auto!important;
    }
    .global-battle-journal #liveLog{min-height:0!important;}
    .global-battle-journal .battle-log-stream{
      height:100%!important;min-height:0!important;max-height:none!important;
      --battle-log-visible-rows:99!important;
    }
    .global-battle-journal .journal-resizer{
      height:7px;min-height:7px;margin:0 -2px;cursor:row-resize;position:relative;
      border-top:1px solid var(--line);border-bottom:1px solid var(--line);
      background:color-mix(in srgb,var(--panel) 78%,var(--line));touch-action:none;
    }
    .global-battle-journal .journal-resizer:hover,
    .global-battle-journal .journal-resizer.dragging{background:var(--line)}
    .global-battle-journal .journal-loot-compact[open]{height:100%;min-height:0;overflow:hidden;display:flex;flex-direction:column}
    .global-battle-journal .journal-loot-compact[open] .journal-loot-list{flex:1;min-height:0;max-height:none!important}
  `;
  document.head.appendChild(style);
  function applyHeight(){
    const journal=document.querySelector('.global-battle-journal');
    const height=globalThis.journalLootHeight+'px';
    if(journal&&journal.style.getPropertyValue('--journal-loot-height')!==height)journal.style.setProperty('--journal-loot-height',height);
  }
  const observer=new MutationObserver(applyHeight); observer.observe(document.getElementById('app'),{childList:true,subtree:true});
  applyHeight();
})();
