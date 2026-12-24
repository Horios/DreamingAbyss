/* Drop pacing at runtime: daily drop tiers and starter milestones (rules: drop-pacing-model.js).
   Online play and offline settlement share this path; settlement replaces Date.now with the settled time, so its kills
   count toward the day they happened on. Region vouchers use the tiers of the day they are used on, but never count
   toward starter milestones because their kills are not part of the save's kill total. */
(()=>{
  'use strict';
  const M=EmberwildDropPacing,copy=x=>JSON.parse(JSON.stringify(x));

  /* ---------- balance settings ---------- */
  GAMEPLAY_SETTINGS_DEFAULTS.drops.pacing=copy(M.DEFAULTS);
  GAMEPLAY_SETTINGS.drops.pacing??=copy(M.DEFAULTS);
  EmberwildSteps.wrap('normalizeGameplaySettings','drop-pacing',normalizeBase=>function(input,...args){
    const out=normalizeBase.call(this,input,...args);
    // The tier and milestone lists have a free length; the shape merge keeps only default rows, so they are copied here.
    out.drops.pacing=M.normalize(input?.drops?.pacing);
    return out;
  });
  const config=()=>GAMEPLAY_SETTINGS.drops.pacing;

  /* ---------- save record ---------- */
  function record(p=party){return M.enterDay(p.dropPacing??=M.emptyState(),Date.now());}
  EmberwildSteps.wrap('validateParty','drop-pacing',validateBase=>function(raw){const p=validateBase(raw);p.dropPacing=M.normalizeState(raw?.dropPacing);return p;});
  EmberwildSteps.wrap('packParty','drop-pacing',packBase=>function(){const out=packBase();out.dropPacing=copy(party.dropPacing??M.emptyState());return out;});

  /* ---------- drops ---------- */
  let tier=null;
  // Read by effectiveDropChance and grantConfiguredDrop; both are 1 outside of a kill, so tables and the bestiary show base chances.
  globalThis.__EMBERWILD_DROP_PACE={chance:(rule,e)=>M.chanceMultiplier(config(),tier,rule,e),rareGear:()=>tier&&config().enabled?tier.rareGearMultiplier:1};

  function starterGear(e,minAffixRank){
    const job=playerHero().job,region=e.region??party.map,monsters=new Set(monsterCatalog().filter(m=>m.mapIndex===region).map(m=>m.id));
    // Own-class forms that drop in this region, preferring slots without an own-class piece that has an affix, so the milestones fill different slots.
    const bySlot=new Map();
    for(const rule of GAMEPLAY_SETTINGS.drops.entries)if(rule.type==='monsterGear'&&rule.enabled!==false&&rule.sources.some(id=>monsters.has(id)))for(const {key} of rule.pool){
      const ref=EmberwildDropRework.parseForm(key),form=ref&&ITEM_FORMS[ref.job]?.[ref.slot]?.[ref.index];
      if(form&&EmberwildDropRework.formWearable(form,ref,job))(bySlot.get(ref.slot)||bySlot.set(ref.slot,new Map()).get(ref.slot)).set(key,ref);
    }
    const covered=slot=>state.bag.some(g=>g.slot===slot&&!g.unidentified&&!EmberwildTokens.isToken(g)&&gearWearableJobs(g).includes(job)&&g.affix?.length);
    const slots=[...bySlot.keys()],open=slots.filter(slot=>!covered(slot)),choices=open.length?open:slots;if(!choices.length)return;
    const refs=[...bySlot.get(choices[rand(choices.length)]).values()],ref=refs[rand(refs.length)],g=monsterGearItem(ref,2,region,e.difficulty||0);
    if(!g.affix?.some(a=>a.rank>=minAffixRank)){g.affix=rollAffixes(g,{minRank:minAffixRank});gearStatBreakdown(g);}
    addGear(g);note('狩獵里程碑：獲得 '+equipmentDisplayName(g),'item');
  }
  // Gear added to a full bag is salvaged, so a milestone with gear waits, unclaimed, until there is room for all of its pieces.
  const hasRoom=m=>m.rewards.filter(r=>r.type==='gear').length<=Math.max(0,RULES.bagCapacity-state.bag.length);
  function grantStarter(e){
    const s=party.dropPacing,total=playerHero().totalKills||0;
    for(const m of M.due(config(),s.claimed,total)){
      if(!hasRoom(m))continue;
      s.claimed.push(m.id);note(`狩獵里程碑：累積擊敗 ${m.kills} 隻怪物。`,'item');
      for(const r of m.rewards){
        if(r.type==='gear')starterGear(e,r.minAffixRank);
        else if(r.type==='dust')grantConfiguredDrop({type:'material',key:'粉塵',quantityMin:r.quantity,quantityMax:r.quantity},e);
        else if(r.type==='gem'){const rule=configuredDropRules({...e,kind:'normal'}).find(x=>x.type==='gemPool');if(rule)grantConfiguredDrop({...rule,quantityMin:r.quantity,quantityMax:r.quantity},e);}
      }
    }
  }
  EmberwildSteps.wrap('rollConfiguredDrops','drop-pacing',rollBase=>function(e,...args){
    if(!party||!M.countsKill(e))return rollBase.call(this,e,...args);
    const s=record(),previous=tier;tier=M.tierFor(config(),++s.kills);
    let out;try{out=rollBase.call(this,e,...args);}finally{tier=previous;}
    if(!e.voucher)grantStarter(e);
    return out;
  });

  /* ---------- status line in the destination bar of the battle page ---------- */
  const milestoneText=m=>m.rewards.map(r=>r.type==='gear'?(r.minAffixRank>0?['','精良','稀有','傳說'][r.minAffixRank]+'詞綴':'')+'本職裝備':r.type==='gem'?'寶石 ×'+r.quantity:'粉塵 ×'+r.quantity).join('、');
  globalThis.dropPacingStatusHTML=function(){
    if(!party||!state)return '';
    const c=config(),s=record(),b=M.bonus(c,s),n=M.next(c,s.claimed),total=playerHero()?.totalKills||0,rows=[];
    if(b)rows.push(`<span><b>${esc(b.name)}</b> 掉落 ${b.multiplier} 倍${Number.isFinite(b.left)?`，今日剩餘 ${b.left.toLocaleString('zh-TW')} 隻`:''}</span>`);
    if(n)rows.push(`<span>擊敗 ${Math.min(total,n.kills)}／${n.kills} 隻：${milestoneText(n)}${total>=n.kills&&!hasRoom(n)?'（背包已滿，整理後發放）':''}</span>`);
    return rows.join('');
  };
  globalThis.refreshDropPacingStatus=function(){const html=dropPacingStatusHTML();for(const n of document.querySelectorAll('[data-drop-pacing]')){if(n.innerHTML!==html)n.innerHTML=html;n.hidden=!html;}};
  EmberwildSteps.wrap('rewardGroupKill','drop-pacing',rewardBase=>function(...args){const out=rewardBase.apply(this,args);if(!globalThis.EmberwildOffline?.busy)refreshDropPacingStatus();return out;});
})();
