/* Hand-painted watercolor-and-ink item artwork registry (data/art/items/*.webp).
   Replaces generic monochrome icons for all equipment, drops, gems, materials,
   potions, scrolls, vouchers and companion tokens while keeping balance-editor
   custom:* SVG overrides intact. */
(()=>{
  'use strict';
  const VERSION='20261214-v0322';
  const BASE='data/art/items/';

  const EQUIPMENT_ART={
    'form:0:0:0':'eq_form_0_0_0',
    'form:0:0:1':'eq_form_0_0_1',
    'form:0:0:2':'eq_form_0_0_2',
    'form:0:0:3':'eq_form_0_0_3',
    'form:0:1:0':'eq_form_0_1_0',
    'form:0:1:1':'eq_form_0_1_1',
    'form:0:2:0':'eq_form_0_2_0',
    'form:0:2:1':'eq_form_0_2_1',
    'form:0:3:0':'eq_form_0_3_0',
    'form:0:3:1':'eq_form_0_3_1',
    'form:1:0:0':'eq_form_1_0_0',
    'form:1:0:1':'eq_form_1_0_1',
    'form:1:0:2':'eq_form_1_0_2',
    'form:1:0:3':'eq_form_1_0_3',
    'form:1:1:0':'eq_form_1_1_0',
    'form:1:1:1':'eq_form_1_1_1',
    'form:1:2:0':'eq_form_1_2_0',
    'form:1:2:1':'eq_form_1_2_1',
    'form:1:3:0':'eq_form_1_3_0',
    'form:1:3:1':'eq_form_1_3_1',
    'form:2:0:0':'eq_form_2_0_0',
    'form:2:0:1':'eq_form_2_0_1',
    'form:2:0:2':'eq_form_2_0_2',
    'form:2:0:3':'eq_form_2_0_3',
    'form:2:1:0':'eq_form_2_1_0',
    'form:2:1:1':'eq_form_2_1_1',
    'form:2:2:0':'eq_form_2_2_0',
    'form:2:2:1':'eq_form_2_2_1',
    'form:2:3:0':'eq_form_2_3_0',
    'form:2:3:1':'eq_form_2_3_1',
    'form:3:0:0':'eq_form_3_0_0',
    'form:3:0:1':'eq_form_3_0_1',
    'form:3:2:0':'eq_form_3_2_0',
    'form:3:2:1':'eq_form_3_2_1',
    'form:3:3:0':'eq_form_3_3_0',
    'form:3:3:1':'eq_form_3_3_1',
    'form:4:0:0':'eq_form_4_0_0',
    'form:4:0:1':'eq_form_4_0_1',
    'form:4:1:0':'eq_form_4_1_0',
    'form:4:2:0':'eq_form_4_2_0',
    'form:4:2:1':'eq_form_4_2_1',
    'form:4:2:2':'eq_form_4_2_2',
    'form:4:3:0':'eq_form_4_3_0',
    'form:4:3:1':'eq_form_4_3_1',
    'form:4:3:2':'eq_form_4_3_2',
    'form:4:3:3':'eq_form_4_3_3',
    'form:4:3:4':'eq_form_4_3_4',
    'boss:0:0':'eq_boss_0_0',
    'boss:0:1':'eq_boss_0_1',
    'boss:0:2':'eq_boss_0_2',
    'boss:0:3':'eq_boss_0_3',
    'boss:1:0':'eq_boss_1_0',
    'boss:1:1':'eq_boss_1_1',
    'boss:1:2':'eq_boss_1_2',
    'boss:1:3':'eq_boss_1_3'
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
    'pursuit':'tok_pursuit',
    'arcane':'tok_arcane',
    'echo':'tok_echo',
    'hunt':'tok_hunt',
    'prayer':'tok_prayer',
    'revival':'tok_revival',
    'plunder':'tok_plunder',
    'endurance':'tok_endurance'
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
    'companion-ticket-10':'item_ticket_10',
    'companion-ticket-13':'item_ticket_13',
    'xp-voucher':'item_xp_voucher',
    'xp-voucher-mail':'item_xp_voucher',
    'voucher-xp':'item_xp_voucher',
    'voucher-gold':'item_gold_pouch'
  };

  const WEAPON_FALLBACK={
    sword:'eq_form_0_0_0',
    axe:'eq_form_0_0_1',
    hammer:'eq_form_0_0_1',
    staff:'eq_form_1_0_0',
    grimoire:'eq_form_1_0_1',
    bow:'eq_form_2_0_0',
    crossbow:'eq_form_2_0_1',
    holyStaff:'eq_form_3_0_0'
  };
  const SLOT_FALLBACK=['eq_form_0_0_0','eq_form_0_1_0','eq_form_0_2_0','eq_form_4_3_0'];

  function resolveFile(kind,key,g){
    const k=String(key??'');
    if(kind==='gem'){
      const n=Number(k);
      if(Number.isInteger(n)&&n>=0&&n<=14)return 'gem_'+n;
      return 'gem_0';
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
        const derived=g.boss!==undefined?'boss:'+g.region+':'+g.job:'form:'+(typeof equipmentFormGroup==='function'?equipmentFormGroup(g):(g.formJob??g.job??0))+':'+g.slot+':'+(g.form||0);
        if(EQUIPMENT_ART[derived])return EQUIPMENT_ART[derived];
        if(g.slot===0&&g.weaponType&&WEAPON_FALLBACK[g.weaponType])return WEAPON_FALLBACK[g.weaponType];
        if(Number.isInteger(g.slot)&&SLOT_FALLBACK[g.slot])return SLOT_FALLBACK[g.slot];
      }
      const parts=k.split(':');
      if(parts[0]==='boss'){
        const job=Number(parts[2]);
        if(Number.isInteger(job)&&job>=0&&job<=3)return 'eq_boss_0_'+job;
      }
      const slot=Number(parts[2]);
      if(Number.isInteger(slot)&&SLOT_FALLBACK[slot])return SLOT_FALLBACK[slot];
      return 'eq_form_0_0_0';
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
