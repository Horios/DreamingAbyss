'use strict';
// 寶石 id 與執行期位置的對照（純函式）。位置 = (階級-1)×種類數 + 種類。
// 資料與存檔用 id（gem-attack-1）；執行期的 GEMS、state.gems 用位置。index 同時接受 id 與舊的數字字串。
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.EmberwildGemIds=api;})(globalThis,()=>{
  const KIND_IDS=['attack','speed','crit','life','guard'],TIERS=3,COUNT=KIND_IDS.length*TIERS;
  const idOf=i=>Number.isInteger(i)&&i>=0&&i<COUNT?'gem-'+KIND_IDS[i%KIND_IDS.length]+'-'+(Math.floor(i/KIND_IDS.length)+1):null;
  function index(k){
    if(typeof k==='number')return Number.isInteger(k)&&k>=0&&k<COUNT?k:-1;
    if(typeof k!=='string')return -1;
    if(/^\d+$/.test(k)){const n=Number(k);return n<COUNT?n:-1;}
    const m=/^gem-([a-z]+)-([1-9])$/.exec(k),kind=m?KIND_IDS.indexOf(m[1]):-1,tier=m?Number(m[2]):0;
    return kind>=0&&tier<=TIERS?(tier-1)*KIND_IDS.length+kind:-1;
  }
  const isId=k=>typeof k==='string'&&!/^\d+$/.test(k)&&index(k)>=0;
  return {KIND_IDS,TIERS,COUNT,idOf,index,isId,ids:()=>Array.from({length:COUNT},(_,i)=>idOf(i))};
});
