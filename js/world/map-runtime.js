/* 地圖探索的現行規則：地圖開放、任務地區、遭遇生成與擊殺獎勵。
   原本與已刪除的最終關卡寫在同一檔（final-map.js），v0.333 起只保留一般地圖。 */
(function installMapRuntime(){
  const singleCanVisit=function(mi,s=state){return mapUnlocked(mi,s);};
  solo.canVisit=singleCanVisit;
  canVisit=function(mi,s=state){return party?singleCanVisit(mi,party.members[0]):singleCanVisit(mi,s);};

  questRegion=function(s=state){return (party&&Number.isInteger(party.map))?party.map:s.map;};

  spawnGroup=function(){
    const weak=heroes()[0],n=DreamingAbyssSecondsCombat.encounterSize();
    foes=[];effects=[];actorCooldowns={};supportCooldowns={};for(const h of heroes())h.shield=0;
    for(let i=0;i<n;i++){const e=makeEnemy(party.map,weak);e.id='foe-'+uid();e.rewarded=false;foes.push(e);}enemy=foes[0];
    if(typeof beginBattleStatistics==='function')beginBattleStatistics();
    note('遭遇 '+foes.length+' 隻敵人。');
  };

  victory=function(){
    let e=enemy;if(!e)return;lastDefeatedEnemy={...e};let mode=e.difficulty||0,d=MODES[mode],r=GAMEPLAY_SETTINGS.rewards;
    state.totalKills++;state.kills[e.mat]=(state.kills[e.mat]||0)+1;if(!state.discovered.includes(e.mat))state.discovered.push(e.mat);
    const gold=EmberwildProgression.enemyGold(GAMEPLAY_SETTINGS,e.lv,e.kind,mode);
    state.gold+=gold;
    /* v0.206: no direct 粉塵 from monsters (the former per-kill base material). */
    rollConfiguredDrops(e);awardEther(e);
    state.hp=Math.min(stats().hp,state.hp+stats().hp*r.postVictoryHeal);state.shield=0;note(`擊敗 ${combatEnemyName(e)}（${d.name}）· ${gold} 金幣`);enemy=null;
    save();
  };solo.victory=victory;

  if(typeof showRegionBestiary==='function'){
    showRegionBestiary=function(){
      const mi=party.map,m=MAPS[mi],mc=typeof worldMapConfig==='function'?worldMapConfig(mi):null;
      const normalRows=m.mobs.map(x=>`<p><b>${esc(x[0])}</b> · ${ELEMENTS[species.get(x[2])?.element||'physical']}／${RACES[species.get(x[2])?.race||'beast']}<br>專屬掉落：${esc(x[2])}</p>`).join('');
      const bossEnabled=mc?.bossEnabled!==false,bossRow=m.boss?.[0]?`<p><b>${esc(m.boss[0])}</b> · ${ELEMENTS[species.get(m.boss[2])?.element||'physical']}／${RACES[species.get(m.boss[2])?.race||'beast']} ${bossEnabled?'':'<span class="tag">遭遇已停用</span>'}<br>專屬掉落：${esc(m.boss[2])}</p>`:'';
      $('modal').innerHTML=`<h2>${esc(m.name)} · 怪物與掉落</h2>${normalRows}${bossRow}<button onclick="closeModal()">關閉</button>`;$('modal').showModal();
    };
  }

  if(state&&party){resetEncounter();save();render();}
})();
