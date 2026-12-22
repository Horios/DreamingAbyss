/* 天賦樹 runtime (v0.309). The allocation lives on the active team plan (talent-model.js);
   this layer applies its effects to the existing stat, damage, healing, cooldown and event paths,
   and draws the 整備 → 天賦樹 page. Loaded after every other combat wrapper. */
(()=>{
  'use strict';
  const M=EmberwildTalents,T=()=>globalThis.__EMBERWILD_TEAMS,S=()=>globalThis.__EMBERWILD_SKILLS;
  const SKILL={heavyStrike:'warrior-heavy-strike',chaseShot:'archer-multishot',mending:'priest-healing-prayer'};
  const ABNORMAL_EFFECTS=new Set(['slow','skillSlow','fracture','weaken','damageAmp']);
  const MENDING_SECONDS=5,MENDING_SHARE=.5,BLESSING_RATIO=.3,WEAKNESS_RATIO=.5,WEAKNESS_BONUS=1.15,CURSE_TRANSFER_SHARE=.3;
  const player=()=>party?.members?.[0]||null;
  const isPlayer=h=>!!h&&h===player();
  const isCompanion=h=>!!h&&h.companionId!==undefined&&!!party?.members?.includes(h);
  const plan=()=>T()?.build?.()?T().plan():null;
  function level(){const h=player();return h?Math.max(1,Math.floor(Number(globalThis.characterLevel?.(h))||1)):1;}
  function allocation(){const p=plan();return !p||p.job===null?M.empty():M.fit(p.talents,level());}
  let cacheKey='',cacheValue=null;
  function fx(){
    const p=plan();if(!p||p.job===null)return M.effects(M.empty(),0);
    const t=p.talents||{},key=p.id+'|'+p.job+'|'+level()+'|'+t.class+'|'+t.monster+'|'+t.companion;
    if(key!==cacheKey){cacheKey=key;cacheValue=M.effects(allocation(),p.job);}
    return cacheValue;
  }
  // ---- monster gear: BOSS gear and the monster-drop forms that carry a gear skill ----
  function isMonsterGear(g){
    if(!g||EmberwildTokens.isToken(g))return false;if(g.boss!==undefined)return true;
    const id=typeof itemForm==='function'?itemForm(g)?.id:null;
    return !!id&&(S()?.system()?.equipment?.formRules||[]).some(r=>r.formId===id&&r.dropOnly===true&&r.skillId);
  }
  const wornByPlayer=g=>!!g&&!!player()?.equipped?.includes(g.id);
  function monsterSkillIds(h){return h?equipment(h).filter(g=>isMonsterGear(g)&&g.skillId).map(g=>g.skillId):[];}
  const matchesSkill=(s,id)=>s?.id===id||String(s?.id).startsWith(id+'-job');

  globalThis.__EMBERWILD_TALENT_GEAR_EFFECT_SCALE=g=>party&&fx().flags.monsterEffect&&isMonsterGear(g)&&wornByPlayer(g)?1.2:1;
  globalThis.__EMBERWILD_TALENT_GEAR_SKILL_SCALE=h=>party&&isPlayer(h)&&fx().flags.monsterEffect?1.2:1;
  globalThis.__EMBERWILD_TALENT_COOLDOWN_CUT=(h,s)=>{
    if(!party||!isPlayer(h)||!s)return 0;const f=fx().flags;let cut=0;
    if(f.heavyStrike&&s.id===SKILL.heavyStrike)cut+=1;
    if(f.monsterCooldown&&monsterSkillIds(h).some(id=>matchesSkill(s,id)))cut+=1;
    return cut;
  };
  const baseGearStats=gearBaseStats;
  gearBaseStats=function(g){
    const b=baseGearStats(g);if(!party||!b)return b;const pct=fx().monsterBasePct;
    if(!(pct>0)||!isMonsterGear(g)||!wornByPlayer(g))return b;
    const k=1+pct/100;return {...b,atk:(b.atk||0)*k,hp:(b.hp||0)*k,def:(b.def||0)*k};
  };

  // ---- companion token gems ----
  const tokens=()=>(party?.sharedGear?.items||player()?.bag||[]).filter(g=>EmberwildTokens.isToken(g));
  const validGem=id=>Number.isInteger(id)&&id>=0&&id<GEMS.length;
  const gemStat=id=>EmberwildGemIds.statOf(S()?.system()?.gems,id);
  const gemText=id=>EmberwildGemIds.describe(S()?.system()?.gems,id);
  function refundTokenGems(){const h=player();if(!h)return 0;let n=0;for(const g of tokens())if(g.talentGem!==undefined){if(validGem(g.talentGem)){h.gems[g.talentGem]=(h.gems[g.talentGem]||0)+1;n++;}delete g.talentGem;}return n;}
  const skillsApi=globalThis.__EMBERWILD_EQUIPMENT_SKILLS;
  if(skillsApi?.refund){const base=skillsApi.refund;skillsApi.refund=function(g,h=player()){const out=base.apply(this,arguments);if(g&&EmberwildTokens.isToken(g)&&validGem(g.talentGem)&&h){h.gems[g.talentGem]=(h.gems[g.talentGem]||0)+1;delete g.talentGem;}return out;};}

  // ---- stats ----
  const baseStats=stats;
  stats=function(h=state){
    const v=baseStats(h);if(!party||!h)return v;
    if(isPlayer(h)){
      const f=fx();v.atk+=f.atk;v.def+=f.def;v.hp+=f.hp;
      if(f.critPct)v.crit=Math.min(GAME_BALANCE.combat.statCaps.crit,(v.crit||0)+f.critPct/100);
      if(f.critDamagePct)v.critDamage=(v.critDamage||1.5)+f.critDamagePct/100;
      if(f.speedPct)v.speedPct=(Number(v.speedPct)||0)+f.speedPct;
    }else if(isCompanion(h)){
      const f=fx();
      if(f.flags.tokenGem){const g=equipment(h).find(x=>EmberwildTokens.isToken(x)),s=g&&validGem(g.talentGem)?gemStat(g.talentGem):null;
        if(s){if(s.unit==='ratio'&&s.stat!=='crit')v[s.stat]=(v[s.stat]||0)*(1+s.value);else if(s.stat==='crit')v.crit=Math.min(GAME_BALANCE.combat.statCaps.crit,(v.crit||0)+s.value);else v[s.stat]=(Number(v[s.stat])||0)+s.value;}}
      const all=1+f.companionAllPct/100,hd=(1+f.companionHpDefPct/100)*all,a=(1+f.companionAtkPct/100)*all;
      v.hp=Math.max(1,Math.round(v.hp*hd));v.def=Math.max(0,Math.round(v.def*hd));v.atk=Math.max(0,Math.round(v.atk*a));
    }
    return v;
  };
  solo.stats=stats;

  // ---- action context ----
  let ctx=null,followDepth=0,hitDepth=0,blessingUsed=false,regens=[];
  const deaths=new WeakSet();
  function abnormal(e){
    const c=globalThis.EmberwildControlState?.states?.[e.id];
    if(c&&Object.values(c).some(r=>r&&typeof r==='object'&&(r.turns===undefined||r.turns>0)))return true;
    if((globalThis.EmberwildStatusCombatState?.seconds?.instances?.()||[]).some(i=>i.targetKey===e.id&&i.definition?.polarity==='debuff'))return true;
    return (typeof effects!=='undefined'&&Array.isArray(effects)?effects:[]).some(x=>x.target===e.id&&ABNORMAL_EFFECTS.has(x.kind)&&!(x.until<=partyClock));
  }
  globalThis.__EMBERWILD_TALENT_DAMAGE=(e,h)=>{
    if(!party||!e||!h)return 1;const f=fx();let m=1;
    if(isPlayer(h)){
      const c=ctx&&ctx.h===h?ctx:null;
      if(c&&c.kind==='skill'&&!followDepth){
        if(f.flags.heavyStrike&&c.skillId===SKILL.heavyStrike)m*=1.2;
        if(f.skillDamagePct)m*=1+f.skillDamagePct/100;
      }
      if(f.flags.weakness&&e.maxhp>0&&e.hp/e.maxhp<WEAKNESS_RATIO)m*=WEAKNESS_BONUS;
      if(f.abnormalDamagePct&&abnormal(e))m*=1+f.abnormalDamagePct/100;
    }else if(isCompanion(h)&&f.flags.companionFinal)m*=1.1;
    return m;
  };
  globalThis.__EMBERWILD_TALENT_STATUS_CHANCE=()=>party&&ctx&&isPlayer(ctx.h)?fx().statusChancePct/100:0;
  const baseHealing=healingAmount;
  healingAmount=function(h,amount){
    let out=baseHealing(h,amount);if(!party||hitDepth>0||!h)return out;const f=fx();
    if(isPlayer(h)&&f.healPct)out*=1+f.healPct/100;
    if(isCompanion(h)&&f.flags.companionFinal)out*=1.1;
    if(ctx?.mending&&ctx.h===h)ctx.healed.push(out);
    return out;
  };
  function followHit(h,target,label){
    const previous=ctx;followDepth++;ctx={h,kind:'basic',followup:true,cleaveUsed:true};
    try{const v=battleStats(h),crit=Math.random()<v.crit,dealt=resolveHit(target,v.atk,h,weaponElement(h),crit,{});note(characterName(h)+'・'+label+' → '+combatEnemyName(target)+' '+combatHitText(target,dealt,crit),'playerDamage');return dealt;}
    finally{ctx=previous;followDepth--;}
  }
  // 詛咒加深 (talent id curseBurst kept for saved plans): when a non-cursed enemy loses HP,
  // every other living cursed enemy loses 30% of that amount directly, outside every damage modifier.
  let transferDepth=0;
  function enemyDied(e){if(e)deaths.add(e);}
  function curseTransfer(e,lost){
    const p=player();if(transferDepth||!(lost>0)||!p||!fx().flags.curseBurst||!globalThis.cursedEnemy||globalThis.cursedEnemy(e))return;
    const cursed=foes.filter(x=>x!==e&&x.hp>0&&globalThis.cursedEnemy(x));if(!cursed.length)return;
    transferDepth++;
    try{for(const x of cursed){const hp=x.hp;x.hp=Math.max(0,hp-lost*CURSE_TRANSFER_SHARE);const dealt=hp-x.hp;if(!(dealt>0))continue;
      globalThis.recordCombatContribution?.(p,'damage',dealt);note(characterName(p)+'・詛咒加深 → '+combatEnemyName(x)+' 受到 '+Math.round(dealt)+' 轉移傷害');if(x.hp<=0)enemyDied(x);}}
    finally{transferDepth--;}
  }
  // 法力湧動: each basic attack of the player cuts every remaining skill cooldown by 1 second.
  function manaSurge(h){
    if(!isPlayer(h)||h.hp<=0||!fx().flags.manaSurge)return;
    if(globalThis.DreamingAbyssSecondsCombat?.reduceCooldownSeconds?.(h,1))note(characterName(h)+'・法力湧動 → 技能冷卻減少 1 秒');
  }
  const baseHit=resolveHit;
  resolveHit=function(e,amount,h,element,crit,options={},...rest){
    const before=e?.hp;hitDepth++;let out;
    try{out=baseHit.call(this,e,amount,h,element,crit,options,...rest);}finally{hitDepth--;}
    if(!party||!e)return out;
    if(hitDepth===0&&before>e.hp)curseTransfer(e,before-Math.max(0,e.hp));
    if(ctx&&ctx.h===h)ctx.lastTarget=e;
    if(before>0&&e.hp<=0){
      enemyDied(e);
      if(isPlayer(h)&&ctx&&ctx.h===h&&!ctx.cleaveUsed&&!followDepth&&fx().flags.cleave){
        ctx.cleaveUsed=true;const others=foes.filter(x=>x.hp>0&&x!==e);
        if(others.length)followHit(h,others[Math.floor(Math.random()*others.length)],'順勢斬');
      }
    }
    return out;
  };
  const baseBasic=performHeroBasic;
  performHeroBasic=function(h,...args){
    if(!party||!isPlayer(h)&&!isCompanion(h))return baseBasic.call(this,h,...args);
    const previous=ctx;ctx={h,kind:'basic',cleaveUsed:false};let out;
    try{out=baseBasic.call(this,h,...args);}finally{ctx=previous;}
    manaSurge(h);return out;
  };
  const baseCast=castPartySkill;
  castPartySkill=function(h,i,v){
    if(!party||!isPlayer(h)&&!isCompanion(h))return baseCast.apply(this,arguments);
    const def=S()?.byId?.(skillIdAt(h.job,'core',i)),c={h,kind:'skill',skillId:def?.id,cleaveUsed:false,lastTarget:null},f=fx(),previous=ctx;
    if(isPlayer(h)){
      if(f.flags.mending&&c.skillId===SKILL.mending){c.mending=true;c.healed=[];c.before=new Map(heroes().map(x=>[x,x.hp]));}
    }
    ctx=c;let out;
    try{out=baseCast.apply(this,arguments);}finally{ctx=previous;}
    if(out===false||!isPlayer(h)||h.hp<=0)return out;
    if(f.flags.chaseShot&&c.skillId===SKILL.chaseShot){
      const alive=foes.filter(e=>e.hp>0),target=c.lastTarget?.hp>0?c.lastTarget:alive[Math.floor(Math.random()*alive.length)];
      if(target)followHit(h,target,'連射追擊');
    }
    if(c.mending&&c.healed.length){
      const amount=Math.max(...c.healed)*MENDING_SHARE,living=heroes().filter(x=>x.hp>0);
      const target=living.map(x=>[x,x.hp-(c.before.get(x)??x.hp)]).sort((a,b)=>b[1]-a[1]).find(r=>r[1]>0)?.[0]||living.sort((a,b)=>a.hp/stats(a).hp-b.hp/stats(b).hp)[0];
      if(target&&amount>0){const key=memberKey(target);regens=regens.filter(r=>r.key!==key);regens.push({key,caster:memberKey(h),perSecond:amount/MENDING_SECONDS,left:MENDING_SECONDS});note(characterName(h)+'・癒合 → '+characterName(target)+' 5 秒內持續恢復 '+Math.round(amount)+' 生命');}
    }
    return out;
  };
  // 庇佑: after a hit leaves an ally alive under 30% HP, the priest heals it once per encounter.
  function blessing(x,before){
    const p=player();if(!party||blessingUsed||!p||p.hp<=0||!x||!(x.hp>0)||!(before>x.hp)||!fx().flags.blessing)return;
    const max=stats(x).hp;if(!(x.hp/max<BLESSING_RATIO))return;
    blessingUsed=true;const power=typeof skillPower==='function'&&coreSkillById(p.job,SKILL.mending)?skillPower(SKILL.mending,p):1,amount=Math.max(1,Math.round(healingAmount(p,battleStats(p).atk*power))),hp=x.hp;
    x.hp=Math.min(max,x.hp+amount);const healed=Math.max(0,x.hp-hp);if(healed>0)globalThis.recordCombatContribution?.(p,'healing',healed);
    note(characterName(p)+'・庇佑 → '+characterName(x)+' 恢復 '+Math.round(healed)+' 生命');
  }
  const runtime=globalThis.EmberwildTokenRuntime;
  if(runtime?.afterDamage){const base=runtime.afterDamage;runtime.afterDamage=function(h,e,before){const out=base.apply(this,arguments);try{blessing(h,before);}catch(err){console.warn('庇佑結算失敗',err);}return out;};}
  // Per-second work on the combat clock: 癒合 regeneration and enemy deaths that no hit reported.
  const baseRegen=globalThis.__EMBERWILD_GEAR_REGEN;
  globalThis.__EMBERWILD_GEAR_REGEN=function(delta){
    const out=baseRegen?.apply(this,arguments);if(!party||!(delta>0))return out;
    for(const e of foes)if(e.hp<=0&&!deaths.has(e))enemyDied(e);
    if(regens.length){
      const apply=()=>{for(const r of regens){const x=partyMember(r.key),dt=Math.min(delta,r.left);r.left-=dt;if(!x||!(x.hp>0))continue;const hp=x.hp;x.hp=Math.min(stats(x).hp,x.hp+r.perSecond*dt);const c=partyMember(r.caster);if(c&&x.hp>hp)globalThis.recordCombatContribution?.(c,'healing',x.hp-hp);}regens=regens.filter(r=>r.left>1e-9);};
      const q=globalThis.EmberwildBattleEffects;if(q?.quiet)q.quiet(apply);else apply();
    }
    return out;
  };
  const baseSpawn=spawnGroup;spawnGroup=function(...args){blessingUsed=false;return baseSpawn.apply(this,args);};
  const baseReset=resetEncounter;resetEncounter=function(...args){blessingUsed=false;regens=[];return baseReset.apply(this,args);};

  // ---- skill text: show the values after talents ----
  function scaleRatio(text,label,mult,note){return text.replace(new RegExp(label+' (\\d+(?:\\.\\d+)?)%'),(_,n)=>label+' '+Math.round(Number(n)*mult*10)/10+'%（'+note+'）');}
  function talentText(sk,h,text){
    if(!party||!sk||!isPlayer(h)||typeof text!=='string')return text;const f=fx(),notes=[];let out=text;
    const damage=sk.effect==='damage'||sk.effect==='drain';
    if(f.flags.heavyStrike&&sk.id===SKILL.heavyStrike){out=scaleRatio(out,'傷害倍率',1.2,'天賦 +20%');notes.push('天賦・斬擊強化：傷害倍率 +20%、再使用冷卻 -1 秒（已計入）。');}
    if(f.skillDamagePct&&damage&&['active','proc'].includes(sk.type)){out=scaleRatio(out,'傷害倍率',1+f.skillDamagePct/100,'技能傷害 +'+f.skillDamagePct+'%');out=scaleRatio(out,'傷害／吸血倍率',1+f.skillDamagePct/100,'技能傷害 +'+f.skillDamagePct+'%');}
    if(f.flags.chaseShot&&sk.id===SKILL.chaseShot)notes.push('天賦・連射追擊：連射結束後追加 1 發普攻；目標已死亡時改打另一名隨機敵人。');
    if(f.healPct&&sk.effect==='heal')out=scaleRatio(out,'治療倍率',1+f.healPct/100,'治療效果 +'+f.healPct+'%');
    if(f.flags.mending&&sk.id===SKILL.mending)notes.push('天賦・癒合：額外附加 5 秒持續恢復，總計恢復本次治療量的 50%。');
    const monster=monsterSkillIds(h).some(id=>matchesSkill(sk,id));
    if(monster&&f.flags.monsterCooldown&&sk.type==='active')notes.push('天賦・怪物裝備冷卻：再使用冷卻 -1 秒（已計入）。');
    if(monster&&f.flags.monsterEffect)notes.push('天賦・怪物裝備強化：此裝備技能效果 +20%。');
    return notes.length?out+' · '+notes.join(' · '):out;
  }
  const baseCoreDetail=coreSkillDetail;
  coreSkillDetail=function(job,id,h=state){return talentText(S()?.byId?.(id),h,baseCoreDetail.apply(this,arguments));};
  if(globalThis.EmberwildSecondsUI?.detail){const ui=globalThis.EmberwildSecondsUI,base=ui.detail;try{Object.defineProperty(ui,'detail',{value:function(sk,h=state){return talentText(sk,h,base.call(this,sk,h));},configurable:true,writable:true});}catch{}}

  // ---- allocation ----
  function editable(){const p=plan();return !!party&&!!p&&p.job!==null&&!T().busy();}
  function commit(change){
    const p=plan(),before=M.normalize(p.talents),gems=[...player().gems],tokenGems=tokens().map(g=>[g,g.talentGem]);
    change(p);for(const x of party.members)x.hp=Math.min(x.hp,stats(x).hp);
    if(save()===false){p.talents=before;player().gems=gems;for(const [g,id] of tokenGems){if(id===undefined)delete g.talentGem;else g.talentGem=id;}toast('操作未保存');render();return false;}
    render();return true;
  }
  globalThis.addTalentPoint=function(route){
    if(!editable())return false;const t=M.fit(plan().talents,level());if(!M.canAdd(t,route,level()))return false;
    return commit(p=>{t[route]++;p.talents=t;});
  };
  globalThis.removeTalentPoint=function(route){
    if(!editable())return false;const t=M.fit(plan().talents,level());if(!M.canRemove(t,route))return false;
    return commit(p=>{t[route]--;p.talents=t;if(route==='companion'&&t.companion<4){const n=refundTokenGems();if(n)toast('夥伴信物上的 '+n+' 顆寶石已退回背包');}});
  };
  globalThis.resetTalents=function(){
    if(!editable()||!M.spent(plan().talents)||!askConfirm('重置本隊天賦樹的所有點數？\n夥伴信物上的寶石會退回背包。',()=>resetTalents(),{title:'重置天賦',ok:'確認重置'}))return false;
    return commit(p=>{p.talents=M.empty();refundTokenGems();});
  };
  globalThis.socketTalentTokenGem=function(id,type){
    if(!party||T()?.busy())return false;const g=tokens().find(x=>x.id===id),h=player();type=Number(type);if(!g||!Number.isInteger(type))return false;
    const next=type<0?null:type,old=validGem(g.talentGem)?g.talentGem:null;if(next!==null&&(!validGem(next)||!fx().flags.tokenGem||!(h.gems[next]>0)))return false;if(old===next)return true;
    return commit(()=>{if(old!==null)h.gems[old]=(h.gems[old]||0)+1;if(next!==null){h.gems[next]--;g.talentGem=next;}else delete g.talentGem;});
  };
  let selected=null;
  globalThis.selectTalentNode=function(route,point){selected=M.ROUTES.includes(route)&&Number.isInteger(point)?{route,point}:null;render();return true;};

  // Phones show one route at a time (talent-tree.css); switching only changes which branch is visible.
  let phoneRoute='class';
  const routeTitle=(route,job)=>route==='class'?CLASSES[job].name:M.ROUTE_NAMES[route];
  globalThis.showTalentRoute=function(route){
    if(!M.ROUTES.includes(route))return false;phoneRoute=route;
    const list=document.querySelector('#app .talent-branches');if(list)list.dataset.phoneRoute=route;
    for(const b of document.querySelectorAll('#app .talent-route-tabs button'))b.setAttribute('aria-pressed',String(b.dataset.route===route));
    return true;
  };
  const routeTabs=(t,job)=>`<div class="talent-route-tabs" role="group" aria-label="天賦路線">${M.ROUTES.map(r=>`<button type="button" data-route="${r}" aria-pressed="${r===phoneRoute}" onclick="showTalentRoute('${r}')"><b>${esc(routeTitle(r,job))}</b><small>${t[r]} / ${M.OPEN_LAYER_CAP}</small></button>`).join('')}</div>`;

  // ---- page ----
  function nodeHTML(route,row,count,job){
    const lit=row.point<=count,sel=selected?.route===route&&selected.point===row.point;
    const label=row.kind==='small'?row.point:row.kind==='minor'?'◆':'★';
    return `<li class="talent-node talent-${row.kind} ${lit?'lit':''} ${sel?'selected':''}" data-talent-node="${route}:${row.point}"><button type="button" class="talent-dot" aria-pressed="${sel}" aria-label="${esc(M.ROUTE_NAMES[route])}第 ${row.point} 點${lit?'（已點亮）':''}" title="${esc((row.name?row.name+'：':'')+row.text)}" onclick="selectTalentNode('${route}',${row.point})">${label}</button><span class="talent-node-text">${row.name?`<b>${esc(row.name)}</b>`:''}<small>${esc(row.kind==='small'?row.text.replace(/^每點：/,''):row.text)}</small></span></li>`;
  }
  function detail(job,t){
    if(!selected)return '<p class="small">點選節點查看效果。每升 1 級獲得 1 點，依序由上往下點亮。</p>';
    const row=M.layout(selected.route,job).find(r=>r.point===selected.point);if(!row)return '';
    const lit=row.point<=t[selected.route];
    return `<h3>${esc(M.ROUTE_NAMES[selected.route])} · 第 ${row.point} 點${row.kind==='minor'?' · 小質變':row.kind==='major'?' · 大質變':''}</h3>${row.name?`<p><b>${esc(row.name)}</b></p>`:''}<p>${esc(row.text)}</p><p class="small">${lit?'已點亮':'尚未點亮'}</p>`;
  }
  function tokenPanel(f){
    const h=player(),members=party.members.slice(1).filter(x=>x.tokenId),owned=GEMS.map((gem,type)=>({gem,type})).filter(x=>h.gems[x.type]>0);
    const rows=members.map(x=>{const g=tokens().find(t=>t.id===x.tokenId);if(!g)return '';const gem=validGem(g.talentGem)?g.talentGem:null;
      return `<div class="talent-token-row" data-talent-token="${esc(g.id)}"><span><b>${esc(characterName(x))}</b> · ${equipmentNameHTML(g)}</span><span class="small">${gem===null?'空孔':esc(GEMS[gem].name+'（'+gemText(gem)+'）')}</span><span class="actions"><select aria-label="${esc(characterName(x))}的信物寶石" onchange="socketTalentTokenGem('${esc(g.id)}',this.value)" ${f.flags.tokenGem&&!T().busy()?'':'disabled'}><option value="" selected disabled>選擇寶石</option>${owned.map(o=>`<option value="${o.type}">${esc(o.gem.name)}（${esc(gemText(o.type))}）×${h.gems[o.type]}</option>`).join('')}</select><button onclick="socketTalentTokenGem('${esc(g.id)}',-1)" ${gem===null||T().busy()?'disabled':''}>取下</button></span></div>`;}).join('');
    return `<section class="panel talent-token-panel"><h2>夥伴信物寶石</h2><p class="small">${f.flags.tokenGem?'夥伴路線第 4 點已點亮：每個夥伴信物可鑲嵌 1 顆寶石，加成歸裝備該信物的夥伴。':'夥伴路線投入 4 點後開放。點數低於 4 點時，已鑲嵌的寶石會自動退回背包。'}</p>${rows||'<p class="empty">目前沒有夥伴裝備信物。</p>'}</section>`;
  }
  function summary(f){
    const out=[],add=(n,text)=>{if(n)out.push(text);};
    add(f.atk,'主角攻擊 +'+f.atk);add(f.def,'主角防禦 +'+f.def);add(f.hp,'主角生命 +'+f.hp);add(f.speedPct,'主角速度 +'+f.speedPct);add(f.skillDamagePct,'主角技能傷害 +'+f.skillDamagePct+'%');add(f.critPct,'主角暴擊率 +'+f.critPct+'%');add(f.critDamagePct,'主角暴擊傷害 +'+f.critDamagePct+'%');add(f.healPct,'主角治療效果 +'+f.healPct+'%');
    add(f.monsterBasePct,'怪物專屬裝備基礎白值 +'+f.monsterBasePct+'%');add(f.statusChancePct,'異常狀態命中率 +'+f.statusChancePct+'%');add(f.abnormalDamagePct,'對異常狀態目標傷害 +'+f.abnormalDamagePct+'%');
    add(f.companionHpDefPct,'夥伴生命／防禦 +'+f.companionHpDefPct+'%');add(f.companionAtkPct,'夥伴攻擊 +'+f.companionAtkPct+'%');add(f.companionAllPct,'夥伴全屬性 +'+f.companionAllPct+'%');
    return out.length?`<ul class="talent-summary">${out.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'<p class="small">尚未投入點數。</p>';
  }
  globalThis.talentTreeView=function(){
    if(!party||!T()?.build?.())return heading('TALENTS / 天賦樹','天賦樹')+'<section class="panel"><p>尚未建立角色。</p></section>';
    const p=plan();if(p.job===null)return heading('TALENTS / 天賦樹','天賦樹')+`<section class="panel"><h2>尚未選擇主角職業</h2><p>天賦樹跟著隊伍方案存檔，請先到隊伍編成選擇本隊主角職業。</p><button onclick="setTab('roster')">前往隊伍編成</button></section>`;
    const h=player(),lv=level(),t=allocation(),f=fx(),left=M.available(lv)-M.spent(t),busy=T().busy(),job=p.job;
    const branch=route=>{const n=t[route],title=routeTitle(route,job);
      return `<section class="talent-branch talent-branch-${route}" data-talent-route="${route}"><header><b>${esc(title)}</b><span class="talent-count">${n} / ${M.OPEN_LAYER_CAP}</span><span class="talent-buttons"><button aria-label="${esc(title)}退回 1 點" onclick="removeTalentPoint('${route}')" ${busy||!M.canRemove(t,route)?'disabled':''}>－</button><button class="primary" aria-label="${esc(title)}投入 1 點" onclick="addTalentPoint('${route}')" ${busy||!M.canAdd(t,route,lv)?'disabled':''}>＋</button></span></header><ol class="talent-line ${n>0?'started':''}">${M.layout(route,job).map(r=>nodeHTML(route,r,n,job)).join('')}</ol><p class="small talent-layer-note">第 11～30 點：後續版本開放</p></section>`;};
    const avatar=globalThis.EmberwildAvatars?.control(h)||'';
    return heading('TALENTS / 天賦樹','天賦樹',`<span class="tag">${esc(p.name)} · ${esc(CLASSES[job].name)}</span>`)+
      `<div class="talent-page"><section class="panel talent-tree"><div class="talent-root lit"><div class="talent-avatar">${avatar}</div><div><b>${esc(characterName(h))}</b><span class="small">Lv.${lv} · 可用 ${left} 點 · 已投入 ${M.spent(t)} / ${M.available(lv)}</span></div></div><div class="talent-fork" aria-hidden="true"></div>${routeTabs(t,job)}<div class="talent-branches" data-phone-route="${phoneRoute}">${branch('class')}${branch('monster')}${branch('companion')}</div><div class="actions talent-actions"><button class="danger" onclick="resetTalents()" ${busy||!M.spent(t)?'disabled':''}>重置天賦</button>${busy?'<span class="small">探索或遭遇中無法調整天賦，請先停止探索。</span>':'<span class="small">天賦配置跟著目前的隊伍方案存檔。</span>'}</div></section><aside class="talent-side"><section class="panel talent-detail">${detail(job,t)}</section><section class="panel"><h2>目前效果</h2>${summary(f)}</section>${tokenPanel(f)}</aside></div>`;
  };
  globalThis.__EMBERWILD_TALENTS={allocation,effects:fx,level,isMonsterGear,refundTokenGems,abnormal,regens:()=>regens.map(r=>({...r}))};
})();
