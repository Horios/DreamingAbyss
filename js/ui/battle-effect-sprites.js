/* 技能的逐格特效：只有「主目標」的頭像會播放，大小與頭像相同；其他目標沿用原本的 SVG 圖形。
   圖片由 tools/battle-sprites/bake.cjs 產生，單列排放。純資料與純函式，不讀寫戰鬥狀態。 */
(()=>{
 'use strict';
 const SHEET=Object.freeze({cell:128,frames:16});
 // ms：1 倍速的播放時間。skills：使用這張圖的技能 id。types：沒有技能來源時依事件種類套用（例如陷阱觸發的冰凍）。
 const SPRITES=Object.freeze({
  fx_heavy_strike:{ms:900,skills:['warrior-heavy-strike']},
  fx_slash:{ms:520,skills:['tutorial_echo']},
  fx_arrow_rain:{ms:1050,skills:['archer-arrow-rain']},
  fx_earth_tremor:{ms:1050,skills:['boss-earth-tremor']},
  fx_vine:{ms:1100,skills:['living-core-renewal']},
  fx_ice_shatter:{ms:1100,types:['freeze']}
 });
 const DAMAGE_TYPES=new Set(['slash','ranged','impact','fire','ice','lightning','wind','light','shadow','magic']);
 const bySkill=new Map(),byType=new Map();
 for(const [id,s] of Object.entries(SPRITES)){for(const k of s.skills||[])bySkill.set(k,id);for(const k of s.types||[])byType.set(k,id);}
 function resolve({type,skillId,actionKind,periodic}={}){
  if(periodic)return null;
  if(byType.has(type))return byType.get(type);
  return DAMAGE_TYPES.has(type)&&actionKind!=='basic'&&bySkill.get(skillId)||null;
 }
 // 一次行動只有第一個被命中的單位是主目標；同一目標連續命中仍算主目標。
 function claim(claimed,group,sprite,target){
  const key=group+'|'+sprite;
  if(!claimed.has(key))claimed.set(key,String(target));
  return claimed.get(key)===String(target);
 }
 const url=id=>'data/art/effects/'+id+'.webp';
 // 用到才下載；下載完成前回傳 null，由原本的 SVG 圖形代替。
 const images=new Map();
 function ready(id){
  if(!SPRITES[id]||typeof Image!=='function')return null;
  let row=images.get(id);
  if(!row){row={done:false};images.set(id,row);const image=new Image();image.onload=()=>{row.done=true;};image.onerror=()=>{images.delete(id);};image.src=url(id);row.image=image;}
  return row.done?{url:url(id),ms:SPRITES[id].ms}:null;
 }
 // 遭遇敵人時先載入隊伍已裝備技能的圖，第一次施放就能播放。
 function preload(skillIds){for(const k of skillIds)if(bySkill.has(k))ready(bySkill.get(k));}
 const api=Object.freeze({SHEET,SPRITES,resolve,claim,url,ready,preload});
 globalThis.EmberwildBattleEffectSprites=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
})();
