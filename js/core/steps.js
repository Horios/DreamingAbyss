'use strict';
/* 由多個系統共同完成的全域函式（存檔打包、讀檔、能力計算、重繪……）。

   函式本體照一般寫法宣告；其他系統要在同一個函式加上自己的工作時，用 wrap 登記一個步驟：
     EmberwildSteps.wrap('packParty','wishing-lake',base=>function(){const out=base();out.wishingLake=…;return out;});
   base 是「排在前面的所有步驟＋本體」。同一個函式有兩個以上步驟時，順序寫在 step-order.js。
   名稱可以是 'EmberwildBattleSummary.sync' 這種命名空間方法。

   不可用 `名稱=function` 直接改寫別的檔案的函式（tests/steps.test.cjs 檢查）。
   只在一段同步程式期間換掉函式時用 during。 */
(function(root,factory){const create=factory();if(typeof module==='object'&&module.exports)module.exports={create,ORDER:require('./step-order.js')};else root.EmberwildSteps=create(root.EMBERWILD_STEP_ORDER,root);})(globalThis,()=>{
 return function create(order,host){
  const chains=new Map();
  const locate=name=>{const path=name.split('.'),key=path.pop();return {owner:path.reduce((o,k)=>o?.[k],host),key};};
  // 第一次用到時接手原本的函式，並換成固定不變的入口。
  const chain=name=>{
   let c=chains.get(name);if(c)return c;
   const {owner,key}=locate(name),body=owner?.[key];
   if(typeof body!=='function')throw Error('找不到要登記步驟的函式：'+name);
   c={body,steps:[],run:body};chains.set(name,c);
   owner[key]=function(...args){return c.run.apply(this,args);};
   return c;
  };
  return {
   ORDER:order,
   /** 登記一個步驟；登記的先後不影響順序，順序只看 step-order.js。 */
   wrap(name,id,make){
    const c=chain(name),ids=order[name],at=ids?ids.indexOf(id):0;
    if(c.steps.some(s=>s.id===id))throw Error('步驟重複登記：'+name+'／'+id);
    if(at<0||!ids&&c.steps.length)throw Error('請先在 step-order.js 決定 '+name+' 的步驟順序：'+id);
    c.steps.push({id,at,make});c.steps.sort((a,b)=>a.at-b.at);
    c.run=c.body;for(const step of c.steps){step.base=c.run;c.run=step.make(c.run);}
   },
   /** 某一步驟以下的版本（不含該步驟與更外層），給需要自己這層之前結果的程式使用。 */
   below(name,id){const step=chain(name).steps.find(s=>s.id===id);if(!step)throw Error('步驟尚未登記：'+name+'／'+id);return step.base;},
   /** 執行 work 期間暫時換掉函式，結束後還原。replacements 為 {名稱: 原函式=>新函式}；work 必須是同步程式。 */
   during(replacements,work){
    const saved=Object.entries(replacements).map(([name,make])=>{const {owner,key}=locate(name);return {owner,key,fn:owner[key],make};});
    try{for(const x of saved)x.owner[x.key]=x.make(x.fn);return work();}
    finally{for(const x of saved)x.owner[x.key]=x.fn;}
   },
   /** 目前已登記的步驟（由內到外），除錯用。 */
   list:name=>chain(name).steps.map(s=>s.id),
   names:()=>[...chains.keys()]
  };
 };
});
