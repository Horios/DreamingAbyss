/* Account quests: five immutable daily choices at Taipei midnight; four claims per day. */
(()=>{
  const C=EmberwildCommissions,M=EmberwildQuestDesign,copy=M.copy;
  // 指定寶石獎勵：資料是 {寶石id: 數量}，舊委託存的是陣列；一律轉成 {位置: 數量}。
  const gemCountMap=r=>{const out={};const src=r?.gemCounts;if(Array.isArray(src))src.forEach((n,i)=>{if(n>0)out[i]=n;});else if(src&&typeof src==='object')for(const [k,n] of Object.entries(src)){const i=gemIndex(k);if(i>=0&&n>0)out[i]=(out[i]||0)+n;}return out;}; // index-ok: 寶石 id 轉位置
  const retiredTask=q=>!q.done&&(q.objectives||[]).some(o=>REMOVED_CRAFT_MATERIALS.has(o.key));
  const retiredBonus=q=>(q.rewards?.materials||[]).some(x=>REMOVED_CRAFT_MATERIALS.has(x.key));
  const current=b=>b?.dailyVersion===2&&b.day>=C.day(Date.now())&&C.validBoard(b)&&!b.tasks.some(q=>retiredTask(q)||retiredBonus(q));
  const design=()=>GAMEPLAY_SETTINGS.quests.design;
  const context=()=>({map:party.map,claimed:playerHero().claimed});
  const itemName=id=>SHOP.find(i=>i.id===id)?.name||id;
  function count(o){
    const h=playerHero();
    if(['nearKill','salvage','enhance'].includes(o.type))return o.progress||0;
    if(o.type==='material')return materialCount(o.key);
    if(o.type==='potion')return healPotionCount(o.key);
    if(o.type==='item')return h.consumables[o.key]||0;
    if(o.type==='kill')return h.kills[o.key]||0;
    if(o.type==='totalKills')return h.totalKills;
    if(o.type==='region'){const mi=mapRef(o.key);return Number(!!MAPS[mi]&&solo.canVisit(mi,h));}
    const values=party.achievements?.[o.type==='bossKill'?'bossKills':'eliteKills']||{};
    return o.key===-1?Object.values(values).reduce((n,v)=>n+v,0):(values[mapRef(o.key)]||0);
  }
  function setCount(o,n){const h=playerHero();if(o.type==='potion')setHealPotionCount(o.key,n);else if(o.type==='item')h.consumables[o.key]=n;else setMaterialCount(o.key,n);}
  const tier=map=>regionTier(map);
  function resolveRewards(r,map){
    const out=copy(r),t=tier(map);out.gold+=out.goldPerTier*t;out.ore+=out.orePerTier*t;out.goldPerTier=out.orePerTier=0;
    if(out.choice==='gearOrGems'){if(Math.random()<out.gearChance){out.randomGems=0;out.gemCounts={};}else out.gear=[];out.choice='all';}
    out.gear=out.gear.map(g=>({...g,slot:g.slot===-1?rand(4):g.slot,job:g.job===-1?rand(4):g.job,rar:Math.random()<g.legendaryChance?3:g.rar,legendaryChance:0}));
    return out;
  }
  function nearMonsters(){
    // Near the current map's level range (character levels were removed in v0.161).
    const h=playerHero(),here=MAPS[questRegion(h)]||MAPS[0],min=Math.max(1,here.min-5),max=here.max+5;
    const rows=GAMEPLAY_SETTINGS.monsters.catalog.filter(m=>m.kind==='normal'&&m.enabled!==false&&solo.canVisit(m.mapIndex,h)&&MAPS[m.mapIndex].max>=min&&MAPS[m.mapIndex].min<=max);
    return rows.map(m=>({...m,levelMin:Math.max(min,MAPS[m.mapIndex].min),levelMax:Math.min(max,MAPS[m.mapIndex].max)}));
  }
  function resolveObjectives(q,map){
    return q.objectives.map(o=>{const out=copy(o);if(out.key==='@currentMap'){const pool=MAPS[map]?.mobs||[];out.key=pool[rand(pool.length)][2];}
      if(out.type==='nearKill'){const pool=nearMonsters(),m=pool[rand(pool.length)];out.key=m.id;out.levelMin=m.levelMin;out.levelMax=m.levelMax;}
      if(['nearKill','salvage','enhance'].includes(out.type))out.progress=0;
      out.quantity=Math.min(1000000,out.quantity+rand(out.quantityMax-out.quantity+1)+(tier(map)-1)*out.perTier);out.quantityMax=out.quantity;out.perTier=0;
      if(['material','potion','item'].includes(out.type))out.consume=true;return out;});
  }
  function available(q){return q.objectives.every(o=>o.key!=='@currentMap'||MAPS[questRegion(playerHero())]?.mobs?.length)&&q.objectives.every(o=>o.type!=='nearKill'||nearMonsters().length)&&q.objectives.every(o=>!['potion','item'].includes(o.type)||SHOP.some(i=>i.id===o.key))&&['potions','items'].every(k=>q.rewards[k].every(x=>SHOP.some(i=>i.id===x.key)));}
  function generate(){
    const mi=questRegion(playerHero()),d=design(),pool=d.daily.enabled?d.daily.entries.filter(q=>M.eligible(q,context())&&available(q)):[];
    const board={dailyVersion:2,designVersion:1,day:C.day(Date.now()),next:C.next(Date.now()),serial:(playerHero().board?.serial||0)+1,tasks:[],bonusClaimed:false};
    while(pool.length&&board.tasks.length<5){const q=M.weighted(pool);pool.splice(pool.indexOf(q),1);
      const objectives=resolveObjectives(q,mi),rewards=resolveRewards(q.rewards,mi),o=objectives[0],g=rewards.gear[0],rewardPool=d.daily.materialRewards,pick=rewardPool[rand(rewardPool.length)];
      const amount=pick.min+rand(pick.max-pick.min+1);if(pick.key==='鍛鐵')rewards.ore+=amount;else if(pick.key==='粉塵')rewards.dust+=amount;else {const old=rewards.materials.find(x=>x.key===pick.key);if(old)old.quantity+=amount;else rewards.materials.push({key:pick.key,quantity:amount});}
      const source=o.type==='potion'?'potion':o.type==='material'?'monster':'design';
      board.tasks.push({id:uid(),designVersion:1,templateId:q.id,title:q.title,description:q.description,objectives,rewards,map:mi,mat:o.type==='potion'?itemName(o.key):String(o.key),n:o.quantity,source,...(o.type==='potion'?{item:o.key}:{}),kind:g?'gear':'gem',gem:rand(3),slot:g?.slot??0,rar:g?.rar??2,job:g?.job??0,done:false,started:true});
    }return board;
  }
  ensureBoard=function(){
    if(!party||!state)return false;ensureAccountQuests();const h=playerHero();if(current(h.board)){/* 每日委託不需接取：舊存檔中未開始的任務直接視為進行中 */if(h.board.tasks.some(q=>!q.started)){h.board.tasks.forEach(q=>q.started=true);save();}return true;}
    const old=h.board;try{h.board=generate();if(old?.dailyVersion===2&&old.day===h.board.day&&C.validBoard(old)){const kept=old.tasks.filter(q=>!retiredTask(q)).map(q=>{const row=copy(q);row.rewards.materials=row.rewards.materials.filter(x=>!REMOVED_CRAFT_MATERIALS.has(x.key));return row;});h.board.tasks=[...kept,...h.board.tasks.filter(q=>!kept.some(x=>x.templateId===q.templateId))].slice(0,5);h.board.bonusClaimed=old.bonusClaimed;}h.board.tasks.forEach(q=>q.started=true);if(old?.dailyVersion===1&&old.day===h.board.day&&old.tasks[0]){const previous=copy(old.tasks[0]);if(previous.designVersion!==1)Object.assign(previous,legacyTask(previous),{designVersion:1,templateId:'legacy_daily',title:previous.mat+'募集',description:'更新前接取的每日委託。'});previous.started=true;h.board.tasks=[previous,...h.board.tasks.filter(q=>q.templateId!==previous.templateId)].slice(0,5);}if(save()!==true)throw Error('儲存失敗');return true;}catch(e){h.board=old;return false;}
  };
  buildBoard=function(){return ensureBoard();};
  refreshBoard=confirmRefresh=function(){toast('每天五項選四項完成，台灣時間 00:00 更新');return false;};
  claimRepeat=function(){toast('常駐募集已改為每日委託');return false;};
  function legacyTask(q){const b=GAMEPLAY_SETTINGS.quests.board;return {objectives:[M.objective(q.source==='potion'?'potion':'material',q.source==='potion'?q.item:q.mat,q.n)],rewards:{...M.reward(),gold:tier(q.map)*Math.round(b.goldPerTier),ore:tier(q.map)*Math.round(b.orePerTier),randomGems:0,gemCounts:q.kind==='gem'&&gemId(q.gem)?{[gemId(q.gem)]:Math.round(b.gemReward)}:{},gear:q.kind==='gear'?[{quantity:1,tier:tier(q.map),slot:q.slot,rar:q.rar,job:q.job,legendaryChance:0}]:[]}};}
  function requirements(q){return q.designVersion===1?q:legacyTask(q);}
  function blocked(q){
    const h=playerHero(),r=q.rewards,slots=r.gear.reduce((n,g)=>n+g.quantity,0);
    if(q.objectives.some(o=>['potion','item'].includes(o.type)&&!SHOP.some(i=>i.id===o.key))||['potions','items'].some(k=>r[k].some(x=>!SHOP.some(i=>i.id===x.key))))return '任務需要的道具目前未開放，請稍後再領取。';
    if(h.bag.length+slots>RULES.bagCapacity)return '背包空間不足，請先整理裝備。';
    if(h.gold+r.gold>1e12||h.ore+r.ore>1e12||h.dust+r.dust>1e12||h.gems.some((v,i)=>v+(gemCountMap(r)[i]||0)+r.randomGems>1e9))return '獎勵庫存已達上限。';
    for(const [key,type] of [['materials','material'],['potions','potion'],['items','item']])for(const x of r[key])if(count({type,key:x.key})+x.quantity>1e9)return '獎勵庫存已達上限。';
    return '';
  }
  function ready(q){if(!q||q.done||playerHero().board.tasks.filter(x=>x.done).length>=4)return false;const req=requirements(q);return req.objectives.every(o=>count(o)>=o.quantity)&&!blocked(req);}
  function sideReady(q){return q&&M.eligible(q,context())&&!playerHero().claimed.includes(q.id)&&q.objectives.every(o=>count(o)>=o.quantity)&&!blocked({...q,rewards:{...q.rewards,gold:q.rewards.gold+q.rewards.goldPerTier*tier(questRegion(playerHero())),ore:q.rewards.ore+q.rewards.orePerTier*tier(questRegion(playerHero()))}});}
  function grant(r){
    const h=playerHero();h.gold+=r.gold;h.ore+=r.ore;h.dust+=r.dust;
    for(const [i,v] of Object.entries(gemCountMap(r)))h.gems[i]+=v;for(let i=0;i<r.randomGems;i++)h.gems[EmberwildGemIds.randomKind()]++;
    for(const [key,type] of [['materials','material'],['potions','potion'],['items','item']])for(const x of r[key]){const o={type,key:x.key};setCount(o,count(o)+x.quantity);}
    for(const g of r.gear)for(let i=0;i<g.quantity;i++)withHero(h,()=>addGear(gear(g.slot,g.rar,g.job)));
  }
  function transaction(q,finish){
    packParty(); // Normalize the existing shared stores before taking the transaction snapshot.
    const before=copy(party),members=party.members.map(h=>copy(h));
    const restore=(target,source,exclude=[])=>{for(const key of Object.keys(target))if(!exclude.includes(key)&&!Object.hasOwn(source,key))delete target[key];for(const key of Object.keys(source))if(!exclude.includes(key))target[key]=copy(source[key]);};
    try{for(const o of q.objectives)if(o.consume)setCount(o,count(o)-o.quantity);grant(q.rewards);finish();if(save()!==true)throw Error('儲存失敗');}
    catch(e){restore(party,before,['members']);party.members.forEach((h,i)=>restore(h,members[i]));toast('任務未能儲存，需求與獎勵已回復');return false;}
    render();return true;
  }
  globalThis.startDailyCommission=function(id){if(!ensureBoard())return false;const q=playerHero().board.tasks.find(q=>q.id===id);if(!q||q.started||q.done||playerHero().board.tasks.filter(x=>x.done).length>=4)return false;const old=q.started;q.started=true;if(save()!==true){q.started=old;return false;}render();return true;};
  globalThis.recordDailyProgress=function(type,key='',quantity=1,level=0){
    if(!party||!state||!current(playerHero().board))return;for(const q of playerHero().board.tasks){if(q.done)continue;for(const o of q.objectives)if(o.type===type&&(type!=='nearKill'||o.key===key&&level>=o.levelMin&&level<=o.levelMax))o.progress=Math.min(o.quantity,(o.progress||0)+quantity);}
  };
  function showSideQuestDialogue(q,mode,rewardSummary=''){
    const line=mode==='complete'?q?.completeDialogue:q?.acceptDialogue;
    if(!line||typeof document==='undefined')return;
    const modal=document.getElementById('modal');
    if(!modal||typeof modal.showModal!=='function')return;
    const speaker=q.npc||'營地委託人';
    const badge=mode==='complete'?'委託交付':'委託對白';
    const actionLabel=mode==='complete'?'收下謝禮':'接下委託';
    modal.dataset.view='side-quest-dialogue';
    modal.className='side-quest-dialogue-modal';
    modal.innerHTML=`<div class="side-quest-dialog"><div class="side-quest-dialog-head"><span class="tag">${badge}</span><span class="small">${esc(q.title)}</span></div><h3 class="side-quest-speaker">${esc(speaker)}</h3><p class="side-quest-line">「${esc(line)}」</p>${mode==='complete'&&rewardSummary?`<p class="side-quest-reward gold">獲得獎勵：${esc(rewardSummary)}</p>`:''}<div class="actions side-quest-dialog-actions"><button class="primary" onclick="closeModal()">${actionLabel}</button></div></div>`;
    if(!modal.open)modal.showModal();
  }
  if(typeof closeModal==='function'){
    const baseCloseModal=closeModal;
    closeModal=function(...args){
      const m=typeof document!=='undefined'?document.getElementById('modal'):null;
      if(m)m.classList.remove('side-quest-dialogue-modal');
      return baseCloseModal(...args);
    };
  }
  claimBoard=function(id){if(!ensureBoard())return false;const board=playerHero().board,q=board.tasks.find(q=>q.id===id);if(!ready(q))return false;const req=requirements(q);if(!transaction(req,()=>{q.done=true;playerHero().repeat++;}))return false;toast('每日委託完成，已領取素材獎勵');return true;};
  claimQuest=function(id){
    ensureAccountQuests();const q=design().side.find(q=>q.id===id);if(!sideReady(q)||playerHero().claimed.length>=200)return false;
    const resolved={...q,rewards:resolveRewards(q.rewards,questRegion(playerHero()))};if(blocked(resolved))return false;
    if(!transaction(resolved,()=>playerHero().claimed.push(id)))return false;
    toast('支線完成，已領取獎勵');
    showSideQuestDialogue(q,'complete',rewardText(resolved.rewards));
    return true;
  };
  globalThis.questReadyCount=function(){if(!party||!state)return 0;ensureBoard();return (current(playerHero().board)?playerHero().board.tasks.filter(ready).length:0);};
  globalThis.sideQuestReminder=function(){if(!party||!state)return {ready:0,new:0};return {ready:design().side.filter(sideReady).length,new:design().side.filter(q=>M.eligible(q,context())&&!playerHero().claimed.includes(q.id)&&!sideReady(q)&&!party.story?.flags['side_started_'+q.id]).length};};
  globalThis.dailyQuestReminder=function(){if(!party||!state)return {ready:0,new:0};return {ready:questReadyCount(),new:0};};
  globalThis.startSideQuest=function(id){const q=design().side.find(q=>q.id===id);if(!q||!M.eligible(q,context()))return false;party.story??={version:1,quests:{},flags:{},unlocks:{},vip:0,autoBuy:false};const key='side_started_'+id,old=party.story.flags[key];party.story.flags[key]=true;if(!save()){if(old===undefined)delete party.story.flags[key];else party.story.flags[key]=old;return false;}render();showSideQuestDialogue(q,'accept');return true;};
  function objectiveName(o){if(o.type==='nearKill'){const m=GAMEPLAY_SETTINGS.monsters.catalog.find(m=>m.id===o.key);return (m?.name||o.key)+' · '+(MAPS[m?.mapIndex]?.name||'未知地區');}if(o.type==='salvage')return '分解裝備件數';if(o.type==='enhance')return '成功強化次數';if(['potion','item'].includes(o.type))return itemName(o.key);if(o.type==='totalKills')return '累計擊殺';if(o.type==='kill'){const m=GAMEPLAY_SETTINGS.monsters.catalog.find(m=>m.material===o.key);return '擊敗 '+(m?.name||o.key);}if(o.type==='region')return '開放 '+(MAPS[mapRef(o.key)]?.name||o.key);if(['bossKill','eliteKill'].includes(o.type))return (o.key===-1?'全部地區':MAPS[mapRef(o.key)]?.name||o.key)+(o.type==='bossKill'?' BOSS 擊殺':' 菁英擊殺');return o.key;}
  function progressHTML(q){return `<ul class="quest-objectives">${q.objectives.map(o=>`<li class="${count(o)>=o.quantity?'quest-met':''}"><span>${esc(objectiveName(o))}</span><span>${count(o)} / ${o.quantity} ${o.consume?'· 交付消耗':'· 不消耗'}</span></li>`).join('')}</ul>`;}
  function rewardText(r){
    const list=[];for(const [k,name] of [['gold','金幣'],['ore','鍛鐵'],['dust','粉塵']])if(r[k]||r[k+'PerTier'])list.push((r[k]||0)+(r[k+'PerTier']?'＋每階 '+r[k+'PerTier']:'')+' '+name);
    if(r.randomGems)list.push('隨機寶石 ×'+r.randomGems);for(const [i,n] of Object.entries(gemCountMap(r)))if(n)list.push(GEMS[i].name+' ×'+n);
    for(const k of ['materials','potions','items'])for(const x of r[k])list.push((k==='materials'?x.key:itemName(x.key))+' ×'+x.quantity);
    for(const g of r.gear)list.push(`${g.rar===3?'傳說':RARITY[g.rar]} ${g.job===-1?'隨機職業':CLASSES[g.job].name}${g.slot===-1?'隨機部位':SLOTS[g.slot]} ×${g.quantity}`);
    return list.length?list.join(' · '):'無物品獎勵';
  }
  let sideFilter='available';globalThis.setQuestSideFilter=function(value){if(['available','locked','done','all'].includes(value)){sideFilter=value;render();}};
  questView=function(){
    ensureBoard();const h=playerHero(),board=h.board,tasks=current(board)?board.tasks:[],done=tasks.filter(q=>q.done).length;
    const daily=tasks.map(q=>{const req=requirements(q);return `<article class="card quest-design-card"><span class="tag">${q.done?'今日已完成':'進行中'}</span><h2>${esc(q.title)}</h2><p>${esc(q.description)}</p>${progressHTML(req)}<p class="gold">${esc(rewardText(req.rewards))}</p><button class="primary" onclick="claimBoard('${q.id}')" ${ready(q)?'':'disabled'}>${q.done?'今日已完成':done>=4?'今日已完成四項':'交付並領獎'}</button></article>`;}).join('');
    return heading('COMMISSIONS / 每日委託','委託')+`<section class="panel"><b>每日委託 · 今日 ${done} / 4（五選四）</b><p class="small">每天隨機五項，最多完成四項，全隊共用。台灣時間 00:00 更新；切換角色、地圖或匯入設計不會重抽。不需接取，達成條件即可交付；擊殺、分解與強化從委託刷新後計算；收集道具交付時會實際扣除。每項隨機素材獎勵已抽定。</p></section><div class="cards">${daily||'<p>目前沒有可接取的每日委託。</p>'}</div>`;
  };
  // Compact list for the left column's 總覽 page.
  globalThis.dailyCommissionSummaryHTML=function(){
    ensureBoard();const board=playerHero().board,tasks=current(board)?board.tasks:[],done=tasks.filter(q=>q.done).length;
    const rows=tasks.map(q=>{const req=requirements(q);return `<li class="dock-daily-item${q.done?' is-done':''}"><div class="dock-daily-head"><b>${esc(q.title)}</b><span class="small">${q.done?'已完成':'進行中'}</span></div>${progressHTML(req)}<p class="small gold">${esc(rewardText(req.rewards))}</p>${q.done?'':`<button class="primary" onclick="claimBoard('${q.id}')" ${ready(q)?'':'disabled'}>${done>=4?'今日已完成四項':'交付並領獎'}</button>`}</li>`;}).join('');
    if(done>=4)return `<h3>每日委託 <span class="small">4 / 4</span></h3><p class="small dock-daily-complete">今日任務已完成</p>`;
    return `<h3>每日委託 <span class="small">${done} / 4</span></h3>${rows?`<ul class="dock-daily">${rows}</ul>`:'<p class="small">目前沒有可接取的每日委託。</p>'}`;
  };
  globalThis.sideQuestListHTML=function(){const h=playerHero(),d=design();
    const counts={available:0,locked:0,done:0};
    const rows=d.side.filter(q=>q.enabled||h.claimed.includes(q.id)).map(q=>{const done=h.claimed.includes(q.id),unlocked=M.eligible(q,context()),status=done?'done':unlocked?'available':'locked';counts[status]++;return {q,done,unlocked,status};});
    const side=rows.filter(x=>sideFilter==='all'||x.status===sideFilter).map(({q,done,unlocked})=>{
      const missing=q.prerequisites.filter(id=>!h.claimed.includes(id)).map(id=>d.side.find(p=>p.id===id)?.title||id),locks=[...(!q.enabled?['任務已停用']:[]),...(q.mapIndices.length&&!q.mapIndices.map(mapRef).includes(party.map)?['需在 '+q.mapIndices.map(mapRef).map(i=>MAPS[i]?.name).join('、')]:[]),...(missing.length?['前置支線：'+missing.join('、')]:[])];
      const speaker=q.npc||'營地委託人';
      const dialogueBlock=done&&(q.acceptDialogue||q.completeDialogue)
        ?`<div class="quest-dialogue-log">${q.acceptDialogue?`<blockquote class="quest-dialogue"><span class="quest-dialogue-tag">委託</span><b>${esc(speaker)}</b>：「${esc(q.acceptDialogue)}」</blockquote>`:''}${q.completeDialogue?`<blockquote class="quest-dialogue is-complete"><span class="quest-dialogue-tag">交付</span><b>${esc(speaker)}</b>：「${esc(q.completeDialogue)}」</blockquote>`:''}</div>`
        :(!done&&unlocked&&q.acceptDialogue?`<blockquote class="quest-dialogue"><b>${esc(speaker)}</b>：「${esc(q.acceptDialogue)}」</blockquote>`:'');
      return `<article class="card quest-design-card"><span class="tag">${done?'已完成':unlocked?'一次性支線':'尚未解鎖'}</span><h2>${esc(q.title)}</h2>${q.npc?`<p class="small quest-npc">委託人：${esc(q.npc)}</p>`:''}${!done&&unlocked&&!party.story?.flags['side_started_'+q.id]&&!sideReady(q)?`<span class="quest-new quest-new-detail" aria-label="有未開始任務">NEW!</span><button onclick="startSideQuest('${q.id}')">開始任務</button>`:''}<p>${esc(q.description)}</p>${dialogueBlock}${locks.length&&!done?`<p class="small">${esc(locks.join(' · '))}</p>`:''}${progressHTML(q)}<p class="gold">${esc(rewardText(q.rewards))}${q.rewards.choice==='gearOrGems'?'（裝備／寶石二選一）':''}</p>${!done&&unlocked&&blocked(q)?`<p class="small">${esc(blocked(q))}</p>`:''}<button class="primary" onclick="claimQuest('${q.id}')" ${sideReady(q)?'':'disabled'}>${done?'已完成':unlocked?'完成並領獎':'尚未解鎖'}</button></article>`;
    }).join('');
    return `<h2>一般支線</h2><div class="actions quest-filter">${[['available','可進行'],['locked','未解鎖'],['done','已完成'],['all','全部']].map(([id,label])=>`<button class="${sideFilter===id?'primary':''}" onclick="setQuestSideFilter('${id}')">${label} ${id==='all'?rows.length:counts[id]}</button>`).join('')}</div><div class="cards">${side||'<p>此分類沒有支線。</p>'}</div>`;
  };
  globalThis.__EMBERWILD_QUESTS={design,count,ready,sideReady,resolveRewards,generate};
  const baseStart=start;start=function(...args){const out=baseStart(...args);ensureBoard();render();return out;};
  EmberwildSteps.wrap('loadParty','daily-commissions',baseLoad=>function(...args){const out=baseLoad(...args);ensureBoard();return out;});
  if(state){ensureBoard();render();}
})();
