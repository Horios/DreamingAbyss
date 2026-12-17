'use strict';
// BOSS 裝備家族（純函式）：每個家族有 id 與名稱。資料與存檔用家族 id，執行期用位置（g.boss、地圖 family）。
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.EmberwildBossFamilies=api;})(globalThis,()=>{
  const FAMILIES=Object.freeze([
    {id:'ancient-oath',name:'古木誓約'},{id:'vein-resonance',name:'礦脈共鳴'},{id:'dusk-hex',name:'暮沼咒印'},
    {id:'frost-vow',name:'永凍之誓'},{id:'molten-will',name:'熔核意志'},{id:'star-legacy',name:'隕星遺產'}].map(Object.freeze));
  const IDS=FAMILIES.map(f=>f.id);
  const index=v=>typeof v==='number'?(Number.isInteger(v)&&v>=0&&v<IDS.length?v:-1):typeof v==='string'?(/^\d+$/.test(v)?index(Number(v)):IDS.indexOf(v)):-1;
  const idOf=i=>IDS[index(i)]??null;
  const arr=v=>Array.isArray(v)?v:[];
  // 資料裡的家族引用：地圖 family、專屬強化對應 boss:<家族>、BOSS 詞綴設定的 family 與 id 的家族尾碼（legacy_low_<家族>）。
  function convert(doc,toId){
    if(!doc||typeof doc!=='object')return doc;
    const one=v=>toId?(Number.isInteger(v)?idOf(v)??v:v):(typeof v==='string'&&IDS.includes(v)?IDS.indexOf(v):v); // index-ok: 家族 id 與位置互轉
    for(const m of arr(doc.balanceSettings?.maps?.catalog))if(m&&'family' in m)m.family=one(m.family);
    for(const b of arr(doc.balanceSettings?.equipment?.exclusiveEnhance?.bindings)){const k=/^boss:(.+)$/.exec(b?.equipment||'');if(k){const v=one(/^\d+$/.test(k[1])?Number(k[1]):k[1]);b.equipment='boss:'+v;}}
    for(const p of arr(doc.equipmentPowerSystem?.bossAffixes))if(p&&'family' in p)p.family=one(p.family);
    for(const p of arr(doc.equipmentPowerSystem?.bossAffixes)){const k=/^(.+_)([^_]+)$/.exec(p?.id||'');if(k){const v=one(/^\d+$/.test(k[2])?Number(k[2]):k[2]);p.id=k[1]+v;}}
    return doc;
  }
  return {FAMILIES,IDS,index,idOf,toRuntime:d=>convert(d,false),toData:d=>convert(d,true)};
});
