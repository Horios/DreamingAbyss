/* Hand-painted watercolor-and-ink skill artwork registry (data/art/skills/*.webp).
   Replaces generic monochrome icons across 技能配置, 技能圖鑑, 裝備技能格, 被動技能管理,
   and 夥伴技能 while keeping balance-editor custom:* SVG overrides intact. */
(()=>{
  'use strict';
  const VERSION='20261215-v0325';
  const BASE='data/art/skills/';

  // 技能 id → 圖檔。沒列在這裡的新技能依名稱關鍵字與屬性挑選。
  const SKILL_ART={
    'warrior-unyielding':'sk_unyielding',
    'warrior-armor-break-roar':'sk_sunder_roar',
    'mage-searing-ray':'sk_scorching_ray',
    'archer-freeze-trap':'sk_frost_trap',
    'priest-healing-prayer':'sk_healing_prayer',
    'irene-mercy-prayer':'sk_healing_prayer',
    'irene-sanctuary':'sk_divine_aegis',
    'lorne-veteran-respite':'sk_veteran_respite',
    'warrior-taunt':'sk_taunt',
    'warrior-heavy-strike':'sk_heavy_strike',
    'mage-fireball':'sk_fireball',
    'mage-curse':'sk_shadow_claw',
    'archer-multishot':'sk_rapid_shot',
    'priest-holy-light':'sk_holy_light',
    'tutorial_echo':'sk_pursuit',
    'archer-arrow-rain':'sk_arrow_rain',
    'priest-holy-prison':'sk_holy_prison',
    'wolf-double-bite':'sk_wolf_howl',
    'living-core-renewal':'sk_vine_entangle',
    'gel-mending':'sk_gel_mending',
    'ancient-heart-revival':'sk_ancient_heart',
    'lorne-provoke':'sk_taunt',
    'irene-resurrection':'sk_revive',
    'boss-summon-treants':'sk_summon_treant',
    'boss-entangle':'sk_vine_entangle',
    'venom-arrow':'sk_poison_arrow',
    'pickpocket':'sk_pickpocket',
    'sand-call':'sk_sand_call',
    'boss-earth-tremor':'sk_earth_tremor',
    'stone-heart-shield':'sk_stone_heart'
  };

  function resolveFile(sk){
    if(!sk)return 'sk_active_strike';
    if(SKILL_ART[sk.id])return SKILL_ART[sk.id];
    const name=String(sk.name||'').trim();
    // Keyword fallbacks for any newly added or localized skills
    if(/火|焰|燼|燃|炎/.test(name))return 'sk_fireball';
    if(/冰|霜|寒|凍/.test(name))return 'sk_frost_nova';
    if(/雷|電|閃/.test(name))return 'sk_lightning_arc';
    if(/毒|劇毒/.test(name))return 'sk_poison_fang';
    if(/暗|影|咒|痛|恐/.test(name))return 'sk_shadow_claw';
    if(/聖|光|黎明|晨|祈/.test(name))return 'sk_holy_light';
    if(/癒|治|生|泉|復|血/.test(name))return 'sk_heal';
    if(/箭|射|狙|鷹/.test(name))return 'sk_pierce_arrow';
    if(/陷阱|繩|縛/.test(name))return 'sk_snare_trap';
    if(/藤|木|樹|林|自然/.test(name))return 'sk_vine_entangle';
    if(/狼|吼|嘯/.test(name))return 'sk_wolf_howl';
    if(/盾|壁|護|守|減傷/.test(name))return 'sk_bastion';
    if(/斬|刃|劍|斧|擊|破/.test(name))return 'sk_cleave';
    if(/奧|魔|法|星/.test(name))return 'sk_generic_magic';
    if(/旗|戰意|鼓舞/.test(name))return 'sk_battle_banner';
    if(/卷|書|印|符/.test(name))return 'sk_holy_scroll';
    if(sk.type==='passive')return sk.kind==='debuff'?'sk_agony_spread':'sk_passive_aura';
    const el=sk.element;
    if(el==='fire')return 'sk_fire_bolt';
    if(el==='ice')return 'sk_ice_bolt';
    if(el==='wind')return 'sk_wind_blessing';
    if(el==='light')return 'sk_holy_light';
    if(el==='shadow')return 'sk_dread';
    return 'sk_active_strike';
  }

  function toneOf(sk){
    if(!sk)return 'tone-active';
    if(sk.type==='passive')return 'tone-passive';
    if(sk.type==='proc'||sk.adapter?.kind==='proc')return 'tone-proc';
    if(sk.type==='support')return 'tone-support';
    return 'tone-active';
  }

  function imgHTML(file,tone='tone-active',inline=false){
    const style=inline?' style="display:inline-grid;vertical-align:middle;margin-right:6px"':'';
    return `<span class="skill-icon-glyph skill-art-glyph ${tone}" data-skill-art="${file}" aria-hidden="true"${style}><img class="skill-art-img" src="${BASE}${file}.webp?v=${VERSION}" alt="" decoding="async" draggable="false" referrerpolicy="no-referrer" onerror="if(!this.dataset.r){this.dataset.r='1';this.src=this.src.split('?')[0]+'?v=${VERSION}&r='+Date.now();}"></span>`;
  }

  function hasCustomEditorSvg(sk){
    return typeof sk?.iconType==='string'&&sk.iconType.startsWith('custom:');
  }

  function renderSkillIcon(sk,inline=false){
    if(!sk||hasCustomEditorSvg(sk))return '';
    return imgHTML(resolveFile(sk),toneOf(sk),inline);
  }

  globalThis.EmberwildSkillArt={icon:renderSkillIcon};
})();
