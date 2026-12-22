/* v0.346 drop pacing: shared rules for the game, tests and the balance editor (no DOM, no save, no clock).
   - Daily tiers: the Nth normal/elite kill of a day (Asia/Taipei) picks one tier. Its multiplier scales the base chance of
     ordinary loot; XP, gold, boss loot, exclusive monster equipment and the exempt materials are never scaled.
   - Starter milestones: one guaranteed reward set per save for each kill total, claimed once by id.
   The settings live in balanceSettings.drops.pacing. */
(function(root){
  'use strict';
  const OFFSET=8*3600000,DAY=/^\d{4}-\d{2}-\d{2}$/,ID=/^[a-z][a-z0-9-]{0,59}$/;
  const PACED_TYPES=Object.freeze(['sourceMaterial','material','ore','item','gem','gemPool','monsterGear']);
  const DEFAULTS=Object.freeze({
    enabled:true,
    exemptMaterials:['光輝碎塊'],
    // untilKills: last kill of the day inside the tier; the last tier is open-ended (0). highlight: shown to the player as a bonus.
    tiers:[
      {id:'hunt-bonus',name:'狩獵加成',untilKills:1000,multiplier:3,rareGearMultiplier:1,highlight:true},
      {id:'standard',name:'一般',untilKills:8000,multiplier:1,rareGearMultiplier:1,highlight:false},
      {id:'long-hunt',name:'長時間狩獵',untilKills:0,multiplier:.2,rareGearMultiplier:2,highlight:false}
    ],
    // minAffixRank: 0 normal, 1 fine, 2 rare, 3 legendary.
    starter:[
      {id:'starter-first-gear',kills:30,rewards:[{type:'gear',minAffixRank:0}]},
      {id:'starter-gem',kills:80,rewards:[{type:'gem',quantity:1},{type:'dust',quantity:30}]},
      {id:'starter-fine-gear',kills:150,rewards:[{type:'gear',minAffixRank:1}]},
      {id:'starter-rare-gear',kills:250,rewards:[{type:'gear',minAffixRank:2}]}
    ]
  });
  const copy=x=>JSON.parse(JSON.stringify(x));
  const isObject=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
  const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
  const num=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;

  function issues(c){
    const out=[];
    if(!isObject(c))return ['掉落分段設定必須是物件'];
    if(typeof c.enabled!=='boolean')out.push('掉落分段的啟用狀態必須是開或關');
    if(!Array.isArray(c.exemptMaterials)||c.exemptMaterials.some(k=>typeof k!=='string'||!k.trim()))out.push('不受分段影響的材料必須是材料名稱陣列');
    if(!Array.isArray(c.tiers)||!c.tiers.length||c.tiers.length>10)out.push('每日掉率分段需要 1～10 段');
    else{
      const ids=new Set();let previous=0;
      c.tiers.forEach((t,i)=>{
        const last=i===c.tiers.length-1,label='每日掉率分段 '+(t?.name||i+1);
        if(!isObject(t)||!ID.test(t.id)||ids.has(t.id)||typeof t.name!=='string'||!t.name.trim()||typeof t.highlight!=='boolean'){out.push(label+' 的識別碼、名稱或標示無效');return;}
        ids.add(t.id);
        if(last?t.untilKills!==0:!int(t.untilKills,previous+1,1e9))out.push(label+(last?' 是最後一段，截止擊殺數必須是 0（無上限）':' 的截止擊殺數必須大於前一段'));
        if(!num(t.multiplier,0,100))out.push(label+' 的掉率倍率必須介於 0～100');
        if(!num(t.rareGearMultiplier,0,100))out.push(label+' 的詞綴裝備倍率必須介於 0～100');
        previous=t.untilKills;
      });
    }
    if(!Array.isArray(c.starter)||c.starter.length>20)out.push('開局保底必須是至多 20 筆的陣列');
    else{
      const ids=new Set();
      c.starter.forEach((m,i)=>{
        const label='開局保底 '+(m?.id||i+1);
        if(!isObject(m)||!ID.test(m.id)||ids.has(m.id)||!int(m.kills,1,1e9)||!Array.isArray(m.rewards)||!m.rewards.length||m.rewards.length>10){out.push(label+' 的識別碼、擊殺數或獎勵無效');return;}
        ids.add(m.id);
        for(const r of m.rewards){
          const valid=r?.type==='gear'?int(r.minAffixRank,0,3):r?.type==='gem'?int(r.quantity,1,99):r?.type==='dust'&&int(r.quantity,1,99999);
          if(!valid)out.push(label+' 的獎勵內容無效');
        }
      });
    }
    return out;
  }
  function normalize(raw){
    const c=raw===undefined?copy(DEFAULTS):copy(raw),errors=issues(c);
    if(errors.length)throw Error(errors.join('\n'));
    return c;
  }

  const day=now=>new Date(now+OFFSET).toISOString().slice(0,10);
  const emptyState=()=>({day:'',kills:0,claimed:[]});
  // Saves without the record, or with a damaged one, start from an empty record instead of failing to load.
  function normalizeState(raw){
    const out=emptyState();if(!isObject(raw))return out;
    if(typeof raw.day==='string'&&DAY.test(raw.day)&&Number.isFinite(Date.parse(raw.day))){out.day=raw.day;if(int(raw.kills,0,1e12))out.kills=raw.kills;}
    if(Array.isArray(raw.claimed))out.claimed=[...new Set(raw.claimed.filter(id=>typeof id==='string'&&ID.test(id)))].slice(0,100);
    return out;
  }
  // Moves the record to the day of `now`. An earlier day never reopens the counter.
  function enterDay(state,now){const today=day(now);if(today>state.day){state.day=today;state.kills=0;}return state;}

  // The tier of the Nth kill of the day (1-based).
  function tierFor(c,nth){return c.tiers.find(t=>t.untilKills===0||nth<=t.untilKills)||c.tiers.at(-1);}
  const countsKill=e=>e?.kind==='normal'||e?.kind==='elite';
  function paced(c,rule,e){return c.enabled&&countsKill(e)&&PACED_TYPES.includes(rule?.type)&&!(rule.type==='material'&&c.exemptMaterials.includes(rule.key));}
  const chanceMultiplier=(c,tier,rule,e)=>tier&&paced(c,rule,e)?tier.multiplier:1;
  // Kills left in the current highlighted tier, or null outside of it.
  function bonus(c,state){
    if(!c.enabled)return null;const t=tierFor(c,state.kills+1);
    return t.highlight?{name:t.name,multiplier:t.multiplier,left:t.untilKills===0?Infinity:t.untilKills-state.kills}:null;
  }
  const pending=(c,claimed)=>c.enabled?c.starter.filter(m=>!claimed.includes(m.id)).sort((a,b)=>a.kills-b.kills):[];
  const due=(c,claimed,totalKills)=>pending(c,claimed).filter(m=>totalKills>=m.kills);
  const next=(c,claimed)=>pending(c,claimed)[0]||null;

  const api={DEFAULTS,PACED_TYPES,issues,normalize,day,emptyState,normalizeState,enterDay,tierFor,countsKill,paced,chanceMultiplier,bonus,due,next};
  root.EmberwildDropPacing=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
