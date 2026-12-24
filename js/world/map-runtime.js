/* 地圖探索的現行規則：地圖開放、任務地區、遭遇生成與擊殺獎勵。 */
(function installMapRuntime(){
  
  globalThis.canVisit=function(mi,s=state){return mapUnlocked(mi,party?party.members[0]:s);};

  questRegion=function(s=state){return (party&&Number.isInteger(party.map))?party.map:s.map;};

  spawnGroup=function(){
    const weak=heroes()[0],n=DreamingAbyssSecondsCombat.encounterSize();
    foes=[];effects=[];actorCooldowns={};supportCooldowns={};for(const h of heroes())h.shield=0;
    for(let i=0;i<n;i++){const e=makeEnemy(party.map,weak);e.id='foe-'+uid();e.rewarded=false;foes.push(e);}enemy=foes[0];
    if(typeof beginBattleStatistics==='function')beginBattleStatistics();
    note('遭遇 '+foes.length+' 隻敵人。');
  };

  globalThis.victory=function(){
    let e=enemy;if(!e)return;lastDefeatedEnemy={...e};let mode=e.difficulty||0,d=MODES[mode],r=GAMEPLAY_SETTINGS.rewards;
    state.totalKills++;state.kills[e.mat]=(state.kills[e.mat]||0)+1;if(!state.discovered.includes(e.mat))state.discovered.push(e.mat);
    const gold=EmberwildProgression.enemyGold(GAMEPLAY_SETTINGS,e.lv,e.kind,mode);
    state.gold+=gold;
    /* Monsters give no 粉塵 directly. */
    rollConfiguredDrops(e);awardEther(e);
    state.hp=Math.min(stats().hp,state.hp+stats().hp*r.postVictoryHeal);state.shield=0;note(`擊敗 ${combatEnemyName(e)}（${d.name}）· ${gold} 金幣`);enemy=null;
    save();
  };

})();
