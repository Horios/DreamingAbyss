/* Class base stats, monster and reward formulas (character levels removed in v0.161). Embedded in the standalone balance editor. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.EmberwildProgression=api;
})(globalThis,function(){
  const defaults={
  "classes": [
    {
      "hp": 30,
      "atk": 10,
      "def": 6,
      "initialStats": {
        "hp": 30,
        "atk": 10,
        "def": 6,
        "crit": 0.07,
        "critDamage": 1.5
      }
    },
    {
      "hp": 22,
      "atk": 12,
      "def": 3,
      "initialStats": {
        "hp": 22,
        "atk": 12,
        "def": 3,
        "crit": 0.07,
        "critDamage": 1.5
      }
    },
    {
      "hp": 25,
      "atk": 11,
      "def": 4,
      "initialStats": {
        "hp": 25,
        "atk": 11,
        "def": 4,
        "crit": 0.12,
        "critDamage": 1.5
      }
    },
    {
      "hp": 27,
      "atk": 10,
      "def": 5,
      "initialStats": {
        "hp": 27,
        "atk": 10,
        "def": 5,
        "crit": 0.07,
        "critDamage": 1.5
      }
    }
  ],
  "settings": {
    "equipment": {
      "baseStats": {
        "weaponAttack": 3,
        "armorHp": 8,
        "armorDefense": 2,
        "offhandAttack": 1,
        "offhandHp": 3,
        "offhandDefense": 2,
        "accessoryAttack": 1,
        "accessoryHp": 3
      }
    },
    "monsters": {
      "encounter": {},
      "normal": {
        "hpBase": 18,
        "hpPerLevel": 9,
        "hpQuadratic": 0.12,
        "attackBase": 4,
        "attackPerLevel": 1.7,
        "defensePerLevel": 0.6
      },
      "awakened": {
        "threshold": 30,
        "hpBaseMultiplier": 1,
        "hpPerLevel": 0.003,
        "attackBaseMultiplier": 1,
        "attackPerLevel": 0.002,
        "defenseMultiplier": 1
      },
      "kindMultipliers": {
        "bossHp": 9,
        "eliteHp": 1.6,
        "bossAttack": 2,
        "eliteAttack": 1.2,
        "eliteDefense": 1.1,
        "bossDefense": 1.2
      }
    },
    "rewards": {
      "gold": {
        "base": 2,
        "perLevel": 0.45,
        "quadratic": 0.003,
        "kindMultiplier": {
          "normal": 1,
          "elite": 2.6,
          "boss": 7
        },
        "levelGap": {
          "enabled": true,
          "freeLevels": 2,
          "midGap": 3,
          "midMultiplier": 0.5,
          "highGap": 5,
          "highMultiplier": 0.2,
          "zeroGap": 10
        }
      }
    },
    "difficulty": {
      "modes": [
        {
          "hp": 1,
          "attack": 1,
          "defense": 1,
          "reward": 1
        },
        {
          "hp": 1.45,
          "attack": 1.2,
          "defense": 1.08,
          "reward": 1.3
        },
        {
          "hp": 1.95,
          "attack": 1.4,
          "defense": 1.15,
          "reward": 1.65
        }
      ]
    },
    "meta": {
      "progressionCurveVersion": 2
    }
  },
  "powerMultipliers": [
    1,
    1.08,
    1.16,
    1.24,
    1.32,
    1.4,
    1.48,
    1.56,
    1.64,
    1.72
  ]
};
  const copy=v=>JSON.parse(JSON.stringify(v));
  function mergeDefaults(target,source){
    for(const [key,value] of Object.entries(source)){
      if(Array.isArray(value)){target[key]??=[];value.forEach((row,i)=>{target[key][i]??={};mergeDefaults(target[key][i],row);});}
      else if(value&&typeof value==='object'){target[key]??={};mergeDefaults(target[key],value);}
      else target[key]=value;
    }
    return target;
  }
  function applyDefaults(settings){return mergeDefaults(settings,defaults.settings);}
  function applyClassDefaults(cls,job){Object.assign(cls,copy(defaults.classes[job]));return cls;}
  // Character levels were removed (v0.161): a class's natural stats are its fixed initial stats.
  function naturalStats(cls){
    const initial=cls.initialStats||cls,out={};
    for(const key of ['hp','atk','def'])out[key]=Math.max(key==='def'?0:1,Math.round(Number(initial[key]||0)));
    out.crit=Number(initial.crit||0);out.critDamage=Number(initial.critDamage??1.5);
    return out;
  }
  function baseMonsterStats(settings,level,kind='normal',row={}){
    const n=settings.monsters.normal,k=settings.monsters.kindMultipliers;
    const hp=Number(row.baseStats?.hp)>0?row.baseStats.hp:(n.hpBase+level*n.hpPerLevel+level*level*n.hpQuadratic)*(kind==='boss'?k.bossHp:kind==='elite'?k.eliteHp:1);
    const atk=Number(row.baseStats?.attack)>0?row.baseStats.attack:(n.attackBase+level*n.attackPerLevel)*(kind==='boss'?k.bossAttack:kind==='elite'?k.eliteAttack:1);
    const def=Number(row.baseStats?.defense)>=0?row.baseStats.defense:level*n.defensePerLevel*(kind==='boss'?k.bossDefense:kind==='elite'?k.eliteDefense:1);
    return {hp:Math.max(1,Math.round(hp*(row.hpMultiplier??1))),atk:Math.max(1,Math.round(atk*(row.attackMultiplier??1))),def:Math.max(0,Math.round(def*(row.defenseMultiplier??1)))};
  }
  function scaleMonsterStats(settings,level,kind,mode,base){
    const a=settings.monsters.awakened,d=settings.difficulty.modes[mode]||settings.difficulty.modes[0];let {hp,atk,def}=base;
    if(level>a.threshold){
      const n=level-a.threshold;
      hp=Math.round(hp*(a.hpBaseMultiplier+n*a.hpPerLevel));
      atk=Math.round(atk*(a.attackBaseMultiplier+n*a.attackPerLevel));
      def=Math.round(def*a.defenseMultiplier);
    }
    return {hp:Math.max(1,Math.round(hp*d.hp)),atk:Math.max(1,Math.round(atk*d.attack)),def:Math.max(0,Math.round(def*d.defense))};
  }
  function monsterStats(settings,level,kind='normal',mode=0,row={}){return scaleMonsterStats(settings,level,kind,mode,baseMonsterStats(settings,level,kind,row));}
  function enemyGold(settings,level,kind='normal',mode=0){
    const c=settings.rewards?.gold??defaults.settings.rewards.gold,key=kind;
    const base=c.base+level*c.perLevel+level*level*(c.quadratic??0);
    const mult=c.kindMultiplier?.[key]??settings.rewards.kindMultiplier[key]??1;
    const difficulty=settings.difficulty.modes[mode]?.goldMultiplier??1;
    return Math.max(0,Math.floor(base*mult*difficulty));
  }
  /* v0.266 fixed equipment stats: an item's base is a fixed white value per slot (no tier, no strength grade) and each
     enhancement level adds a fixed cumulative amount from the enhancement table, only to the base stats the item already
     has. The table row holds one column per profile: weapon (attack), armor (HP / defense), attackHp (off-hands and
     accessories with attack and HP) and defense (an off-hand whose base is defense, e.g. 皮盾). */
  function enhanceProfile(slot,base){
    if(slot===0)return 'weapon';if(slot===1)return 'armor';
    if(slot===2&&(Number(base?.def)||0)>0&&!(Number(base?.atk)||0)&&!(Number(base?.hp)||0))return 'defense';
    return 'attackHp';
  }
  function enhancedGearStats(base,plus,profile,levels){
    const n=Math.max(0,Math.floor(Number(plus)||0)),row=n>0&&Array.isArray(levels)?levels[n-1]:null,gain=row?.stats?.[profile]||{};
    return Object.fromEntries(['hp','atk','def'].map(k=>{const B=Math.max(0,Number(base?.[k])||0);return [k,B>0?B+Math.max(0,Math.round(Number(gain[k])||0)):0];}));
  }
  function gearStats(raw,effects,plus,profile,levels){
    const rounded=v=>Object.fromEntries(['hp','atk','def'].map(k=>[k,Math.max(0,Math.round(v[k]||0))]));
    const body=rounded({hp:raw.hp*(1+(effects.hp||0)/100),atk:raw.atk*(1+(effects.atk||0)/100),def:raw.def*(1+(effects.def||0)/100)});
    const total=enhancedGearStats(body,plus,profile,levels),enhance=Object.fromEntries(['hp','atk','def'].map(k=>[k,total[k]-body[k]]));
    return {raw:rounded(raw),body,enhance,total};
  }
  // 飾品與法師／弓箭手／牧師副手各自的白值、強化成長與固定效果。restHp/restMp 為戰鬥外每次休息額外回復的固定值。
  const ACCESSORY_RULES={
    'bracelet':{base:{atk:0,hp:0},perPlus:{atk:1},effects:p=>[{key:'crit',value:1+Math.floor(p/2)}]},
    'wooden-ring':{base:{atk:3,hp:0},perPlus:{atk:1},effects:()=>[]},
    'holy-emblem':{base:{atk:0,hp:0},perPlus:{},effects:p=>[{key:'restHp',value:1+.5*p}]},
    'hardwood-sigil':{base:{atk:0,hp:0},perPlus:{},effects:p=>[{key:'restMp',value:1+.5*p}]},
    'spellbook':{base:{atk:3,hp:0},perPlus:{atk:1},effects:()=>[]},
    'leather-quiver':{base:{atk:0,hp:0},perPlus:{atk:1},effects:p=>[{key:'speedPct',value:5+Math.floor(p/2)}]},
    'wooden-bracer':{base:{atk:0,hp:6},perPlus:{hp:2},effects:()=>[]},
    // 10 級版本：白值 ×2，強化成長與 1 級版本相同。
    'spirit-stone-bracelet':{base:{atk:0,hp:0},perPlus:{atk:1},effects:p=>[{key:'crit',value:2+Math.floor(p/2)}]},
    'forged-copper-ring':{base:{atk:6,hp:0},perPlus:{atk:1},effects:()=>[]},
    'crystal-sand-sigil':{base:{atk:0,hp:0},perPlus:{},effects:p=>[{key:'restMp',value:2+.5*p}]},
    'forged-iron-bracer':{base:{atk:0,hp:12},perPlus:{hp:2},effects:()=>[]}
  };
  const ACCESSORY_FORMS=Object.freeze(Object.keys(ACCESSORY_RULES));
  function accessoryStats(formId,plus){
    const r=ACCESSORY_RULES[formId];if(!r)return null;
    const p=Math.max(0,Math.floor(Number(plus)||0)),raw={atk:r.base.atk||0,hp:r.base.hp||0,def:0};
    const enhance={atk:(r.perPlus.atk||0)*p,hp:(r.perPlus.hp||0)*p,def:0};
    return {raw,body:{...raw},enhance,total:{atk:raw.atk+enhance.atk,hp:raw.hp+enhance.hp,def:0},effects:r.effects(p)};
  }
  // Clearing these maps raises the character level cap (mapClears is keyed by map id).
  const LEVEL_CAP_CLEARS=Object.freeze([Object.freeze({mapId:'map-nameless-forest',level:15}),Object.freeze({mapId:'map-outer-wilds',level:20})]);
  function levelCap(base,mapClears){
    let cap=Math.max(1,Math.floor(Number(base)||10));
    for(const r of LEVEL_CAP_CLEARS)if(mapClears?.[r.mapId]===true)cap=Math.max(cap,r.level);
    return cap;
  }
  const api={LEVEL_CAP_CLEARS,levelCap,defaults,applyDefaults,applyClassDefaults,naturalStats,baseMonsterStats,scaleMonsterStats,monsterStats,enemyGold,gearStats,enhancedGearStats,enhanceProfile,ACCESSORY_FORMS,accessoryStats};
  return api;
});
