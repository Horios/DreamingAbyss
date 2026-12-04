/* v0.264 action speed（速度）. Every unit has its own action interval bar:
     total bonus  = sum of every speedPct source (gear, gems, tokens, passives, skills), in percent points
     interval     = max(minInterval, base interval / (1 + bonus / 100))
   Each unit carries its own base interval and minimum interval (the speed cap). Heroes and companions take both from
   combat.seconds.classes (a companion may override them); monsters keep base × referenceSpeed ÷ speed and use their
   own timing.minIntervalSeconds (default combat.seconds.minimumActionIntervalSeconds).
   The bonus is clamped below at minimumBonusPct (-90) so the divisor stays positive; there is no upper clamp, the
   minimum interval caps the result instead. Only the conversion to integer microseconds rounds; the minimum is rounded
   up so a discrete clock never acts faster than the cap. The same file is loaded by the game, the offline settlement
   (same driver) and the balance editor. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.EmberwildActionSpeed=api;})(globalThis,()=>{
 'use strict';
 const SCALE=1000000,FIELD='speedPct',LEGACY_FIELD='attackSpeedPct';
 const DEFAULTS=Object.freeze({minimumBonusPct:-90});
 const CLASS_INTERVALS=Object.freeze([2,2.65,1.4,2.65]);
 // 2/3 s keeps the curve of the removed 1.5 attacks-per-second cap for every class.
 const DEFAULT_MIN_INTERVAL=2/3;
 const finite=v=>typeof v==='number'&&Number.isFinite(v);
 const fail=s=>{throw Error('速度：'+s);};
 function settings(cfg){
  const c={...DEFAULTS,...(cfg||{})};
  if(Object.keys(c).some(k=>k!=='minimumBonusPct'&&k!=='basicStack'))fail('設定含未知欄位');
  if(!finite(c.minimumBonusPct)||c.minimumBonusPct<=-100||c.minimumBonusPct>0)fail('最低有效加成必須大於 -100% 且不大於 0%');
  return c;
 }
 function validate(cfg){settings(cfg);return true;}
 // A single source value: a finite number of percent points. Strings, NaN and Infinity are rejected, never coerced.
 function checkPct(value,label='speedPct'){if(!finite(value))fail(label+' 必須是有限數字（百分點，10 = +10%）');if(Math.abs(value)>10000)fail(label+' 超出範圍');return value;}
 function sum(values){let total=0;for(const v of values||[])total+=checkPct(v);return total;}
 function effectivePct(total,cfg){return Math.max(settings(cfg).minimumBonusPct,checkPct(total,'總速度'));}
 function checkBase(base){if(!finite(base)||base<=0||base>3600)fail('基礎行動間隔必須為正秒數');return base;}
 function checkMin(min){if(min===undefined||min===null)return DEFAULT_MIN_INTERVAL;if(!finite(min)||min<=0||min>3600)fail('最小行動間隔必須為正秒數');return min;}
 function minimumIntervalSeconds(min){return checkMin(min);}
 function minimumIntervalMicros(min){return Math.ceil(checkMin(min)*SCALE-1e-7);}
 function rawIntervalSeconds(base,total,cfg){return checkBase(base)/(1+effectivePct(total,cfg)/100);}
 function intervalSeconds(base,total,min,cfg){return Math.max(checkMin(min),rawIntervalSeconds(base,total,cfg));}
 function intervalMicros(base,total,min,cfg){return Math.max(minimumIntervalMicros(min),Math.round(rawIntervalSeconds(base,total,cfg)*SCALE));}
 function actionsPerSecond(base,total,min,cfg){return 1/intervalSeconds(base,total,min,cfg);}
 function capped(base,total,min,cfg){return rawIntervalSeconds(base,total,cfg)<=checkMin(min);}
 // Bonus needed to reach the cap: base ÷ minInterval − 1, in percent points (warrior 2 s, cap 2/3 s -> 200).
 function requiredPctForCap(base,min){return Math.max(0,(checkBase(base)/checkMin(min)-1)*100);}
 function summary(base,total,min,cfg){const pct=checkPct(total,'總速度'),interval=intervalSeconds(base,pct,min,cfg);return {bonusPct:pct,effectivePct:effectivePct(pct,cfg),baseIntervalSeconds:base,minIntervalSeconds:checkMin(min),intervalSeconds:interval,actionsPerSecond:1/interval,capped:capped(base,pct,min,cfg),requiredPctForCap:requiredPctForCap(base,min)};}
 const round=(n,d=3)=>Number(n.toFixed(d));
 function formatPct(total){const n=round(checkPct(total),2);return (n>=0?'+':'')+n+'%';}
 function label(total){return '速度 '+formatPct(total);}
 // Old saves and documents name the stat attackSpeedPct (普攻速度). Fold it into speedPct and drop the old key.
 function migrateStatObject(o){
  if(!o||typeof o!=='object'||Array.isArray(o)||!Object.hasOwn(o,LEGACY_FIELD))return o;
  const old=Number(o[LEGACY_FIELD]);delete o[LEGACY_FIELD];
  if(Number.isFinite(old))o[FIELD]=(Number(o[FIELD])||0)+old;
  return o;
 }
 function migrateEffectKey(e){if(e&&typeof e==='object'&&e.key===LEGACY_FIELD)e.key=FIELD;if(e&&typeof e==='object'&&e.kind===LEGACY_FIELD)e.kind=FIELD;if(e&&typeof e==='object'&&e.stat===LEGACY_FIELD)e.stat=FIELD;return e;}
 // A whole save or document: every effect row keyed attackSpeedPct and every stat box holding it is renamed.
 function migrateDeep(value,depth=0){
  if(depth>40||!value||typeof value!=='object')return value;
  if(Array.isArray(value)){for(const v of value)migrateDeep(v,depth+1);return value;}
  migrateEffectKey(value);migrateStatObject(value);
  for(const k of Object.keys(value))migrateDeep(value[k],depth+1);
  return value;
 }
 // combat.seconds.attackSpeed {maxAttacksPerSecond,minimumBonusPct} (removed) -> speedRule {minimumBonusPct} and a
 // per-class minIntervalSeconds of 1 / maxAttacksPerSecond.
 function migrateSecondsConfig(c){
  if(!c||typeof c!=='object')return c;
  const old=c.attackSpeed;
  if(old&&typeof old==='object'){
   const min=finite(old.maxAttacksPerSecond)&&old.maxAttacksPerSecond>0?1/old.maxAttacksPerSecond:DEFAULT_MIN_INTERVAL;
   c.speedRule??={minimumBonusPct:finite(old.minimumBonusPct)?old.minimumBonusPct:DEFAULTS.minimumBonusPct,...(old.basicStack?{basicStack:old.basicStack}:{})};
   if(Array.isArray(c.classes))for(const row of c.classes)if(row&&typeof row==='object')row.minIntervalSeconds??=min;
   delete c.attackSpeed;
  }
  return c;
 }
 return Object.freeze({SCALE,FIELD,LEGACY_FIELD,DEFAULTS,CLASS_INTERVALS,DEFAULT_MIN_INTERVAL,settings,validate,checkPct,sum,effectivePct,minimumIntervalSeconds,minimumIntervalMicros,rawIntervalSeconds,intervalSeconds,intervalMicros,actionsPerSecond,capped,requiredPctForCap,summary,formatPct,label,migrateStatObject,migrateEffectKey,migrateDeep,migrateSecondsConfig});
});
