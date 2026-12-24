/* 讀檔前修正存檔中與地圖有關的欄位。 */
(function(){
  // 存檔中的地圖可能已不存在或尚未開放，讀檔前先修正與地圖有關的欄位。
  globalThis.migrateWorldSave=function(raw){
    const d=EmberwildSaveIds.prepareLegacy(JSON.parse(JSON.stringify(raw)),skillSaveTables().maps,skillSaveTables().jobs,skillSaveTables().forms);
    const validMap=i=>Number.isInteger(i)&&i>=0&&i<MAPS.length;
    const validBoardTask=q=>q&&validMap(q.map)&&EmberwildCommissions.validSource(q,MAPS);
    const scrubBoard=b=>{if(!b||typeof b!=='object')return;if(Array.isArray(b.tasks)){b.tasks=b.tasks.filter(validBoardTask);if(![1,2].includes(b.dailyVersion)&&b.tasks.length!==3)b.next=0;}};
    const scrubGear=g=>{if(!g||typeof g!=='object'||g.region===undefined)return;if(!validMap(g.region)||g.boss===undefined||regionFamily(g.region)!==g.boss||(g.tier!==undefined&&regionTier(g.region)!==g.tier))delete g.region;};
    const scrubHero=h=>{if(!h||typeof h!=='object')return;if(Array.isArray(h.bag))h.bag.forEach(scrubGear);scrubBoard(h.board);};
    if(d.version===3){
      if(Array.isArray(d.members))d.members.forEach(scrubHero);
      // 地圖開放只看主角的進度，夥伴跟隨主角。隊伍尚未載入，進度取自這份存檔。
      const hero=Array.isArray(d.members)?d.members[0]:null,usable=i=>validMap(i)&&!!hero&&mapUnlocked(i,hero,d);
      if(!usable(d.map)){const fallback=MAPS.findIndex((_,i)=>usable(i));d.map=fallback>=0?fallback:0;}
      if(Array.isArray(d.members))for(const h of d.members)h.map=d.map;
    }else{
      scrubHero(d);if(!validMap(d.map))d.map=0;
    }
    if(Array.isArray(d.pendingGearLoot))d.pendingGearLoot.forEach(scrubGear);
    return d;
  };
})();
