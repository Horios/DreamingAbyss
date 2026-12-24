
/* Sale economy and configurable salvage output. */
(function installEconomyAndSalvageSystem(){
  const DEFAULT_GEAR_SELL=[2,6,18,45];
  const defaultMaterialKeys=()=>{
    const set=new Set(['鍛鐵','粉塵','以太鍛鐵','光輝碎塊','升級卷軸']);
    for(const m of (GAMEPLAY_SETTINGS_DEFAULTS?.monsters?.catalog||[]))if(m?.material)set.add(m.material);
    for(const d of (GAMEPLAY_SETTINGS_DEFAULTS?.drops?.entries||[]))if(d?.type==='material'&&d.key)set.add(d.key);
    return [...set];
  };
  const defaultMaterialPrice=k=>k==='鍛鐵'?1:['粉塵','寶石粉塵'].includes(k)?2:k==='以太鍛鐵'?15:k==='光輝碎塊'?20:k==='升級卷軸'?25:1;
  GAMEPLAY_SETTINGS_DEFAULTS.economy ??={};
  GAMEPLAY_SETTINGS_DEFAULTS.economy.equipmentSellPriceByQuality ??=DEFAULT_GEAR_SELL.slice();
  GAMEPLAY_SETTINGS_DEFAULTS.economy.materialDefaultSellPrice ??=1;
  GAMEPLAY_SETTINGS_DEFAULTS.economy.potionSellPrice ??=10;
  GAMEPLAY_SETTINGS_DEFAULTS.economy.materialPrices ??=defaultMaterialKeys().map(key=>({key,sellPrice:defaultMaterialPrice(key)}));
  GAMEPLAY_SETTINGS_DEFAULTS.equipment.salvage.extraRewards ??=[];

  EmberwildSteps.wrap('validateGameplaySettings','economy-salvage',economyValidateGameplayBase=>function(cfg){
    cfg=economyValidateGameplayBase(cfg);
    const e=cfg.economy||{},prices=e.equipmentSellPriceByQuality;
    if(!Array.isArray(prices)||prices.length!==4||prices.some(v=>!Number.isFinite(v)||v<0))throw Error('裝備販售價格必須有普通／精良／稀有／傳說 4 個非負數值');
    if(!Number.isFinite(e.materialDefaultSellPrice)||e.materialDefaultSellPrice<0||!Number.isFinite(e.potionSellPrice)||e.potionSellPrice<0)throw Error('材料／治療藥水販售價格無效');
    if(!Array.isArray(e.materialPrices))throw Error('材料販售價格表無效');
    const materialKeys=new Set();
    for(const [i,row] of e.materialPrices.entries()){
      if(!row||typeof row.key!=='string'||!row.key.trim()||materialKeys.has(row.key)||!Number.isFinite(row.sellPrice)||row.sellPrice<0)throw Error('材料販售價格資料無效：'+i);
      materialKeys.add(row.key);
    }
    const extras=cfg.equipment?.salvage?.extraRewards,types=new Set(['material','potion','item','gem']);
    if(!Array.isArray(extras))throw Error('分解額外產物必須是陣列');
    for(const [i,r] of extras.entries()){
      if(!r||!Number.isInteger(r.quality)||r.quality<0||r.quality>3||!types.has(r.type)||!Number.isInteger(r.quantity)||r.quantity<1||r.quantity>999)throw Error('分解額外產物資料無效：'+i);
      if(r.type==='material'&&(typeof r.key!=='string'||!r.key.trim()||['粉塵','鍛鐵'].includes(r.key)))throw Error('分解材料產物需要材料名稱：'+i);
      if(r.type==='item'&&!SHOP.some(x=>x.id===r.key))throw Error('分解產物指定的商店道具不存在：'+i);
      if(r.type==='gem'&&r.key!=='random'&&gemIndex(r.key)<0)throw Error('分解寶石 key 需為 random 或寶石 id：'+i);
    }
    return cfg;
  });

  const normalizeItemSellPrices=data=>{
    if(Array.isArray(data?.items))for(const item of data.items){if(!Number.isFinite(item.sellPrice)||item.sellPrice<0)item.sellPrice=Math.max(0,Math.round((Number(item.cost)||0)*.25));}
    return data;
  };
  EmberwildSteps.wrap('validateBalanceConfig','economy-salvage',economyValidateBalanceBase=>function(input){
    const copy=normalizeItemSellPrices(JSON.parse(JSON.stringify(input)));
    const out=economyValidateBalanceBase(copy);
    normalizeItemSellPrices(out);
    for(const item of out.items||[])if(!Number.isFinite(item.sellPrice)||item.sellPrice<0)throw Error('道具賣出價格無效：'+(item.id||'未知'));
    return out;
  });
  EmberwildSteps.wrap('applyBalanceConfig','economy-salvage',economyApplyBalanceBase=>function(input,{persist=true}={}){
    const copy=normalizeItemSellPrices(JSON.parse(JSON.stringify(input)));
    const out=economyApplyBalanceBase(copy,{persist:false});
    for(const item of SHOP)if(!Number.isFinite(item.sellPrice)||item.sellPrice<0)item.sellPrice=Math.max(0,Math.round((Number(item.cost)||0)*.25));
    if(persist)localStorage.setItem(BALANCE_KEY,JSON.stringify(exportableBalance()));
    if(state)render();
    return out;
  });
  for(const item of SHOP)if(!Number.isFinite(item.sellPrice)||item.sellPrice<0)item.sellPrice=Math.max(0,Math.round((Number(item.cost)||0)*.25));

  // Re-normalize the in-memory settings now that the new economy fields exist.
  try{
    const saved=balanceSourceText();
    if(saved){const parsed=JSON.parse(saved);if(parsed?.balanceSettings)GAMEPLAY_SETTINGS=normalizeGameplaySettings(parsed.balanceSettings);if(Array.isArray(parsed?.items)){const byId=new Map(parsed.items.map(x=>[x.id,x]));for(const item of SHOP){const src=byId.get(item.id);if(src&&Number.isFinite(src.sellPrice)&&src.sellPrice>=0)item.sellPrice=src.sellPrice;}}}
    else GAMEPLAY_SETTINGS=normalizeGameplaySettings(GAMEPLAY_SETTINGS);
  }catch(e){console.warn('販售／分解設定載入失敗，使用預設值',e);GAMEPLAY_SETTINGS=normalizeGameplaySettings(GAMEPLAY_SETTINGS);}

  function economySettings(){return GAMEPLAY_SETTINGS.economy;}
  function equipmentSellPrice(g){const identity=globalThis.__EMBERWILD_GEAR_CATALOGUE_KEY?.(g),custom=identity&&globalThis.__EMBERWILD_ITEM_DETAILS?.(identity.kind,identity.key)?.sellPrice;if(custom!==undefined)return custom;const q=Math.max(0,Math.min(3,gearQualityRank(g)));return Math.max(0,Math.round(Number(economySettings().equipmentSellPriceByQuality[q])||0));}
  function materialSellPrice(key){const custom=globalThis.__EMBERWILD_ITEM_DETAILS?.(key==='升級卷軸'?'item':'material',key==='升級卷軸'?'level_scroll':key)?.sellPrice;if(custom!==undefined)return custom;const e=economySettings(),row=(e.materialPrices||[]).find(x=>x.key===key);return Math.max(0,Math.round(Number(row?.sellPrice??e.materialDefaultSellPrice)||0));}
  function itemSellPrice(id){const custom=globalThis.__EMBERWILD_ITEM_DETAILS?.('item',id)?.sellPrice;if(custom!==undefined)return custom;if(id==='__potion__')return Math.max(0,Math.round(Number(economySettings().potionSellPrice)||0));const item=SHOP.find(x=>x.id===id);return Math.max(0,Math.round(Number(item?.sellPrice)||0));}
  globalThis.equipmentSellPrice=equipmentSellPrice;globalThis.materialSellPrice=materialSellPrice;globalThis.itemSellPrice=itemSellPrice;

  function materialCount(key){if(key==='鍛鐵')return state.ore;if(key==='粉塵')return state.dust;return state.materials[key]||0;}
  function setMaterialCount(key,value){value=Math.max(0,Math.floor(value));if(key==='鍛鐵')state.ore=value;else if(key==='粉塵')state.dust=value;else state.materials[key]=value;}
  globalThis.materialCount=materialCount;globalThis.setMaterialCount=setMaterialCount;

  function salvageExtraRules(g){const q=gearQualityRank(g);return (GAMEPLAY_SETTINGS.equipment.salvage.extraRewards||[]).filter(r=>r.quality===q);}
  function grantEconomyReward(type,key,quantity){
    const n=Math.max(0,Math.floor(Number(quantity)||0));if(!n)return;
    if(type==='ore')state.ore+=n;
    else if(type==='dust')state.dust+=n;
    else if(type==='potion'){const item=healPotionItems().find(x=>x.id==='heal_small')||healPotionItems()[0];if(item)setHealPotionCount(item.id,healPotionCount(item.id)+n);else state.potions+=n;}
    else if(type==='material')state.materials[key]=(state.materials[key]||0)+n;
    else if(type==='item'){const item=SHOP.find(x=>x.id===key);if(isHealPotion(item))setHealPotionCount(key,healPotionCount(key)+n);else if(item)state.consumables[key]=(state.consumables[key]||0)+n;}
    else if(type==='gem'){for(let i=0;i<n;i++){const gi=key==='random'?EmberwildGemIds.randomKind():gemIndex(key);if(GEMS[gi])state.gems[gi]=(state.gems[gi]||0)+1;}}
  }
  function salvageRewardPlan(g,includeEnhance=true){
    const identity=globalThis.__EMBERWILD_GEAR_CATALOGUE_KEY?.(g),custom=identity&&globalThis.__EMBERWILD_ITEM_DETAILS?.(identity.kind,identity.key)?.salvageRewards;
    if(EmberwildTokens.isToken(g)&&custom!==undefined)return custom.map(x=>({...x}));
    const r=update12SalvageRewards(g,includeEnhance),others=(custom??salvageExtraRules(g)).filter(x=>!['ore','dust'].includes(x.type)&&!(x.type==='material'&&['鍛鐵','粉塵'].includes(x.key)));
    return [{type:'ore',key:'',quantity:r.ore},{type:'dust',key:'',quantity:r.dust},...others.map(x=>({...x}))];
  }
  function grantSalvageRewards(g,includeEnhance=true){
    const plan=salvageRewardPlan(g,includeEnhance);for(const x of plan)grantEconomyReward(x.type,x.key,x.quantity);
    return {ore:plan.filter(x=>x.type==='ore').reduce((n,x)=>n+x.quantity,0),dust:plan.filter(x=>x.type==='dust').reduce((n,x)=>n+x.quantity,0)};
  }
  globalThis.salvageRewardPlan=salvageRewardPlan;
  globalThis.grantSalvageRewards=grantSalvageRewards;

  function sellMaterial(key,qty){if(key==='粉塵')return toast('此素材不可販售');if(globalThis.__EMBERWILD_CAN_SELL?.(key==='升級卷軸'?'item':'material',key==='升級卷軸'?'level_scroll':key)===false)return toast('此素材不可販售');const have=materialCount(key),n=Math.max(0,Math.min(have,Math.floor(Number(qty)||0)));if(n<1)return toast('請輸入要販售的數量');const unit=materialSellPrice(key),gold=state.gold;if(!Number.isSafeInteger(unit*n)||gold+unit*n>1e12)return toast('金幣已達上限，素材已保留');setMaterialCount(key,have-n);state.gold+=unit*n;if(!save()){setMaterialCount(key,have);state.gold=gold;return;}render();toast(`已販售 ${key} ×${n}，獲得 ${unit*n} 金幣`);}
  globalThis.sellMaterial=sellMaterial;
  function materialRegions(){
    const out=new Map(),catalog=new Map(monsterCatalog().map(m=>[m.id,m]));
    const add=(name,map)=>{if(!out.has(name))out.set(name,new Set());out.get(name).add(map);};
    for(const rule of GAMEPLAY_SETTINGS.drops?.entries||[]){
      if(!rule.enabled||!['material','sourceMaterial'].includes(rule.type))continue;
      for(const id of rule.sources){
        const m=catalog.get(id);if(!m||m.maxDrops===0||!rule.kinds.some(k=>k===m.kind||m.kind==='normal'&&k==='elite'))continue;
        rule.chanceByDifficulty.forEach((chance,mode)=>{
          if(chance<=0)return;
          add(rule.type==='material'?rule.key:m.kind==='boss'?bossMaterial(m.mapIndex,mode):m.material,m.mapIndex);
        });
      }
    }
    return out;
  }
  globalThis.inventoryMaterialRegions=materialRegions;

  

  inventoryTabs=function(){return `<div class="actions inventory-category-tabs">${[['equipment','裝備'],['materials','材料'],['items','道具']].map(([id,name])=>`<button class="${inventoryCategory===id?'primary':''}" onclick="setInventoryCategory('${id}')">${name}</button>`).join('')}<button onclick="showTestCodes()">兌換碼</button></div>`;};

  // Ensure exported JSON always contains the new fields, including per-item sell prices.
  EmberwildSteps.wrap('exportableBalance','economy-salvage',economyExportBase=>function(){const out=economyExportBase();out.balanceSettings=cloneGameplaySettings(GAMEPLAY_SETTINGS);out.items=SHOP.map(item=>{const {desc,...rest}=item;return {...rest,sellPrice:itemSellPrice(item.id),description:item.description||desc||''};});out.notes=[...(out.notes||[]),'economy 控制裝備／材料／治療藥水販售價格；items.sellPrice 控制各商店道具賣價。','equipment.salvage.extraRewards 可依最高詞條品質追加分解產物。'];return out;});

})();
