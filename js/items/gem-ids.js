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
  const kindOf=i=>KIND_IDS[index(i)%KIND_IDS.length];
  // 寶石的實際加成取自 skillSystem.gems（以種類 id 對應），文字說明由同一份數值產生。
  const STAT_NAMES={atk:'攻擊',hp:'生命',def:'防禦',speedPct:'速度',crit:'暴擊率'};
  function statOf(gems,i){
    const base=index(i)<0?null:(gems||[]).find(g=>g.kind===kindOf(i))?.base;if(!base)return null;
    return {stat:base.stat,unit:base.unit,value:base.values[Math.floor(index(i)/KIND_IDS.length)]||0};
  }
  function describe(gems,i){
    const g=statOf(gems,i);if(!g)return '';
    return (STAT_NAMES[g.stat]||g.stat)+' +'+(g.unit==='ratio'?Math.round(g.value*10000)/100+'%':g.unit==='percent'?g.value+'%':g.value);
  }
  // 隨機寶石：五種 1 階寶石等機率。
  const randomKind=(rng=Math.random)=>Math.min(KIND_IDS.length-1,Math.floor(rng()*KIND_IDS.length));
  const isId=k=>typeof k==='string'&&!/^\d+$/.test(k)&&index(k)>=0;
  return {KIND_IDS,TIERS,COUNT,idOf,index,isId,kindOf,statOf,describe,randomKind,ids:()=>Array.from({length:COUNT},(_,i)=>idOf(i))};
});
