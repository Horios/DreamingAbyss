/* Hand-painted watercolor-and-ink item artwork registry (data/art/items/*.webp).
   Replaces generic monochrome icons for all equipment, drops, gems, materials,
   potions, scrolls, vouchers and companion tokens while keeping balance-editor
   custom:* SVG overrides intact. */
(()=>{
  'use strict';
  const VERSION='20261214-v0322';
  const BASE='data/art/items/';

  const EQUIPMENT_ART={
    'form:long-sword':'eq_long-sword',
    'form:great-axe':'eq_great-axe',
    'form:wild-steel-sword':'eq_wild-steel-sword',
    'form:rockbreaker-axe':'eq_rockbreaker-axe',
    'form:iron-armor':'eq_iron-armor',
    'form:wasteland-heavy-armor':'eq_wasteland-heavy-armor',
    'form:leather-shield':'eq_leather-shield',
    'form:cast-steel-shield':'eq_cast-steel-shield',
    'form:wooden-bracer':'eq_wooden-bracer',
    'form:forged-iron-bracer':'eq_forged-iron-bracer',
    'form:wooden-staff':'eq_wooden-staff',
    'form:crystal-orb':'eq_crystal-orb',
    'form:sandcrystal-staff':'eq_sandcrystal-staff',
    'form:rune-orb':'eq_rune-orb',
    'form:cloth-robe':'eq_cloth-robe',
    'form:sandwalker-robe':'eq_sandwalker-robe',
    'form:spellbook':'eq_spellbook',
    'form:wild-grimoire':'eq_wild-grimoire',
    'form:hardwood-sigil':'eq_hardwood-sigil',
    'form:crystal-sand-sigil':'eq_crystal-sand-sigil',
    'form:longbow':'eq_longbow',
    'form:hand-crossbow':'eq_hand-crossbow',
    'form:windhunter-bow':'eq_windhunter-bow',
    'form:rapid-crossbow':'eq_rapid-crossbow',
    'form:leather-vest':'eq_leather-vest',
    'form:windrunner-armor':'eq_windrunner-armor',
    'form:leather-quiver':'eq_leather-quiver',
    'form:reinforced-quiver':'eq_reinforced-quiver',
    'form:wooden-ring':'eq_wooden-ring',
    'form:forged-copper-ring':'eq_forged-copper-ring',
    'form:scepter':'eq_scepter',
    'form:holy-silver-scepter':'eq_holy-silver-scepter',
    'form:holy-emblem':'eq_holy-emblem',
    'form:silver-emblem':'eq_silver-emblem',
    'form:bracelet':'eq_bracelet',
    'form:spirit-stone-bracelet':'eq_spirit-stone-bracelet',
    'form:vine-staff':'eq_vine-staff',
    'form:eagle-feather-sword':'eq_eagle-feather-sword',
    'form:living-core-talisman':'eq_living-core-talisman',
    'form:ancient-heart-bracer':'eq_ancient-heart-bracer',
    'form:venom-quiver':'eq_venom-quiver',
    'form:journey-charm':'eq_journey-charm',
    'form:wolf-fang-pendant':'eq_wolf-fang-pendant',
    'form:gel-charm':'eq_gel-charm',
    'form:thief-gloves':'eq_thief-gloves',
    'form:stone-heart':'eq_stone-heart',
    'boss:map-nameless-forest:warrior':'eq_boss_0_0',
    'boss:map-nameless-forest:mage':'eq_boss_0_1',
    'boss:map-nameless-forest:archer':'eq_boss_0_2',
    'boss:map-nameless-forest:priest':'eq_boss_0_3',
    'boss:map-outer-wilds:warrior':'eq_boss_1_0',
    'boss:map-outer-wilds:mage':'eq_boss_1_1',
    'boss:map-outer-wilds:archer':'eq_boss_1_2',
    'boss:map-outer-wilds:priest':'eq_boss_1_3'
  };

  const MATERIAL_ART={
    '鍛鐵':'mat_iron',
    '粉塵':'mat_dust',
    '以太鍛鐵':'mat_aether_iron',
    '光輝碎塊':'mat_radiant_shard',
    '寶石粉塵':'mat_gem_dust',
    '黏稠凝膠':'mat_slime_gel',
    '完整狼牙':'mat_wolf_fang',
    '活性樹芯':'mat_living_core',
    '古木年輪':'mat_tree_ring',
    '【困難】古木年輪':'mat_tree_ring_hard',
    '【地獄】古木年輪':'mat_tree_ring_hell',
    '毒蛇之牙':'mat_viper_fang',
    '劫匪銅幣':'mat_bandit_coin',
    '裹沙之羽':'mat_sand_feather',
    '魔力石塊':'mat_mana_stone',
    '【困難】魔力石塊':'mat_mana_stone_hard',
    '【地獄】魔力石塊':'mat_mana_stone_hell',
    '女神恩賜－荒野':'mat_goddess_blessing_wilderness'
  };

  const TOKEN_ART={
    'berserk':'tok_berserk',
    'guardian':'tok_guardian',
    'prayer':'tok_prayer'
  };

  const ITEM_ART={
    'imbue_fire':'item_imbue_fire',
    'ward_fire':'item_ward_fire',
    'elementTonic_fire':'item_tonic_fire',
    'imbue_ice':'item_imbue_ice',
    'ward_ice':'item_ward_ice',
    'elementTonic_ice':'item_tonic_ice',
    'imbue_wind':'item_imbue_wind',
    'ward_wind':'item_ward_wind',
    'elementTonic_wind':'item_tonic_wind',
    'imbue_light':'item_imbue_light',
    'ward_light':'item_ward_light',
    'elementTonic_light':'item_tonic_light',
    'imbue_shadow':'item_imbue_shadow',
    'ward_shadow':'item_ward_shadow',
    'elementTonic_shadow':'item_tonic_shadow',
    'exp_100_30m':'item_exp_boost',
    'drop_50_30m':'item_drop_boost',
    'heal_small':'item_heal_small',
    'heal_small_vip':'item_heal_small_vip',
    'heal_greater':'item_heal_greater',
    'heal_greater_vip':'item_heal_greater_vip',
    'heal_supreme':'item_heal_supreme',
    'heal_supreme_vip':'item_heal_supreme_vip',
    'level_scroll':'item_level_scroll',
    'companion-ticket-lorne':'item_ticket_10',
    'companion-ticket-irene':'item_ticket_13',
    'xp-voucher':'item_xp_voucher',
    'xp-voucher-mail':'item_xp_voucher',
    'voucher-xp':'item_xp_voucher',
    'voucher-gold':'item_gold_pouch'
  };

  const WEAPON_FALLBACK={
    sword:'eq_long-sword',
    axe:'eq_great-axe',
    hammer:'eq_great-axe',
    staff:'eq_wooden-staff',
    grimoire:'eq_crystal-orb',
    bow:'eq_longbow',
    crossbow:'eq_hand-crossbow',
    holyStaff:'eq_scepter'
  };
  const SLOT_FALLBACK=['eq_long-sword','eq_iron-armor','eq_leather-shield','eq_journey-charm'];

  // 沒有專屬圖的首領裝備（新地圖）依職業顯示第一張地圖的首領圖，圖鑑與實際裝備一致。
  function bossFallback(key){
    const parts=key.split(':'),job=parts[0]==='boss'?CLASSES.findIndex(c=>c.id===parts[2]):-1;
    return job>=0&&job<=3?'eq_boss_0_'+job:null;
  }

  function resolveFile(kind,key,g){
    const k=String(key??'');
    if(kind==='gem'){
      return 'gem_'+Math.max(0,EmberwildGemIds.index(k));
    }
    if(kind==='material'){
      if(MATERIAL_ART[k])return MATERIAL_ART[k];
      if(/年輪/.test(k))return /地獄/.test(k)?'mat_tree_ring_hell':/困難/.test(k)?'mat_tree_ring_hard':'mat_tree_ring';
      if(/魔力石塊/.test(k))return /地獄/.test(k)?'mat_mana_stone_hell':/困難/.test(k)?'mat_mana_stone_hard':'mat_mana_stone';
      if(/牙|骨/.test(k))return 'mat_wolf_fang';
      if(/膠/.test(k))return 'mat_slime_gel';
      if(/樹芯|木/.test(k))return 'mat_living_core';
      if(/粉塵/.test(k))return 'mat_dust';
      if(/鐵|礦/.test(k))return 'mat_iron';
      return 'item_crate_fallback';
    }
    if(kind==='token'){
      return TOKEN_ART[k]||'tok_guardian';
    }
    if(kind==='item'){
      if(ITEM_ART[k])return ITEM_ART[k];
      if(k.startsWith('region-voucher'))return 'item_region_voucher';
      if(k.startsWith('xp-voucher'))return 'item_xp_voucher';
      if(k.startsWith('companion-ticket-'))return 'item_ticket_10';
      return 'item_crate_fallback';
    }
    if(kind==='equipment'){
      if(g?.unidentified)return 'item_unidentified';
      if(!k&&g&&!g.id&&g.form===undefined&&g.boss===undefined)return 'item_unidentified';
      if(EQUIPMENT_ART[k])return EQUIPMENT_ART[k];
      if(g){
        const derived=g.boss!==undefined?'boss:'+(GAMEPLAY_SETTINGS?.maps?.catalog?.[g.region]?.id??g.region)+':'+(CLASSES[g.job]?.id??g.job):(EmberwildDropRework.formKey(typeof equipmentFormGroup==='function'?equipmentFormGroup(g):(g.formJob??g.job??0),g.slot,g.form||0)||'form:'+(g.formJob??g.job??0)+':'+g.slot+':'+(g.form||0));
        if(EQUIPMENT_ART[derived])return EQUIPMENT_ART[derived];
        const boss=bossFallback(derived);if(boss)return boss;
        if(g.slot===0&&g.weaponType&&WEAPON_FALLBACK[g.weaponType])return WEAPON_FALLBACK[g.weaponType];
        if(Number.isInteger(g.slot)&&SLOT_FALLBACK[g.slot])return SLOT_FALLBACK[g.slot];
      }
      const parts=k.split(':'),boss=bossFallback(k);if(boss)return boss;
      const slot=Number(parts[2]);
      if(Number.isInteger(slot)&&SLOT_FALLBACK[slot])return SLOT_FALLBACK[slot];
      return 'eq_long-sword';
    }
    return null;
  }

  function imgHTML(file){
    return `<img class="item-art-img" src="${BASE}${file}.webp?v=${VERSION}" alt="" decoding="async" draggable="false" referrerpolicy="no-referrer">`;
  }

  function hasCustomEditorSvg(kind,key){
    const row=globalThis.__EMBERWILD_ITEM_DETAILS?.(kind,key);
    return typeof row?.iconType==='string'&&row.iconType.startsWith('custom:');
  }

  const baseInventoryIcon=globalThis.__EMBERWILD_INVENTORY_ICON;
  globalThis.__EMBERWILD_INVENTORY_ICON=function(kind,key,fallback,options={}){
    if(hasCustomEditorSvg(kind,key)&&baseInventoryIcon)return baseInventoryIcon(kind,key,fallback,options);
    const file=resolveFile(kind,key,options?.gear);
    if(file)return imgHTML(file);
    return baseInventoryIcon?baseInventoryIcon(kind,key,fallback,options):'';
  };

  const P=globalThis.__EMBERWILD_ITEM_PRESENTATION;
  if(P&&typeof P.icon==='function'){
    const baseIcon=P.icon;
    P.icon=function(kind,key,g){
      if(hasCustomEditorSvg(kind,key))return baseIcon(kind,key,g);
      const file=resolveFile(kind,key,g);
      if(file){
        const html=imgHTML(file);
        return globalThis.__EMBERWILD_GEAR_SKILL_ICON?.(g,html)||html;
      }
      return baseIcon(kind,key,g);
    };
  }

  globalThis.EmberwildItemArt={
    version:VERSION,
    resolve:resolveFile,
    imgHTML,
    files:{
      equipment:EQUIPMENT_ART,
      material:MATERIAL_ART,
      token:TOKEN_ART,
      item:ITEM_ART
    }
  };
})();
