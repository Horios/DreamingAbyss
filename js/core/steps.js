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
   'online-idle-statistics','level-removal','prologue-runtime','tutorial-runtime','loot-effects','enhancement-effects','inventory-overflow']
 };
 function create(order){
  const chains=new Map();
  const chain=name=>{const c=chains.get(name);if(!c)throw Error('尚未定義的步驟函式：'+name);return c;};
  const rebuild=c=>{c.run=c.steps.reduce((base,step)=>step.make(base),c.body);};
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
   /** 目前已登記的步驟（由內到外），除錯用。 */
   list:name=>chain(name).steps.map(s=>s.id)
  };
 }
 return {...create(ORDER),create};
});
