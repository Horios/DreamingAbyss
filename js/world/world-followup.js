
/* Compatibility fixes for dynamic maps with small custom monster pools. */
(function installWorldRuntimeFollowupFixes(){
  // The commission board promises three commissions. Custom maps may have only
  // one or two normal monsters, so cycle the available pool instead of silently
  // producing fewer tasks.

  // Saves are first hydrated before this late dynamic-world module exists. A save
  // made while standing on a newly added map would therefore fail the early
  // MAPS-length validation on the next reload. Migrate map-dependent fields and
  // hydrate once more after the dynamic map catalog is installed.
  function migrateWorldSaveForCurrentMaps(raw){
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
  }
  migrateWorldSave=migrateWorldSaveForCurrentMaps;
  try{
    const raw=globalThis.__EMBERWILD_BOOT_SAVE_RAW??localStorage.getItem(KEY);
    if(raw&&(!globalThis.__EMBERWILD_BALANCE_SOURCE||globalThis.__EMBERWILD_BALANCE_READY)){
      const migrated=migrateWorldSaveForCurrentMaps(JSON.parse(raw));
      loadParty(migrated);save();
    }
  }catch(e){
    console.warn('動態地圖套用後重新載入存檔失敗',e);
    if(!state){state=null;party=null;if(!globalThis.__EMBERWILD_BALANCE_SOURCE||globalThis.__EMBERWILD_BALANCE_READY)toast('存檔未能載入：'+e.message+'；可匯入備份。');}
  }

  // Keep the player-facing bestiary consistent with per-map BOSS switches.
  // A disabled BOSS remains visible as configured data, but is explicitly
  // labelled as disabled rather than looking like an active encounter.
})();
