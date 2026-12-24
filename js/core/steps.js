'use strict';
/* 由多個系統共同完成的全域函式（存檔打包、讀檔、驗證……）的執行順序表。

   core 檔案定義函式本體並用 define 交給這裡；各系統用 wrap 登記自己的步驟：
     EmberwildSteps.wrap('packParty','wishing-lake',base=>function(){const out=base();out.wishingLake=…;return out;});
   base 是「排在前面的所有步驟＋本體」。ORDER 由內到外排列：越後面的越外層，
   呼叫 base 之前的程式越後面的先執行，呼叫 base 之後的程式越前面的先執行。

   新增步驟時，先在 ORDER 決定位置再登記；沒有列在表上的步驟會直接報錯。
   表上的名稱不可再用 `名稱=function` 覆寫（tests/steps.test.cjs 檢查）。 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.EmberwildSteps=api;})(globalThis,()=>{
 const ORDER={
  validateParty:[
   'battle-statistics','manual-boss','character-level-core','companions','shop-inventory','equipment-shop','team-runtime','companion-unlocks',
   'inventory-runtime','story-runtime','gear-inventory','offline-exploration','skill-system-runtime','wishing-lake','seconds-runtime',
   'online-idle-statistics','region-vouchers','level-removal','tutorial-runtime','drop-pacing','apply-guard','side-docks'],
  packParty:[
   'equipment-stat-source','battle-statistics','manual-boss','companions','progression-runtime','equipment-shop','timed-boost-runtime',
   'companion-tokens','team-runtime','companion-unlocks','published-runtime','inventory-runtime','story-runtime','offline-exploration',
   'skill-system-runtime','wishing-lake','battle-configuration','seconds-runtime','level-removal','tutorial-runtime','drop-pacing'],
  loadParty:[
   'equipment-stat-source','companions','timed-boost-runtime','companion-tokens','team-runtime','companion-unlocks','daily-commissions',
   'published-runtime','inventory-runtime','story-runtime','offline-exploration','skill-system-runtime','battle-summary','battle-effects','wishing-lake',
   'online-idle-statistics','level-removal','prologue-runtime','tutorial-runtime','loot-effects','enhancement-effects','inventory-overflow'],
  battleView:[
   'equipment-stat-source','ui-text-config','manual-boss','expedition-ui','expedition-layout','healing-potions','control-status-summon','team-builds',
   'character-avatars','battle-summary','battle-configuration','seconds-battle','town-hub'],
  validateBalanceConfig:[
   'equipment-stat-source','equipment-basic-element','ui-text-config','economy-salvage','turn-duration','support-debuff','equipment-identity',
   'numeric-compression-formula','character-level-core','class-growth','control-status-summon','status-maker','status-targets','starter-pack',
   'text-rarity-runtime','companions','shop-inventory','skill-effect-runtime','companion-tokens','team-runtime','companion-skill-runtime',
   'quest-design-settings','published-runtime','navigation-tree','inventory-icons-runtime','monster-design-runtime','story-runtime',
   'skill-system-runtime','wishing-lake','seconds-runtime','text-overrides','tutorial-runtime','drop-rework','apply-guard-speed','apply-guard-once',
   'export-finalize'],
  applyBalanceConfig:[
   'core-descriptions','core-settings','core-required-levels','equipment-stat-source','ui-text-config','economy-salvage','turn-duration',
   'support-debuff','equipment-identity','numeric-compression-formula','character-level-core','class-growth','control-status-summon','status-maker',
   'status-targets','shared-skill-runtime','starter-pack','text-rarity-runtime','companions','shop-inventory','skill-effect-runtime','companion-tokens',
   'team-runtime','companion-skill-runtime','companion-unlocks','published-runtime','navigation-tree','inventory-icons-runtime','inventory-runtime',
   'story-runtime','skill-system-runtime','wishing-lake','seconds-runtime','visual-colors','text-overrides','tutorial-runtime','drop-rework',
   'apply-guard-speed','apply-guard-rollback','apply-guard-once'],
  exportableBalance:[
   'core-descriptions','core-settings','equipment-stat-source','monster-drop-tables','ui-text-config','economy-salvage','dynamic-world','manual-boss',
   'turn-duration','healing-potions','support-debuff','equipment-identity','numeric-compression-formula','character-level-core','class-growth',
   'control-status-summon','status-maker','status-targets','shared-skill-runtime','starter-pack','text-rarity-runtime','companions','shop-inventory',
   'timed-boost-runtime','skill-effect-runtime','companion-tokens','team-runtime','published-runtime','navigation-tree','inventory-icons-runtime',
   'story-runtime','skill-system-runtime','wishing-lake','seconds-runtime','visual-colors','text-overrides','tutorial-runtime','export-finalize'],
  render:[
   'equipment-stat-source','battle-statistics','ui-text-config','expedition-ui','title-screen','interaction-guard','text-rarity-runtime','companions',
   'team-builds','utility-navigation','mobile-layout','battle-summary','battle-effects','battle-configuration','prologue-runtime','chapter-runtime',
   'quest-lesson-runtime','tutorial-runtime','bestiary','loot-effects','enhance-window','enhancement-effects','town-hub','responsive-shell','side-docks',
   'page-trail']
 };
 function create(order){
  const chains=new Map();
  const chain=name=>{const c=chains.get(name);if(!c)throw Error('尚未定義的步驟函式：'+name);return c;};
  const rebuild=c=>{c.run=c.body;for(const step of c.steps){step.base=c.run;c.run=step.make(c.run);}};
  return {
   ORDER:order,
   /** 登記函式本體，回傳固定不變的入口函式。 */
   define(name,body){
    if(!order[name])throw Error('步驟順序表沒有 '+name);
    if(chains.has(name))throw Error('步驟函式重複定義：'+name);
    const c={body,steps:[],run:body};chains.set(name,c);
    return function(...args){return c.run.apply(this,args);};
   },
   /** 登記一個步驟；登記的先後不影響順序，順序只看 ORDER。 */
   wrap(name,id,make){
    const c=chain(name),at=order[name].indexOf(id);
    if(at<0)throw Error('步驟順序表的 '+name+' 沒有 '+id);
    if(c.steps.some(s=>s.id===id))throw Error('步驟重複登記：'+name+'／'+id);
    c.steps.push({id,at,make});c.steps.sort((a,b)=>a.at-b.at);rebuild(c);
   },
   /** 某一步驟以下的版本（不含該步驟與更外層），給需要自己這層之前結果的程式使用。 */
   below(name,id){const step=chain(name).steps.find(s=>s.id===id);if(!step)throw Error('步驟尚未登記：'+name+'／'+id);return step.base;},
   /** 目前已登記的步驟（由內到外），除錯用。 */
   list:name=>chain(name).steps.map(s=>s.id)
  };
 }
 return {...create(ORDER),create};
});
