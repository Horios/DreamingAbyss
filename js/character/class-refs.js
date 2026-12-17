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
  // 技能系統 adapter 的 index（核心／輔助技能在職業技能表內的位置）：資料不存，載入時依技能 id 推回。
  // 被動技能的 index 是技能自己的槽位編號，不指向任何表，保留。
  function skillTable(doc,kind,job){return kind==='core'?arr(doc?.classes?.[job]?.skills):kind==='support'?arr(doc?.supportSkills?.[job]):null;}
  function adapterIndex(doc,s,a){
    const list=skillTable(doc,a.kind,a.job);if(!list)return -1;
    return list.findIndex(k=>k&&(k.id===s.id||k.id===s.id+'-job-'+doc?.classes?.[a.job]?.id||k.sharedId===s.id)); // index-ok: 依技能 id 找出職業技能表位置
  }
  function convertAdapters(doc,toId){
    for(const s of arr(doc?.skillSystem?.definitions))for(const a of [s?.adapter,...arr(s?.adapters)]){
      if(!a||typeof a!=='object'||!['core','support'].includes(a.kind)||!Number.isInteger(a.job))continue;
      const i=adapterIndex(doc,s,a);
      if(toId){if(i>=0&&a.index===i)delete a.index;}
      else if(!Number.isInteger(a.index)&&i>=0)a.index=i;
    }
  }
  // 新手禮包的裝備：資料存外型 id（formId）；執行期補上外型在裝備表內的群組、部位、序號（group／slot／form）。
  function convertStarterPacks(doc,toId){
    const forms=arr(doc?.equipmentForms);
    for(const pack of arr(doc?.starterPacks))for(const e of arr(pack)){
      if(!e||typeof e!=='object')continue;
      if(toId){const id=forms[e.group]?.[e.slot]?.[e.form]?.id;if(id&&Number.isInteger(e.group)&&Number.isInteger(e.slot)&&Number.isInteger(e.form)){const rest={...e};delete rest.group;delete rest.slot;delete rest.form;delete rest.formId;for(const k of Object.keys(e))delete e[k];Object.assign(e,{formId:id},rest);}} // index-ok: 外型位置轉 id
      else if(typeof e.formId==='string'&&!Number.isInteger(e.form)){
        for(const [group,slots] of forms.entries())for(const [slot,list] of arr(slots).entries()){const form=arr(list).findIndex(f=>f?.id===e.formId);if(form>=0&&!Number.isInteger(e.form))Object.assign(e,{group,slot,form});}
      }
    }
  }
  // 依職業分組的表：資料以職業 id 為 key（{warrior: [...]}），執行期是依 classes 順序排列的陣列。
  // equipmentForms 另有共用群組，key 為 shared，執行期排在所有職業之後。
  const CLASS_TABLES=['supportSkills','starterPacks','starterPackItems'],SHARED='shared';
  // 巢狀位置的依職業表：[父物件取法, 欄位名]。
  const NESTED_TABLES=[[d=>d?.balanceSettings?.progression?.characterLevel,'classBonus']];
  function tablesToArrays(doc){
    const ids=classIds(doc);if(!ids)return;
    for(const k of CLASS_TABLES){const t=doc?.[k];if(t&&typeof t==='object'&&!Array.isArray(t))doc[k]=ids.map(id=>t[id]??[]);}
    for(const [parent,k] of NESTED_TABLES){const o=parent(doc),t=o?.[k];if(t&&typeof t==='object'&&!Array.isArray(t))o[k]=ids.map(id=>t[id]??{});}
    const f=doc?.equipmentForms;if(f&&typeof f==='object'&&!Array.isArray(f))doc.equipmentForms=[...ids.map(id=>f[id]??[[],[],[],[]]),f[SHARED]??[[],[],[],[]]];
  }
  function tablesToObjects(doc){
    const ids=classIds(doc);if(!ids)return;
    for(const k of CLASS_TABLES){const t=doc?.[k];if(Array.isArray(t)&&t.length===ids.length)doc[k]=Object.fromEntries(ids.map((id,i)=>[id,t[i]]));} // index-ok: 執行期陣列轉以職業 id 為 key
    for(const [parent,k] of NESTED_TABLES){const o=parent(doc),t=o?.[k];if(Array.isArray(t)&&t.length===ids.length)o[k]=Object.fromEntries(ids.map((id,i)=>[id,t[i]]));} // index-ok: 同上
    const f=doc?.equipmentForms;if(Array.isArray(f)&&f.length===ids.length+1)doc.equipmentForms={...Object.fromEntries(ids.map((id,i)=>[id,f[i]])),[SHARED]:f[ids.length]}; // index-ok: 同上
  }
  // 純模型拿到匯出格式（物件表、職業 id）時，轉成執行期格式的副本；已是執行期格式則原樣回傳。
  function runtimeView(doc){
    if(!doc||typeof doc!=='object')return doc;
    const isData=[...CLASS_TABLES,'equipmentForms'].some(k=>doc[k]&&typeof doc[k]==='object'&&!Array.isArray(doc[k]))||NESTED_TABLES.some(([parent,k])=>{const t=parent(doc)?.[k];return t&&typeof t==='object'&&!Array.isArray(t);});
    if(!isData)return doc;
    return api.toRuntime(JSON.parse(JSON.stringify(doc))); // 不快取：平衡編輯器會原地修改草稿
  }
  // 同一個載入／匯出邊界也轉換 BOSS 裝備家族。
  const families=()=>typeof globalThis.EmberwildBossFamilies==='object'?globalThis.EmberwildBossFamilies:(typeof require==='function'?require('../equipment/boss-families.js'):null);
  const api={toRuntime:doc=>{tablesToArrays(doc);convert(doc,false);convertAdapters(doc,false);convertStarterPacks(doc,false);families()?.toRuntime(doc);return doc;},toData:doc=>{convertAdapters(doc,true);convertStarterPacks(doc,true);convert(doc,true);families()?.toData(doc);tablesToObjects(doc);return doc;},classIds,runtimeView,SHARED};
  return api;
});
