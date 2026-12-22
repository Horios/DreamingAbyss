/* Shared material-yield calibration. Samples defeated monsters, never encounter count. */
(function(root){
 const maps=d=>d.balanceSettings.maps.catalog,monsters=d=>{const list=d.balanceSettings.maps.catalog;return d.balanceSettings.monsters.catalog.map(m=>typeof m.mapId==='string'&&m.mapIndex===undefined?{...m,mapIndex:list.findIndex(x=>x.id===m.mapId)}:m);};
 const weight=m=>Math.max(.0001,Number(m.spawnWeight)||1);
 function killMix(d,mi){
  const m=maps(d)[mi],cat=monsters(d).filter(x=>x.mapIndex===mi&&x.enabled!==false);
  const roaming=cat.filter(x=>['normal','elite'].includes(x.kind)),elites=roaming.filter(x=>x.kind==='normal'&&x.eliteEnabled!==false),p=m.eliteEnabled&&elites.length?m.eliteChance:0,total=roaming.reduce((s,x)=>s+weight(x),0),et=elites.reduce((s,x)=>s+weight(x),0);
  return [...roaming.map(x=>({id:x.id,kind:x.kind,share:(1-p)*weight(x)/total})),...elites.map(x=>({id:x.id,kind:'elite',share:p*weight(x)/et}))].filter(x=>x.share>0);
 }
 function expected(d,mi,{mode=0,killsPerHour=720}={}){
  const rules=d.balanceSettings.drops.entries,out={dust:0,ore:0,ether:0},mix=killMix(d,mi);
  for(const x of mix)for(const r of rules){if(r.enabled===false||!r.sources.includes(x.id)||!r.kinds.includes(x.kind))continue;const k=r.type==='ore'?'ore':r.type==='material'&&r.key==='粉塵'?'dust':r.type==='material'&&r.key==='以太鍛鐵'?'ether':null;if(!k)continue;if(!r.independent)throw Error('素材預估需使用獨立掉落：'+r.id);out[k]+=killsPerHour*x.share*r.chanceByDifficulty[mode]*(r.quantityMin+r.quantityMax)/2;}
  return {...out,eliteShare:mix.filter(x=>x.kind==='elite').reduce((s,x)=>s+x.share,0)};
 }
 const api={killMix,expected};root.EmberwildMaterialEconomy=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis==='object'?globalThis:this);
