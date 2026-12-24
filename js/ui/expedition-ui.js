
/* Compact expedition controls + lower-density battle journal. */
(function installExpeditionUiTidy(){

  const safeEsc=s=>esc(String(s));
  const mapCfg=mi=>globalThis.worldMapConfig(mi);
  const bossRows=mi=>globalThis.configuredBossStageRows(mi,Math.random,{preview:true});
  const fmt=n=>Math.round((Number(n)||0)*100)/100;
  function tooltip(label,text){return `<button type="button" class="icon-help" title="${safeEsc(text)}" aria-label="${safeEsc(label+'：'+text)}">?</button>`;}
  globalThis.restartExploration=function(){
    if(!party||!living().length)return toast('請先戰後恢復');
    resetEncounter();
    if(party.bossChallenge?.active)party.bossChallenge.stagePaid=false;
    toggleBattle();save();
  };

  globalThis.explorationCompactSupply=function(){
    const items=healPotionItems();
    const rows=items.length
      ? items.map(it=>`<div class="supply-row"><div class="supply-row-head"><b>${safeEsc(it.name)}</b><span class="small">庫存 ${healPotionCount(it.id)}</span></div></div>`).join('')
      : `<div class="supply-row"><div class="supply-row-head"><b>治療藥水</b><span class="small">庫存 ${state?.potions||0}</span></div></div>`;
    return `<details class="exploration-supply" open><summary>藥水庫存摘要</summary><div class="supply-list">${rows}<p class="small">補充藥水請至「城鎮 → 商店」購買；自動藥水規則請點上方「自動藥水」設定。</p></div></details>`;
  };

  function bossBlock(mi){
    const cfg=mapCfg(mi),bm=GAMEPLAY_SETTINGS.monsters.bossMeter,entry=bossProgressOf(mi),enabled=cfg?.bossEnabled!==false,active=party?.bossChallenge?.active&&party.bossChallenge.mapIndex===mi,total=enabled?bossRows(mi).reduce((n,x)=>n+(x.count||0),0):0,pct=entry.charges>=bm.maxCharges?100:Math.max(0,Math.min(100,(Number(entry.progress)||0)/bm.progressPerCharge*100));
    const defeatAction=party?.bossDefeatAction==='retry'?'retry':'explore';
    const defeatToggle=`<div class="boss-defeat-toggle"><span>戰敗時（不消耗次數）：</span><div class="boss-defeat-toggle-group" role="group" aria-label="BOSS 戰敗後行為"><button type="button" class="${defeatAction==='explore'?'primary':''}" aria-pressed="${defeatAction==='explore'}" onclick="setBossDefeatAction('explore')">自動退回一般探索</button><button type="button" class="${defeatAction==='retry'?'primary':''}" aria-pressed="${defeatAction==='retry'}" onclick="setBossDefeatAction('retry')">自動重試 BOSS</button></div></div>`;
    return `<div class="boss-compact"><div class="boss-head"><b>${active?'BOSS 關卡':'BOSS 進度'}</b><span class="tag">挑戰次數 ${entry.charges}/${bm.maxCharges}</span></div><div class="boss-meter"><span style="width:${pct}%"></span></div><div class="boss-meta"><span>下次挑戰進度 ${fmt(entry.progress)}% / ${bm.progressPerCharge}%</span><span>普通 +${bm.normalProgress}%</span><span>菁英 ×${bm.eliteMultiplier}</span><span>${total} 隻／場</span><span>戰敗不扣金幣與次數</span></div><div class="boss-actions">${active?`<button class="danger" onclick="leaveBossChallenge()" title="零懲罰離開：保留全部挑戰次數。">離開關卡（保留次數）</button>`:`<button class="primary" onclick="startBossChallenge()" ${!enabled||entry.charges<1?'disabled':''} title="${enabled?'進入本地圖 BOSS 關卡，僅在通關勝利時消耗 1 次挑戰，戰敗或撤退不扣金幣與次數。':'此地圖 BOSS 挑戰已停用。'}">挑戰 BOSS</button>`}${tooltip('BOSS 規則','普通與菁英怪擊殺累積挑戰次數。僅在成功擊敗 BOSS 時消耗 1 次，戰敗或撤退不扣金幣與次數。')}</div>${defeatToggle}</div>`;
  }

  let destinationOwner=null,destination={category:'explore',map:0,quest:''};
  function selectedDestination(){
    if(destinationOwner!==party){destinationOwner=party;destination={category:'explore',map:party.map,quest:''};}
    return destination;
  }
  globalThis.selectedExplorationCategory=()=>party?selectedDestination().category:'explore';
  // The battle page shows the BOSS meter under the destination bar when BOSS地圖 is selected.
  globalThis.explorationBossBlock=mi=>bossBlock(mi);
  globalThis.selectedExplorationMap=()=>party?selectedDestination().map:0;
  globalThis.explorationMapChoices=category=>MAPS.map((m,i)=>({m,i})).map(({m,i})=>({index:i,name:m.name,min:m.min,recommendedGearLevel:mapRecommendedGearLevel(i),unlocked:canVisit(i)}));
  globalThis.setExplorationCategory=function(category){if(!['explore','boss','quest'].includes(category))return;const d=selectedDestination();d.category=category;const maps=MAPS.map((_,i)=>i);if(category!=='quest'&&!maps.includes(d.map))d.map=maps[0]??0;render();};
  globalThis.selectExplorationMap=function(mi){const d=selectedDestination();if(!MAPS[mi])return;d.map=mi;render();};
  const busy=()=>!!__EMBERWILD_TEAMS.busy();
  globalThis.explorationStateText=function(){return running?($('modal')?.open?'視窗暫停':'探索中'):globalThis.expeditionChallengeResult?'挑戰結束':busy()?'已暫停':'已停止';};
  globalThis.currentExplorationName=function(){return party?.questChallenge?.name||(party?.bossChallenge?.active?MAPS[party.map]?.name+' · BOSS 難關':MAPS[party?.map]?.name)||'';};
  // 戰鬥頁工具列的停止鍵寫「重置」，其他頁面的快捷列寫「停止」。
  globalThis.explorationControlButtons=function(quick=false,stopLabel='停止'){
    const icon=name=>__EMBERWILD_SKILL_ICONS.svgFor('lucide:'+name,[],{size:18});
    if(running||busy()&&!globalThis.expeditionChallengeResult)return `<button class="${running?'':'primary main-action'}" onclick="toggleBattle()">${icon(running?'pause':'play')}${running?'暫停':'繼續'}</button><button onclick="stopTeamExploration()">${icon('square')}${stopLabel}</button>`;
    if(quick)return `<button onclick="setTab('battle')">${icon('play')}前往探索</button>`;
    const d=selectedDestination(),single=d.category!=='explore';
    return `<button class="primary main-action" onclick="startSelectedExploration()">${icon('play')}${single?'開始挑戰':'開始探索'}</button>`;
  };
  globalThis.startSelectedExploration=function(){
    if(running||busy()&&!globalThis.expeditionChallengeResult)return false;
    const d=selectedDestination();if(d.category==='quest')return startQuestEncounter(d.quest);
    if(!canVisit(d.map))return toast('尚未符合此地區的探索條件');
    if(!__EMBERWILD_TEAMS.valid())return toast('請先完成可探索的隊伍編成');
    if(state.bag.length>=RULES.bagCapacity)return toast('背包已滿，請先整理裝備');
    globalThis.expeditionChallengeResult=null;
    if(party.bossChallenge?.active&&d.category==='boss'&&d.map===party.map)return toggleBattle();
    chooseMap(d.map);
    if(d.category==='boss')return startBossChallenge();
    return toggleBattle();
  };
  globalThis.refreshExplorationStatus=function(){
    document.querySelectorAll('[data-exploration-state]').forEach(n=>n.textContent=explorationStateText());
    document.querySelectorAll('[data-exploration-name]').forEach(n=>n.textContent=currentExplorationName());
  };

  // 戰報欄：狀態、操作、戰鬥紀錄與即時摘要。手機上收進戰況視窗。
  globalThis.sharedBattleJournal=function(){
    if(!party)return '';
    const alive=living().length,total=heroes().length,enemies=foes.filter(e=>e.hp>0).length,allEnemies=foes.length;
    return `<section id="globalBattleJournal" class="global-battle-journal" aria-label="全隊共通戰報"><section class="mobile-journal-report"><button type="button" class="mobile-journal-toggle" aria-controls="mobileJournalBody" aria-expanded="false" onclick="toggleMobileJournal()">戰鬥紀錄</button><div class="global-journal-head"><div class="journal-title-row"><h2>全隊戰報</h2><span class="tag" data-exploration-state>${explorationStateText()}</span></div><div class="journal-summary"><b data-exploration-name>${safeEsc(currentExplorationName())}</b> · ${safeEsc(MODES[party.difficulty||0].name)} · 隊員 ${alive}/${total} · 敵人 ${enemies}/${allEnemies}</div><div class="journal-actions">${tab==='battle'?'':explorationControlButtons(true)}<button onclick="toggleBattleReport()">${battleReportPaused?'恢復戰報':'戰報暫停'}</button></div>${battleJournalStatus()}${battleJournalFilter()}</div><div id="mobileJournalBody" class="mobile-journal-body"><div id="liveLog" role="log" aria-label="即時戰鬥紀錄">${logContent()}</div></div></section>${EmberwildBattleSummary.summaryHTML()}</section>`;
  };

})();
