/* 最後載入：匯出的平衡檔中，怪物只用 mapId 指向地圖。
   執行期設定會在正規化時補上 mapIndex 供地圖陣列查找，有些模組匯出前會重新正規化，這裡統一移除。 */
(function installExportFinalize(){
  const base=exportableBalance;
  exportableBalance=function(...args){
    const out=base.apply(this,args),maps=out?.balanceSettings?.maps?.catalog||[],cat=out?.balanceSettings?.monsters?.catalog;
    if(Array.isArray(cat))out.balanceSettings.monsters.catalog=cat.map(m=>{
      if(!m||typeof m!=='object'||!('mapIndex' in m))return m;
      const row={};for(const [k,v] of Object.entries(m)){if(k==='mapIndex'){if(m.mapId===undefined)row.mapId=maps[v]?.id;continue;}row[k]=v;}return row;
    });
    // 職業引用匯出為職業 id。
    (globalThis.EmberwildClassRefs?.toData??(x=>x))(out);
    return out;
  };
})();
