/* Legacy pending loot is folded into the existing bag before save validation.
   Work on a copy: a failed validation/save leaves the original save intact. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.EmberwildGearInventory=api;})(globalThis,()=>{
  const SAVE_LIMIT=100000;
  const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
  function prepareSave(raw){
    if(!raw||raw.pendingGearLoot===undefined)return raw;
    if(!Array.isArray(raw.pendingGearLoot)||raw.pendingGearLoot.length>SAVE_LIMIT)throw Error('舊待領裝備資料無效，原始存檔已保留');
    const data=JSON.parse(JSON.stringify(raw)),members=data.version===3?data.members:[data];
    if(!Array.isArray(members)||!members.length||!members.every(h=>Array.isArray(h.bag)))throw Error('舊待領裝備無法轉入背包，原始存檔已保留');
    const seen=new Map();
    for(const h of members)for(const g of h.bag)seen.set(g?.id,g);
    for(const g of data.pendingGearLoot){
      if(!g||typeof g.id!=='string')throw Error('舊待領裝備 ID 無效，原始存檔已保留');
      const existing=seen.get(g.id);
      if(existing){if(JSON.stringify(canonical(existing))!==JSON.stringify(canonical(g)))throw Error('舊待領裝備 ID 衝突，原始存檔已保留');continue;}
      members[0].bag.push(g);seen.set(g.id,g);
    }
    if(seen.size>SAVE_LIMIT)throw Error('裝備資料超出可保存範圍，原始存檔已保留');
    delete data.pendingGearLoot;
    return data;
  }
  // One press sells or salvages common gear. 稀有 (rank 2) and above, and anything already enhanced, asks first.
  const CONFIRM_RANK=2;
  function needsDisposeConfirm({rank=0,plus=0}={}){return Number(rank)>=CONFIRM_RANK||Number(plus)>0;}
  // Quick sale: one rule at a time, by rarity (maxRank and below) or by level (below belowLevel).
  // Gear that asks before a single sale (稀有 and above, or enhanced) never joins.
  function quickSaleMatch({rank=0,plus=0,level=1}={},{maxRank,belowLevel}={}){
    if(needsDisposeConfirm({rank,plus}))return false;
    if(Number.isFinite(maxRank))return rank<=maxRank;
    return Number.isFinite(belowLevel)&&level<belowLevel;
  }
  return {SAVE_LIMIT,prepareSave,needsDisposeConfirm,quickSaleMatch};
});
