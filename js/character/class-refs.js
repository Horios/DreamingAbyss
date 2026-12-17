'use strict';
// 平衡資料裡的職業引用（純函式）。資料用職業 id（warrior），執行期用 CLASSES 的位置。
// toRuntime：id → 位置（載入時）；toData：位置 → id（匯出時）。兩者都可重複呼叫。
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.EmberwildClassRefs=api;})(globalThis,()=>{
  const arr=v=>Array.isArray(v)?v:[];
  function classIds(doc){
    const fromDoc=arr(doc?.classes).map(c=>c?.id);
    if(fromDoc.length&&fromDoc.every(id=>typeof id==='string'))return fromDoc;
    const live=typeof CLASSES!=='undefined'?CLASSES.map(c=>c?.id):[];
    return live.length&&live.every(id=>typeof id==='string')?live:null;
  }
  // 每個欄位：取得物件清單與欄位名稱；欄位值可以是單一職業或職業陣列。
  function sites(doc){
    const out=[];
    for(const c of arr(doc?.companions))out.push([c,'job']);
    for(const st of arr(doc?.shopSettings?.equipmentStages))for(const e of arr(st?.entries))out.push([e,'job']);
    for(const r of arr(doc?.skillSystem?.classRules))out.push([r,'job']);
    for(const d of arr(doc?.skillSystem?.definitions)){if(d?.adapter)out.push([d.adapter,'job']);for(const a of arr(d?.adapters))out.push([a,'job']);out.push([d,'jobs']);}
    for(const c of arr(doc?.balanceSettings?.combat?.seconds?.classes))out.push([c,'job']);
    for(const q of arr(doc?.story?.quests))for(const s of arr(q?.stages))for(const o of arr(s?.prologue?.options))out.push([o,'job']);
    for(const job of arr(doc?.equipmentForms))for(const slot of arr(job))for(const f of arr(slot))out.push([f,'wearableJobs']);
    return out.filter(([o,k])=>o&&typeof o==='object'&&k in o);
  }
  function convert(doc,toId){
    const ids=classIds(doc);if(!doc||typeof doc!=='object'||!ids)return doc;
    const one=v=>toId?(Number.isInteger(v)&&ids[v]?ids[v]:v):(typeof v==='string'&&ids.includes(v)?ids.indexOf(v):v); // index-ok: 職業 id 與執行期位置互轉
    for(const [o,k] of sites(doc))o[k]=Array.isArray(o[k])?o[k].map(one):o[k]===null?null:one(o[k]);
    return doc;
  }
  // 同一個載入／匯出邊界也轉換 BOSS 裝備家族。
  const families=()=>typeof globalThis.EmberwildBossFamilies==='object'?globalThis.EmberwildBossFamilies:(typeof require==='function'?require('../equipment/boss-families.js'):null);
  return {toRuntime:doc=>{convert(doc,false);families()?.toRuntime(doc);return doc;},toData:doc=>{convert(doc,true);families()?.toData(doc);return doc;},classIds};
});
