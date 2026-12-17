/* Reusable visual effect templates for class basic attacks and skill casts.
   Pure presentation data and pure resolvers: never mutates combat state or RNG. */
(()=>{
 'use strict';
 const hexToRgb=hex=>{
  const clean=String(hex||'').replace('#','');
  if(clean.length!==6)return '255,121,111';
  return [0,2,4].map(i=>parseInt(clean.slice(i,i+2),16)).join(',');
 };
 const tone=(color,accent)=>Object.freeze({color,rgb:hexToRgb(color),accent:accent||color,accentRgb:hexToRgb(accent||color)});

 // Semantic category fallbacks (used by persistent layers and neutral status events).
 const CATEGORY_PALETTES=Object.freeze({
  damage:tone('#ff796f','#8a94a3'),
  buff:tone('#f4d58b','#d99a2b'),
  shield:tone('#8fbaff','#4f7fe0'),
  recovery:tone('#87efad','#2fb866'),
  debuff:tone('#c3d34f','#8fa12a')
 });

 // Crowd-control (trap / freeze / polymorph) uses its own pink so it is not confused with shadow purple.
 const CONTROL_PALETTE=tone('#ff7ac8','#d9459c');

 // Element palettes shared by Mage basic attacks and elemental skills.
 const ELEMENT_PALETTES=Object.freeze({
  physical:tone('#ff796f','#8a94a3'),
  fire:tone('#ff6a3d','#ffd166'),
  ice:tone('#5cc8ff','#2a7fd4'),
  lightning:tone('#ffd94a','#c5a3ff'),
  wind:tone('#48e0b8','#1a9c7e'),
  light:tone('#f7cf52','#d9901c'),
  shadow:tone('#b980ff','#7a3fd0'),
  arcane:tone('#8b80ff','#5246d6')
 });

 // Class signature visual themes:
 // 0 戰士: 紅、灰 | 1 法師: 依元素著色 | 2 弓箭手: 鮮綠色 | 3 牧師: 金色聖光
 const CLASS_PALETTES=Object.freeze({
  0:tone('#ff796f','#8a94a3'),
  1:ELEMENT_PALETTES.arcane,
  2:tone('#39e56d','#1e9e45'),
  3:tone('#f7cf52','#d9901c')
 });

 function normalizeElement(element){
  if(!element)return null;
  const key=String(element).toLowerCase();
  if(key==='thunder')return 'lightning';
  return Object.prototype.hasOwnProperty.call(ELEMENT_PALETTES,key)?key:null;
 }

 function elementPalette(element,fallback='arcane'){
  const key=normalizeElement(element);
  return ELEMENT_PALETTES[key]||ELEMENT_PALETTES[fallback]||CATEGORY_PALETTES.damage;
 }

 function classPalette(job,element){
  if(job===0){
   const el=normalizeElement(element);
   if(el&&el!=='physical')return tone(ELEMENT_PALETTES[el].color,CLASS_PALETTES[0].accent);
   return CLASS_PALETTES[0];
  }
  if(job===1){
   const el=normalizeElement(element);
   return elementPalette(el&&el!=='physical'?el:'arcane','arcane');
  }
  if(job===2){
   const el=normalizeElement(element);
   if(el&&el!=='physical'&&el!=='wind')return tone(CLASS_PALETTES[2].color,ELEMENT_PALETTES[el].accent);
   return CLASS_PALETTES[2];
  }
  if(job===3){
   const el=normalizeElement(element);
   if(el==='shadow')return ELEMENT_PALETTES.shadow;
   return CLASS_PALETTES[3];
  }
  return elementPalette(element,'physical');
 }

 // Shared 64x64 luminous SVG glyph artwork (consistent stroke-width/caps/glow language).
 // Shared 64x64 single-color glyph artwork: main shape only, no decorative accent lines.
 const ELEMENT_ART=Object.freeze({
  fire:{
   basic:'<g transform="translate(0.5 2)"><path d="M32 6C42 23 52 25 48 43C44 57 19 59 15 43C10 29 25 28 25 16L32 27Z" fill="currentColor" fill-opacity=".4" stroke="currentColor" stroke-width="2"/><path d="M32 30Q44 45 31 53Q20 46 32 30Z" fill="currentColor" fill-opacity=".9" stroke="currentColor" stroke-width="1.4"/></g>',
   blast:'<g transform="translate(0 2)"><path d="M32 3C45 21 57 26 52 46C47 61 17 61 12 46C7 27 22 24 23 11L32 24Z" fill="currentColor" fill-opacity=".4" stroke="currentColor" stroke-width="2"/><path d="M32 26Q48 45 32 55Q16 45 32 26Z" fill="currentColor" fill-opacity=".9" stroke="currentColor" stroke-width="1.4"/></g>'
  },
  ice:{
   basic:'<path d="M32 5L43 24L32 58L21 24Z" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="2"/><path d="M32 13L38 25L32 47L26 25Z" fill="currentColor" fill-opacity=".8" stroke="currentColor" stroke-width="1.2"/>',
   blast:'<path d="M32 6V58M9 19L55 45M55 19L9 45" stroke="currentColor" stroke-width="2.2"/><path d="M32 18L44 25V39L32 46L20 39V25Z" fill="currentColor" fill-opacity=".3" stroke="currentColor" stroke-width="1.8"/>'
  },
  lightning:{
   basic:'<g transform="translate(-1.5 0)"><path d="M41 4L16 33L32 30L22 60L51 23L34 26Z" fill="currentColor" fill-opacity=".5" stroke="currentColor" stroke-width="2"/></g>',
   blast:'<g transform="translate(-1 0)"><path d="M42 2L13 33L31 30L20 62L53 23L34 26Z" fill="currentColor" fill-opacity=".6" stroke="currentColor" stroke-width="2"/></g>'
  },
  wind:{
   basic:'<g transform="translate(0 3.5)"><path d="M8 20Q30 8 54 18" stroke="currentColor" stroke-width="2.4"/><path d="M6 32Q32 20 58 32" stroke="currentColor" stroke-width="2.4"/><path d="M10 44Q32 34 54 44" stroke="currentColor" stroke-width="2.4"/></g>',
   blast:'<g transform="translate(-2 -0.5)"><path d="M14 42Q8 20 30 12Q52 8 55 30Q57 50 35 53Q18 55 18 38Q18 24 33 24Q44 24 42 35" stroke="currentColor" stroke-width="2.6"/></g>'
  },
  light:{
   basic:'<path d="M32 6L37 27L58 32L37 37L32 58L27 37L6 32L27 27Z" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="2"/><path d="M32 14L35 29L50 32L35 35L32 50L29 35L14 32L29 29Z" fill="currentColor" fill-opacity=".9" stroke="currentColor" stroke-width="1.2"/>',
   blast:'<circle cx="32" cy="32" r="24" stroke="currentColor" stroke-width="2"/><path d="M32 6L37 27L58 32L37 37L32 58L27 37L6 32L27 27Z" fill="currentColor" fill-opacity=".4" stroke="currentColor" stroke-width="2"/>'
  },
  shadow:{
   basic:'<g transform="translate(1.5 0)"><path d="M44 12A22 22 0 1 0 48 50A17 17 0 1 1 44 12Z" fill="currentColor" fill-opacity=".45" stroke="currentColor" stroke-width="2"/></g>',
   blast:'<g transform="translate(1.5 0)"><path d="M44 8A25 25 0 1 0 49 54A19 19 0 1 1 44 8Z" fill="currentColor" fill-opacity=".55" stroke="currentColor" stroke-width="2"/></g>',
   trio:'<g transform="translate(1.5 0)"><path d="M44 12A22 22 0 1 0 48 50A17 17 0 1 1 44 12Z" fill="currentColor" fill-opacity=".45" stroke="currentColor" stroke-width="2"/></g>'
  },
  arcane:{
   basic:'<circle cx="32" cy="32" r="20" stroke="currentColor" stroke-width="2"/><path d="M32 6L37 27L58 32L37 37L32 58L27 37L6 32L27 27Z" fill="currentColor" fill-opacity=".3" stroke="currentColor" stroke-width="2"/><circle cx="32" cy="32" r="6" fill="currentColor" fill-opacity=".8" stroke="currentColor" stroke-width="1.5"/>',
   blast:'<circle cx="32" cy="32" r="25" stroke="currentColor" stroke-width="2"/><polygon points="32,7 54,45 10,45" fill="currentColor" fill-opacity=".15" stroke="currentColor" stroke-width="1.8"/><polygon points="32,57 54,19 10,19" fill="currentColor" fill-opacity=".15" stroke="currentColor" stroke-width="1.8"/>'
  }
 });

 // Basic attacks show a small group of three copies of the element's large blast shape.
 const trio=svg=>[[24,23,-18],[41,27,14],[29,41,-4]].map(([x,y,r])=>'<g transform="translate('+x+' '+y+') rotate('+r+') scale(.34) translate(-32 -32)">'+svg+'</g>').join('');

 const ELEMENT_GLYPH=Object.freeze({
  fire:'fx-flame',
  ice:'fx-shatter',
  lightning:'fx-electric',
  wind:'fx-gale',
  light:'fx-holy',
  shadow:'fx-void',
  arcane:'fx-arcane'
 });

 // Built-in universal skill & attack effect templates.
 const registry=new Map();

 function registerTemplate(id,spec){
  if(!id||typeof id!=='string'||!spec||typeof spec!=='object')throw TypeError('Invalid battle effect template');
  const normalized={
   id,
   name:spec.name||id,
   description:spec.description||'',
   defaultCategory:spec.defaultCategory||'damage',
   variants:Object.freeze([...(spec.variants||['basic'])]),
   projectile:spec.projectile||'none',
   motion:spec.motion||'fx-ring',
   glyph:spec.glyph||'fx-impact',
   palette:typeof spec.palette==='function'?spec.palette:()=>CATEGORY_PALETTES[spec.defaultCategory||'damage'],
   svg:typeof spec.svg==='function'?spec.svg:()=>'',
   castSvg:typeof spec.castSvg==='function'?spec.castSvg:null,
   attackSvg:typeof spec.attackSvg==='function'?spec.attackSvg:null
  };
  registry.set(id,Object.freeze(normalized));
  return normalized;
 }

 // 1. 斬擊技能模板（亦為戰士普攻基準：紅＋鋼鐵灰）
 registerTemplate('slash',{
  name:'斬擊技能',
  description:'戰士普通攻擊與近戰斬擊／重劈／橫掃技能模板，以紅色弧光與鋼鐵灰劍鋒呈現。',
  defaultCategory:'damage',
  variants:['basic','heavy','aoe'],
  projectile:'none',
  motion:'fx-ring',
  glyph:v=>v==='heavy'||v==='aoe'?'fx-slash-heavy':'fx-slash',
  palette:ctx=>classPalette(0,ctx?.element),
  svg:(variant)=>{
   if(variant==='aoe')return '<g transform="translate(0 -5)"><path d="M5 40Q32 6 59 36Q32 21 5 40Z" fill="currentColor" stroke="currentColor" stroke-width="2"/><path d="M12 52Q32 30 52 50Q32 40 12 52Z" fill="currentColor" fill-opacity=".55" stroke="currentColor" stroke-width="1.6"/></g>';
   if(variant==='heavy')return '<g transform="translate(0.5 1)"><path d="M8 50Q19 10 55 11Q31 21 8 50Z" fill="currentColor" stroke="currentColor" stroke-width="2"/><path d="M13 13Q36 22 54 51Q33 34 13 13Z" fill="currentColor" fill-opacity=".55" stroke="currentColor" stroke-width="1.6"/></g>';
   return '<g transform="translate(0 -1.5)"><path d="M9 52Q20 12 55 15Q30 23 9 52Z" fill="currentColor" stroke="currentColor" stroke-width="2"/></g>';
  },
  attackSvg:()=>'<path d="M12 50Q22 16 52 14Q30 24 12 50Z" fill="currentColor" fill-opacity=".6" stroke="currentColor" stroke-width="2"/>',
  castSvg:()=>'<path d="M12 50Q22 16 52 14Q30 24 12 50Z" fill="currentColor" fill-opacity=".5" stroke="currentColor" stroke-width="2"/><circle cx="32" cy="32" r="24" stroke="currentColor" stroke-width="1.4" stroke-dasharray="6 4"/>'
 });

 registerTemplate('arrow',{
  name:'箭矢技能',
  description:'弓箭手普通攻擊與穿刺／狙擊／連射／箭雨技能模板，以鮮綠色疾風箭矢與箭形彈道呈現。',
  defaultCategory:'damage',
  variants:['basic','snipe','multi'],
  projectile:'arrow',
  motion:'fx-ring',
  glyph:v=>v==='multi'?'fx-volley':'fx-pierce',
  palette:ctx=>classPalette(2,ctx?.element),
  svg:(variant)=>{
   if(variant==='multi')return '<g transform="translate(0.5 -2.5)"><path d="M6 42L38 14M14 52L46 24M22 60L54 32" stroke="currentColor" stroke-width="2.4"/><path d="M30 12L41 9L38 20Z" fill="currentColor" stroke="currentColor" stroke-width="1.4"/><path d="M38 22L49 19L46 30Z" fill="currentColor" stroke="currentColor" stroke-width="1.4"/><path d="M46 30L57 27L54 38Z" fill="currentColor" stroke="currentColor" stroke-width="1.4"/></g>';
   if(variant==='snipe')return '<circle cx="32" cy="32" r="22" stroke="currentColor" stroke-width="1.6"/><path d="M10 54L50 14" stroke="currentColor" stroke-width="2.8"/><path d="M38 12L54 10L52 26Z" fill="currentColor" stroke="currentColor" stroke-width="1.6"/>';
   return '<path d="M10 54L50 14" stroke="currentColor" stroke-width="2.6"/><path d="M38 12L54 10L52 26Z" fill="currentColor" stroke="currentColor" stroke-width="1.6"/>';
  },
  attackSvg:()=>'<g transform="translate(-2 0)"><path d="M18 11Q48 32 18 53" stroke="currentColor" stroke-width="2.6"/><path d="M12 32H52" stroke="currentColor" stroke-width="2.4"/><path d="M44 25L56 32L44 39Z" fill="currentColor" stroke="currentColor" stroke-width="1.4"/></g>',
  castSvg:()=>'<path d="M18 11Q48 32 18 53" stroke="currentColor" stroke-width="2.4"/><path d="M12 32H52" stroke="currentColor" stroke-width="2"/>'
 });

 // 3. 聖光技能模板（牧師普攻與神聖攻擊／審判／光牢技能：金色聖光）
 registerTemplate('holy',{
  name:'聖光技能',
  description:'牧師普通攻擊與聖光／審判／光牢技能模板，以金色聖光星芒與降臨光柱呈現。',
  defaultCategory:'damage',
  variants:['basic','smite','prison'],
  projectile:'holy',
  motion:'fx-ring',
  glyph:'fx-holy',
  palette:()=>CLASS_PALETTES[3],
  svg:(variant)=>{
   if(variant==='prison')return '<ellipse cx="32" cy="12" rx="20" ry="5" stroke="currentColor" stroke-width="2"/><ellipse cx="32" cy="52" rx="20" ry="5" stroke="currentColor" stroke-width="2"/><path d="M14 14V50M26 16V54M38 16V54M50 14V50" stroke="currentColor" stroke-width="2.2"/>';
   if(variant==='smite')return '<g transform="translate(0 1)"><path d="M24 4H40L37 58H27Z" fill="currentColor" fill-opacity=".25" stroke="currentColor" stroke-width="1.6"/><path d="M32 14L35 29L50 32L35 35L32 50L29 35L14 32L29 29Z" fill="currentColor" fill-opacity=".8" stroke="currentColor" stroke-width="1.6"/></g>';
   return trio(ELEMENT_ART.light.blast);
  },
  attackSvg:()=>'<path d="M32 6L37 27L58 32L37 37L32 58L27 37L6 32L27 27Z" fill="currentColor" fill-opacity=".3" stroke="currentColor" stroke-width="2"/>',
  castSvg:()=>'<circle cx="32" cy="32" r="24" stroke="currentColor" stroke-width="2"/><path d="M32 14L35 29L50 32L35 35L32 50L29 35L14 32L29 29Z" fill="currentColor" fill-opacity=".4" stroke="currentColor" stroke-width="1.6"/>'
 });

 // 4. 元素技能模板（法師普攻與所有火／冰／雷／風／光／暗／奧術元素技能）
 registerTemplate('elemental',{
  name:'元素技能',
  description:'法師普通攻擊與各類元素法術通用模板，依元素（火／冰／雷／風／光／暗／奧術）自動切換色盤、紋樣與動畫。',
  defaultCategory:'damage',
  variants:['basic','blast'],
  projectile:'orb',
  motion:'fx-ring',
  glyph:(_v,ctx)=>{
   const el=normalizeElement(ctx?.element);
   return ELEMENT_GLYPH[el&&el!=='physical'?el:'arcane']||'fx-arcane';
  },
  palette:ctx=>{
   const el=normalizeElement(ctx?.element);
   return elementPalette(el&&el!=='physical'?el:'arcane','arcane');
  },
  svg:(variant,ctx)=>{
   const el=normalizeElement(ctx?.element);
   const set=ELEMENT_ART[el&&el!=='physical'?el:'arcane']||ELEMENT_ART.arcane;
   return variant==='blast'?set.blast:trio(set.trio||set.blast);
  },
  attackSvg:(ctx)=>{const el=normalizeElement(ctx?.element);const set=ELEMENT_ART[el&&el!=='physical'?el:'arcane']||ELEMENT_ART.arcane;return trio(set.trio||set.blast);},
  castSvg:()=>'<circle cx="32" cy="32" r="24" stroke="currentColor" stroke-width="2"/><circle cx="32" cy="32" r="14" stroke="currentColor" stroke-width="1.6"/>'
 });

 // 5. 護盾技能模板
 registerTemplate('shield',{
  name:'護盾技能',
  description:'護盾、壁壘、冰霜護幕與神聖庇護等防禦技能模板，保留晶白護盾主色並融入元素／職業邊緣高光。',
  defaultCategory:'shield',
  variants:['basic','barrier'],
  projectile:'none',
  motion:'fx-ring',
  glyph:'fx-shield',
  palette:ctx=>{
   const el=normalizeElement(ctx?.element);
   if(el&&el!=='physical')return tone(CATEGORY_PALETTES.shield.color,ELEMENT_PALETTES[el].color);
   if(ctx?.job===0)return tone(CATEGORY_PALETTES.shield.color,CLASS_PALETTES[0].accent);
   if(ctx?.job===3)return tone(CATEGORY_PALETTES.shield.color,CLASS_PALETTES[3].color);
   return CATEGORY_PALETTES.shield;
  },
  svg:(variant)=>{
   if(variant==='barrier')return '<path d="M32 5L54 13V31Q53 49 32 59Q11 49 10 31V13Z" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="2.2"/><path d="M32 13L47 19V31Q46 44 32 51Q18 44 17 31V19Z" fill="currentColor" fill-opacity=".25" stroke="currentColor" stroke-width="1.6"/>';
   return '<path d="M32 5L54 13V31Q53 49 32 59Q11 49 10 31V13Z" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="2"/>';
  },
  castSvg:()=>'<path d="M32 5L54 13V31Q53 49 32 59Q11 49 10 31V13Z" fill="currentColor" fill-opacity=".15" stroke="currentColor" stroke-width="2"/>'
 });

 // 6. 重擊／衝擊技能模板
 registerTemplate('impact',{
  name:'重擊／衝擊技能',
  description:'物理重擊、震盪衝擊與嘲諷震波技能模板，以紅灰雙層震波表現打擊力道。',
  defaultCategory:'damage',
  variants:['basic','heavy'],
  projectile:'none',
  motion:'fx-ring',
  glyph:'fx-impact-heavy',
  palette:ctx=>classPalette(ctx?.job??0,ctx?.element),
  svg:(variant)=>{
   if(variant==='heavy')return '<path d="M32 4L39 21L58 16L44 31L58 47L39 42L32 60L25 42L6 47L20 31L6 16L25 21Z" fill="currentColor" fill-opacity=".45" stroke="currentColor" stroke-width="2"/>';
   return '<path d="M32 8L38 23L55 19L43 32L55 45L38 41L32 56L26 41L9 45L21 32L9 19L26 23Z" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="2"/>';
  }
 });

 // 嘲諷模板：漫畫發怒符號
 registerTemplate('taunt',{
  name:'嘲諷技能',
  description:'嘲諷與狂亂嘲諷等挑釁技能，以紅色漫畫發怒符號呈現。',
  defaultCategory:'debuff',
  variants:['basic'],
  projectile:'none',
  motion:'fx-ring',
  glyph:'fx-impact',
  palette:()=>CLASS_PALETTES[0],
  svg:()=>'<path d="M9 27Q27 27 27 9M37 9Q37 27 55 27M55 37Q37 37 37 55M27 55Q27 37 9 37" stroke="currentColor" stroke-width="5"/>'
 });

 // 7. 治療／恢復技能模板
 registerTemplate('heal',{
  name:'治療技能',
  description:'單體與群體治療、持續恢復、生命汲取與藥水恢復模板，牧師與光屬治療會融合金色聖光高光。',
  defaultCategory:'recovery',
  variants:['basic','aoe','regen','drain'],
  projectile:'none',
  motion:'fx-ring',
  glyph:v=>v==='regen'?'fx-pulse':'fx-rise',
  palette:ctx=>{
   if(ctx?.job===3||normalizeElement(ctx?.element)==='light')return tone(CATEGORY_PALETTES.recovery.color,CLASS_PALETTES[3].color);
   return CATEGORY_PALETTES.recovery;
  },
  svg:(variant)=>{
   if(variant==='aoe')return '<circle cx="32" cy="32" r="26" stroke="currentColor" stroke-width="2"/><path d="M27 15H37V27H49V37H37V49H27V37H15V27H27Z" fill="currentColor" stroke="currentColor" stroke-width="1.4"/>';
   return '<path d="M27 15H37V27H49V37H37V49H27V37H15V27H27Z" fill="currentColor" stroke="currentColor" stroke-width="1.4"/>';
  },
  castSvg:()=>'<circle cx="32" cy="32" r="24" stroke="currentColor" stroke-width="2"/><path d="M27 15H37V27H49V37H37V49H27V37H15V27H27Z" fill="currentColor" fill-opacity=".45" stroke="currentColor" stroke-width="1.4"/>'
 });

 // 8. 陷阱／控制技能模板
 registerTemplate('trap',{
  name:'陷阱／控制技能',
  description:'繩索陷阱、冰凍陷阱、變形術與各類控制技模板，依職業或元素切換捕縛與符文樣式。',
  defaultCategory:'debuff',
  variants:['basic','snare','freeze','polymorph'],
  projectile:'none',
  motion:'fx-ring',
  glyph:v=>v==='freeze'?'fx-shatter':'fx-contract',
  palette:()=>CONTROL_PALETTE,
  svg:(variant)=>{
   if(variant==='polymorph')return '<path d="M12 42Q4 23 23 14Q44 4 53 26Q61 48 39 53Q21 57 20 38Q19 22 35 24Q47 26 40 37Q36 43 31 37" stroke="currentColor" stroke-width="2.4"/>';
   if(variant==='freeze')return ELEMENT_ART.ice.blast;
   return '<circle cx="32" cy="32" r="22" stroke="currentColor" stroke-width="2"/><path d="M14 20L24 30L14 40M50 20L40 30L50 40" stroke="currentColor" stroke-width="2.2"/><circle cx="32" cy="32" r="5" fill="currentColor" fill-opacity="None" stroke="currentColor" stroke-width="2"/>';
  }
 });

 // 9. 增益／戰吼技能模板
 registerTemplate('buff',{
  name:'增益技能',
  description:'戰吼、守護誓言、奧術共鳴、鷹眼指引與光明祈願等隊伍增益技能模板。',
  defaultCategory:'buff',
  variants:['basic'],
  projectile:'none',
  motion:'fx-ring',
  glyph:'fx-rise',
  palette:()=>CATEGORY_PALETTES.buff,
  svg:()=>'<path d="M13 50V22M7 28L13 21L19 28M32 56V8M25 16L32 8L39 16M51 50V22M45 28L51 21L57 28" stroke="currentColor" stroke-width="2.4"/>'
 });

 // 10. 減益／削弱技能模板
 registerTemplate('debuff',{
  name:'減益技能',
  description:'破甲怒吼、獵手標記、時間凝滯與苦痛蔓延等減益削弱技能模板。',
  defaultCategory:'debuff',
  variants:['basic'],
  projectile:'none',
  motion:'fx-ring',
  glyph:'fx-sink',
  palette:()=>CATEGORY_PALETTES.debuff,
  svg:()=>'<path d="M10 14Q32 4 54 14M16 28Q32 20 48 28" stroke="currentColor" stroke-width="2.2"/><path d="M32 30V56M24 48L32 56L40 48" stroke="currentColor" stroke-width="2.6"/>'
 });

 // Auxiliary feedback glyphs (status/shield/evade/resist/cast).
 const FEEDBACK_SVG=Object.freeze({
  absorb:'<path d="M32 6A26 26 0 0 1 58 32A20 20 0 0 1 38 52A14 14 0 0 1 24 38A8 8 0 0 1 32 30A3 3 0 0 1 35 33" stroke-width="2.4"/><path d="M32 58A26 26 0 0 1 6 32A20 20 0 0 1 26 12A14 14 0 0 1 40 26" stroke-width="2.4"/>',
  break:'<g transform="translate(-0.5 1)"><path d="M22 8L28 23L12 21ZM39 7L53 19L36 24ZM8 34L24 30L18 51ZM39 31L57 39L45 55Z" fill="currentColor" fill-opacity=".6"/></g>',
  evade:'<path d="M10 18L22 32L10 46M26 18L38 32L26 46M42 18L54 32L42 46" stroke-width="3"/>',
  resist:'<path d="M32 5L53 13V32Q50 48 32 58Q14 48 11 32V13Z"/>',
  cast:'<circle cx="32" cy="32" r="24"/>'
 });

 function resolveSkillTemplate(ctx={}){
  const explicit=ctx.fxTemplate||ctx.template||ctx.skill?.fxTemplate||ctx.skill?.meta?.fxTemplate;
  const el=normalizeElement(ctx.element);
  const job=Number.isInteger(ctx.job)?ctx.job:Number.isInteger(ctx.source?.job)?ctx.source.job:null;
  const name=String(ctx.skillName||ctx.skill?.name||ctx.skill?.[0]||'');
  const effect=String(ctx.effect||ctx.skill?.effect||ctx.skill?.kind||ctx.skill?.[5]||'');
  const target=String(ctx.targetMode||ctx.skill?.target||ctx.skill?.meta?.target||'');
  const isAoE=target==='enemies'||target==='allies'||/魔爆|火球|隕星|新星|箭雨|裂地|光牢|癒合|橫掃/.test(name);

  if(explicit&&registry.has(explicit)){
   return {template:explicit,variant:ctx.variant||(isAoE?'aoe':'basic'),element:el,job};
  }

  // Effect-first resolution for non-damage utility skills.
  if(effect==='shield')return {template:'shield',variant:ctx.actionKind==='skill'?'barrier':'basic',element:el,job};
  if(effect==='heal'||effect==='regen'||effect==='revive')return {template:'heal',variant:effect==='regen'?'regen':isAoE?'aoe':'basic',element:el,job};
  if(effect==='polymorph'||effect==='summonMorphTrap')return {template:'trap',variant:'polymorph',element:el,job};
  if(effect==='summonFreezeTrap'||effect==='freeze'||effect==='frost')return {template:'trap',variant:'freeze',element:el||'ice',job};
  if(/陷阱/.test(name))return {template:'trap',variant:'snare',element:el,job};
  if(effect==='tauntRage'||/嘲諷/.test(name))return {template:'taunt',variant:'basic',element:el||'physical',job};
  if(effect==='fear')return {template:'debuff',variant:'basic',element:el||'shadow',job};

  // Offensive / skill attack templates.
  const pursuit=/追擊/.test(name);
  if(job===1&&!ctx.ranged){
   const nameEl=/火|焰|餘燼|灼熱|隕星/.test(name)?'fire':/冰|寒|霜/.test(name)?'ice':/雷/.test(name)?'lightning':/風/.test(name)?'wind':null;
   const mageEl=el&&el!=='physical'?el:nameEl||'arcane';
   return {template:'elemental',variant:isAoE||/爆發|隕星/.test(name)?'blast':'basic',element:mageEl,job};
  }
  if(job===2||ctx.ranged||/箭|射|狙擊/.test(name)){
   const variant=/雨|連射/.test(name)||isAoE?'multi':/狙擊|穿透/.test(name)?'snipe':'basic';
   return {template:'arrow',variant,element:el,job:job??2};
  }
  if(/重擊/.test(name))return {template:'impact',variant:'heavy',element:el||'physical',job};
  if(job===0&&(/斬|刃|劈|劍|裁決|追擊/.test(name)||el==='physical'||!el)){
   if(/重擊/.test(name))return {template:'impact',variant:'heavy',element:el||'physical',job:0};
   const variant=isAoE?'aoe':ctx.actionKind==='skill'&&!pursuit?'heavy':'basic';
   return {template:'slash',variant,element:el||'physical',job:0};
  }
  if(/斬|刃|劈|劍/.test(name)){
   return {template:'slash',variant:isAoE?'aoe':'heavy',element:el||'physical',job};
  }
  if((job===3&&el!=='shadow')||el==='light'||/聖光|聖印|黎明|光牢|神聖/.test(name)){
   const variant=/光牢/.test(name)?'prison':pursuit?'basic':ctx.actionKind==='skill'||/審判|聖印|黎明|聖光/.test(name)?'smite':'basic';
   return {template:'holy',variant,element:'light',job:job??3};
  }
  if(/重擊|撞擊|震盪/.test(name)){
   return {template:'impact',variant:'heavy',element:el||'physical',job};
  }
  if(job===1||(el&&el!=='physical')){
   return {template:'elemental',variant:isAoE?'blast':'basic',element:el&&el!=='physical'?el:'arcane',job};
  }
  if(['attack','power','guard','critical'].includes(effect))return {template:'buff',variant:'basic',element:el,job};
  if(['weaken','fracture','damageAmp','followup','slow','skillSlow'].includes(effect))return {template:'debuff',variant:'basic',element:el,job};
  return {template:el==='physical'?'slash':'impact',variant:'basic',element:el,job};
 }

 function resolveAttack(ctx={}){
  const el=normalizeElement(ctx.element);
  const job=Number.isInteger(ctx.job)?ctx.job:Number.isInteger(ctx.source?.job)?ctx.source.job:null;

  // 1. Hero basic attacks: distinct signature per class.
  if(ctx.actionKind==='basic'&&job!==null){
   if(job===0){
    const type=el&&el!=='physical'?el:'slash';
    return {type,template:'slash',variant:'basic',element:el||'physical',job:0};
   }
   if(job===1){
    const activeEl=el&&el!=='physical'?el:'arcane';
    const type=activeEl==='arcane'?'magic':activeEl;
    return {type,template:'elemental',variant:'basic',element:activeEl,job:1};
   }
   if(job===2){
    const type=el&&el!=='physical'?el:'ranged';
    return {type,template:'arrow',variant:'basic',element:el||'physical',job:2};
   }
   if(job===3){
    const tpl=el&&el!=='physical'&&el!=='light'?'elemental':'holy';
    const type=el&&el!=='physical'?el:'light';
    return {type,template:tpl,variant:'basic',element:el&&el!=='physical'?el:'light',job:3};
   }
  }

  // 2. Skill attacks: route through the universal skill template resolver.
  if(ctx.actionKind==='skill'||ctx.actionKind==='support'||ctx.fxTemplate||ctx.template){
   const resolved=resolveSkillTemplate(ctx);
   let type;
   if(el&&el!=='physical')type=el;
   else if(resolved.template==='arrow')type='ranged';
   else if(resolved.template==='holy')type='light';
   else if(resolved.template==='elemental')type=resolved.element&&resolved.element!=='arcane'?resolved.element:'magic';
   else if(resolved.template==='impact'||resolved.template==='taunt')type='impact';
   else type=el==='physical'?'slash':'impact';
   return {type,...resolved};
  }

  // 3. Direct damage hits (e.g. enemy basics, procs without skill wrapper, direct resolveHit calls).
  if(el&&el!=='physical'){
   if(el==='light')return {type:'light',template:'holy',variant:'basic',element:'light',job};
   return {type:el,template:'elemental',variant:'basic',element:el,job};
  }
  if(ctx.ranged)return {type:'ranged',template:'arrow',variant:'basic',element:'physical',job:job??2};
  if(el==='physical')return {type:'slash',template:'slash',variant:'basic',element:'physical',job};
  return {type:'impact',template:'impact',variant:'basic',element:null,job};
 }

 function resolveVisual(event={}){
  const type=event.type||'magic';
  const category=event.category||'damage';
  const el=normalizeElement(event.element||(ELEMENT_PALETTES[type]?type:null));
  const job=Number.isInteger(event.job)?event.job:null;

  // Persistent/feedback non-template types.
  if(type==='hit')return {template:'hit',variant:'basic',element:el,job,...CATEGORY_PALETTES.damage,svg:'',glyph:'fx-impact',motion:'fx-hit',projectile:'none'};
  if(type==='absorb'||type==='shield-impact')return {template:'shield',variant:'absorb',element:el,job,...CATEGORY_PALETTES.shield,svg:FEEDBACK_SVG.absorb,glyph:'fx-ripple',motion:'fx-ring',projectile:'none'};
  if(type==='break')return {template:'shield',variant:'break',element:el,job,...CATEGORY_PALETTES.shield,svg:FEEDBACK_SVG.break,glyph:'fx-shatter',motion:'fx-ring',projectile:'none'};
  if(type==='dissolve')return {template:'shield',variant:'dissolve',element:el,job,...CATEGORY_PALETTES.shield,svg:registry.get('shield').svg('basic',event),glyph:'fx-dissolve',motion:'fx-ring',projectile:'none'};
  if(type==='evade')return {template:'evade',variant:'basic',element:el,job,...CATEGORY_PALETTES.shield,svg:FEEDBACK_SVG.evade,glyph:'fx-evade',motion:'fx-ring',projectile:'none'};
  if(type==='resist'){
   const status=String(event.status||'');
   const base=status==='polymorph'?registry.get('trap').svg('polymorph',event):status==='freeze'||status==='frost'?ELEMENT_ART.ice.blast:status==='taunt'||status==='rage'?registry.get('taunt').svg('basic',event):status?registry.get('debuff').svg('basic',event):FEEDBACK_SVG.resist;
   const colors=status==='taunt'||status==='rage'?CLASS_PALETTES[0]:status==='polymorph'||status==='freeze'||status==='frost'?CONTROL_PALETTE:CATEGORY_PALETTES.debuff;
   const cross='<path d="M12 12L52 52M52 12L12 52" stroke="#ff3b3b" stroke-width="5" opacity=".95"/>';
   return {template:'resist',variant:status||'basic',element:el,job,...colors,svg:'<g opacity=".6">'+base+'</g>'+cross,glyph:'fx-impact',motion:'fx-ring',projectile:'none'};
  }
  if(type==='critical')return {template:'impact',variant:'heavy',element:el,job,...(job!==null?classPalette(job,el):CATEGORY_PALETTES.damage),svg:registry.get('impact').svg('heavy',event),glyph:'fx-shatter',motion:'fx-ring',projectile:'none'};
  if(type==='dot')return {template:'elemental',variant:'basic',element:el||'arcane',job,...CATEGORY_PALETTES.damage,svg:ELEMENT_ART.arcane.basic,glyph:'fx-pulse',motion:'fx-ring',projectile:'none'};

  // Cast / basic attack wind-up on the acting unit.
  if(type==='attack'||type==='cast'){
   const tplId=event.template&&(registry.has(event.template)?event.template:null)||(job===0?'slash':job===1?'elemental':job===2?'arrow':job===3?'holy':null);
   const tpl=tplId?registry.get(tplId):null;
   let colors;
   if(type==='attack'){
    colors=tpl?tpl.palette({element:el,job}):(job!==null?classPalette(job,el):CATEGORY_PALETTES.damage);
   }else{
    // Cast glow respects utility categories (recovery/shield/buff/debuff) while damage casts showcase class/element identity.
    colors=category==='damage'&&tpl?tpl.palette({element:el,job}):CATEGORY_PALETTES[category]||CATEGORY_PALETTES.buff;
   }
   const svg=type==='attack'
    ?(tpl?.attackSvg?.({element:el,job})||tpl?.svg?.('basic',{element:el,job})||FEEDBACK_SVG.cast)
    :(tpl?.castSvg?.({element:el,job})||FEEDBACK_SVG.cast);
   const glyph=type==='attack'?(tplId==='slash'?'fx-slash':tplId==='arrow'?'fx-pierce':tplId==='holy'?'fx-holy':'fx-pulse'):'fx-pulse';
   return {template:tplId||type,variant:event.variant||'basic',element:el,job,...colors,svg,glyph,motion:'fx-ring',projectile:'none'};
  }

  // Standard template lookup.
  let tplId=event.template&&registry.has(event.template)?event.template:null;
  if(!tplId){
   if(type==='slash')tplId='slash';
   else if(type==='ranged')tplId='arrow';
   else if(type==='light')tplId='holy';
   else if(['fire','ice','lightning','wind','shadow','magic'].includes(type))tplId='elemental';
   else if(type==='impact')tplId='impact';
   else if(type==='shield')tplId='shield';
   else if(['heal','regen','potion','drain'].includes(type))tplId='heal';
   else if(['polymorph','freeze','frost'].includes(type))tplId='trap';
   else if(['buff','rage'].includes(type))tplId='buff';
   else if(type==='tauntRage')tplId='taunt';
   else if(['debuff','skip','fear'].includes(type))tplId='debuff';
   else tplId='elemental';
  }
  const tpl=registry.get(tplId);
  const variant=event.variant||(type==='regen'?'regen':type==='drain'?'drain':type==='polymorph'?'polymorph':type==='freeze'||type==='frost'?'freeze':'basic');
  const ctx={element:el||(type==='magic'?'arcane':ELEMENT_PALETTES[type]?type:null),job,category,type,variant};
  const colors=tpl.palette(ctx);
  const glyph=typeof tpl.glyph==='function'?tpl.glyph(variant,ctx):tpl.glyph;
  const svg=tpl.svg(variant,ctx);
  const projectile=typeof tpl.projectile==='function'?tpl.projectile(variant,ctx):tpl.projectile;
  return {template:tpl.id,variant,element:ctx.element,job,...colors,svg,glyph,motion:tpl.motion,projectile};
 }

 function listTemplates(){
  return [...registry.values()].map(t=>({id:t.id,name:t.name,description:t.description,defaultCategory:t.defaultCategory,variants:[...t.variants],projectile:t.projectile}));
 }

 globalThis.EmberwildBattleEffectTemplates=Object.freeze({
  CATEGORY_PALETTES,
  ELEMENT_PALETTES,
  CLASS_PALETTES,
  CONTROL_PALETTE,
  normalizeElement,
  elementPalette,
  classPalette,
  resolveSkillTemplate,
  resolveAttack,
  resolveVisual,
  registerTemplate,
  getTemplate:id=>registry.get(id)||null,
  listTemplates,
  get ids(){return Object.freeze([...registry.keys()]);}
 });
})();