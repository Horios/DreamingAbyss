/* 天賦樹（三路線專精）DOM-free contract. Each team plan stores its own allocation
   {class,monster,companion}; points come from the protagonist's character level (1 per level).
   Layer 1 (1～10 per route) is open; a route can later reach 30 points in three layers. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.EmberwildTalents=api;})(globalThis,()=>{
  'use strict';
  const ROUTES=['class','monster','companion'];
  const ROUTE_NAMES={class:'職業',monster:'怪物',companion:'夥伴'};
  const ROUTE_MAX=30,OPEN_LAYER_CAP=10,POINTS_PER_LEVEL=1;
  const int=v=>Number.isSafeInteger(v)?v:0;
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  function empty(){return {class:0,monster:0,companion:0};}
  // Malformed or missing rows become zero; extra keys are dropped.
  function normalize(raw,cap=OPEN_LAYER_CAP){
    const out=empty();if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
    for(const r of ROUTES)out[r]=clamp(int(raw[r]),0,cap);
    return out;
  }
  function available(level){return Math.max(0,Math.floor(Number(level)||0))*POINTS_PER_LEVEL;}
  function spent(t){return ROUTES.reduce((n,r)=>n+(Number(t?.[r])||0),0);}
  function canAdd(t,route,level,cap=OPEN_LAYER_CAP){return ROUTES.includes(route)&&(t[route]||0)<cap&&spent(t)<available(level);}
  function canRemove(t,route){return ROUTES.includes(route)&&(t[route]||0)>0;}
  // An allocation over the current budget (class change, lowered cap) keeps the earliest points of each route in order class → monster → companion.
  function fit(t,level,cap=OPEN_LAYER_CAP){
    const out=normalize(t,cap);let left=available(level);
    for(const r of ROUTES){out[r]=Math.min(out[r],left);left-=out[r];}
    return out;
  }
  // Points 1～3 small, 4 minor node, 5～6 small, 7 major node, 8～10 small.
  function tiers(n){n=clamp(int(n),0,OPEN_LAYER_CAP);return {first:Math.min(n,3),minor:n>=4,second:clamp(n-4,0,2),major:n>=7,third:clamp(n-7,0,3)};}
  // Every node of a route, in order. kind small|minor|major; cost is the point the node needs.
  const CLASS_NODES=[
    {first:{atk:2,def:1},minor:{id:'heavyStrike',name:'斬擊強化（巨力）',text:'重擊傷害倍率 +20%、冷卻 -1 秒'},second:{hp:8},major:{id:'cleave',name:'順勢斬',text:'擊殺怪物時，對另一名隨機敵人造成 1 次普攻傷害（每次行動最多 1 次）'},third:{atk:3}},
    {first:{atk:2,hp:4},minor:{id:'curseBurst',name:'詛咒加深',text:'其他敵人受到傷害時，被詛咒的敵人額外受到該傷害 30% 的轉移傷害（不受任何增減幅影響）'},second:{skillDamagePct:2},major:{id:'manaSurge',name:'法力湧動',text:'每次普攻後，自身所有技能冷卻減少 1 秒'},third:{atk:3}},
    {first:{atk:2,speedPct:2},minor:{id:'chaseShot',name:'連射強化（追擊）',text:'連射結束後追加 1 發普攻；目標已死亡時改打另一名隨機敵人'},second:{critPct:1.5},major:{id:'weakness',name:'弱點看破',text:'對生命低於 50% 的怪物造成額外 15% 傷害'},third:{critDamagePct:4}},
    {first:{atk:2,hp:5},minor:{id:'mending',name:'治癒禱言強化（癒合）',text:'治癒禱言額外附加 5 秒持續恢復，總計恢復治癒禱言 50% 的恢復量'},second:{healPct:3},major:{id:'blessing',name:'庇佑',text:'己方角色受擊後生命低於 30% 時，立刻恢復一次固定生命（每場戰鬥 1 次）'},third:{atk:2,def:1}}
  ];
  const MONSTER_NODES={first:{monsterBasePct:4},minor:{id:'monsterCooldown',name:'怪物裝備冷卻',text:'怪物專屬裝備的主動技能冷卻減少 1 秒'},second:{statusChancePct:4},major:{id:'monsterEffect',name:'怪物裝備強化',text:'怪物專屬裝備效果增加 20%'},third:{abnormalDamagePct:3}};
  const COMPANION_NODES={first:{companionHpDefPct:3},minor:{id:'tokenGem',name:'信物鑲嵌',text:'所有夥伴信物皆可鑲嵌 1 顆寶石'},second:{companionAtkPct:3},major:{id:'companionFinal',name:'夥伴協力',text:'所有夥伴造成的傷害與治療額外增加 10%'},third:{companionAllPct:3}};
  const STAT_TEXT={atk:['主角基礎攻擊',''],def:['主角基礎防禦',''],hp:['主角基礎生命',''],speedPct:['主角速度',''],skillDamagePct:['主角技能傷害','%'],critPct:['主角暴擊率','%'],critDamagePct:['主角暴擊傷害','%'],healPct:['主角治療效果','%'],
    monsterBasePct:['身上怪物專屬裝備基礎白值','%'],statusChancePct:['異常狀態命中率','%'],abnormalDamagePct:['對異常狀態目標傷害','%'],companionHpDefPct:['所有夥伴基礎生命／防禦','%'],companionAtkPct:['所有夥伴基礎攻擊／治療','%'],companionAllPct:['所有夥伴全屬性','%']};
  function nodesFor(route,job){return route==='class'?CLASS_NODES[job]||CLASS_NODES[0]:route==='monster'?MONSTER_NODES:COMPANION_NODES;}
  function statText(stats){return Object.entries(stats).map(([k,v])=>STAT_TEXT[k][0]+' +'+v+STAT_TEXT[k][1]).join('、');}
  // The ten points of layer 1 as display rows.
  function layout(route,job){
    const n=nodesFor(route,job),rows=[];
    for(let p=1;p<=OPEN_LAYER_CAP;p++){
      if(p===4)rows.push({point:p,kind:'minor',id:n.minor.id,name:n.minor.name,text:n.minor.text});
      else if(p===7)rows.push({point:p,kind:'major',id:n.major.id,name:n.major.name,text:n.major.text});
      else{const part=p<4?'first':p<7?'second':'third';rows.push({point:p,kind:'small',text:'每點：'+statText(n[part])});}
    }
    return rows;
  }
  // Everything an allocation grants, as plain numbers and flags (job = the plan's class).
  function effects(raw,job){
    const t=normalize(raw),out={atk:0,def:0,hp:0,speedPct:0,skillDamagePct:0,critPct:0,critDamagePct:0,healPct:0,monsterBasePct:0,statusChancePct:0,abnormalDamagePct:0,companionHpDefPct:0,companionAtkPct:0,companionAllPct:0,flags:{}};
    for(const route of ROUTES){
      const n=nodesFor(route,job),k=tiers(t[route]);
      for(const [part,count] of [['first',k.first],['second',k.second],['third',k.third]])for(const [stat,v] of Object.entries(n[part]))out[stat]+=v*count;
      if(k.minor)out.flags[n.minor.id]=true;if(k.major)out.flags[n.major.id]=true;
    }
    for(const k of Object.keys(out))if(k!=='flags')out[k]=Math.round(out[k]*1e6)/1e6;
    return out;
  }
  return {ROUTES,ROUTE_NAMES,ROUTE_MAX,OPEN_LAYER_CAP,POINTS_PER_LEVEL,empty,normalize,available,spent,canAdd,canRemove,fit,tiers,layout,effects};
});
