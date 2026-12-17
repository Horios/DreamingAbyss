/* Hand-painted watercolor-and-ink skill artwork registry (data/art/skills/*.webp).
   Replaces generic monochrome icons across 技能配置, 技能圖鑑, 裝備技能格, 被動技能管理,
   and 夥伴技能 while keeping balance-editor custom:* SVG overrides intact. */
(()=>{
  'use strict';
  const VERSION='20261215-v0325';
  const BASE='data/art/skills/';

  const NAME_ART={
    // Warrior / Guardian
    '裂地斬':'sk_cleave',
    '堅毅壁壘':'sk_bastion',
    '反擊之刃':'sk_riposte',
    '浴血重擊':'sk_blood_strike',
    '聖鋼裁決':'sk_steel_judgment',
    '不屈戰意':'sk_unyielding',
    '狂亂嘲諷':'sk_frenzied_taunt',
    '嘲諷':'sk_taunt',
    '挑釁':'sk_taunt',
    '減傷':'sk_guard',
    '重擊':'sk_heavy_strike',
    '戰吼':'sk_war_cry',
    '守護誓言':'sk_vow_guard',
    '破甲怒吼':'sk_sunder_roar',
    '順勢斬':'sk_cleave_sweep',
    '追擊':'sk_pursuit',
    '攻擊強化':'sk_atk_boost',
    '老兵喘息':'sk_veteran_respite',

    // Mage
    '火焰箭':'sk_fire_bolt',
    '冰霜護幕':'sk_frost_veil',
    '餘燼爆發':'sk_ember_burst',
    '奧術汲取':'sk_arcane_siphon',
    '灼熱射線':'sk_scorching_ray',
    '魔力迴響':'sk_mana_echo',
    '變形術':'sk_polymorph',
    '變形':'sk_polymorph',
    '冰霜新星':'sk_frost_nova',
    '寒冰箭':'sk_ice_bolt',
    '火球術':'sk_fireball',
    '火球':'sk_fireball',
    '奧術共鳴':'sk_arcane_resonance',
    '時間凝滯':'sk_time_stasis',
    '元素灼印':'sk_elemental_brand',
    '魔力循環':'sk_mana_cycle',

    // Ranger / Archer
    '穿透箭':'sk_pierce_arrow',
    '林間休憩':'sk_forest_rest',
    '連射':'sk_rapid_shot',
    '獵手印記':'sk_hunter_mark',
    '疾風箭雨':'sk_gale_volley',
    '生命之箭':'sk_life_arrow',
    '冰凍陷阱':'sk_frost_trap',
    '變形陷阱':'sk_polymorph_trap',
    '狙擊':'sk_snipe',
    '繩索陷阱':'sk_snare_trap',
    '箭雨':'sk_arrow_rain',
    '鷹眼指引':'sk_eagle_eye',
    '獵手標記':'sk_hunter_tag',
    '風行庇佑':'sk_wind_blessing',
    '防禦強化':'sk_def_boost',
    '治療強化':'sk_heal_boost',

    // Cleric / Priest
    '聖光審判':'sk_holy_judgment',
    '治癒禱言':'sk_healing_prayer',
    '慈光禱言':'sk_healing_prayer',
    '懲戒':'sk_smite',
    '生命泉源':'sk_life_spring',
    '黎明聖印':'sk_dawn_seal',
    '神聖庇護':'sk_divine_aegis',
    '植入恐怖':'sk_dread',
    '聖光':'sk_holy_light',
    '治療':'sk_heal',
    '癒合':'sk_mend',
    '神聖光牢':'sk_holy_prison',
    '復活':'sk_revive',
    '晨光祝福':'sk_morning_blessing',
    '聖光庇護':'sk_light_shelter',
    '光明祈願':'sk_radiant_wish',
    '苦痛蔓延':'sk_agony_spread',

    // Monster / Equipment / Companion
    '凝膠緩衝':'sk_gel_guard',
    '野狼怒吼':'sk_wolf_howl',
    '藤蔓纏繞':'sk_vine_entangle',
    '纏藤':'sk_vine_entangle',
    '修復凝膠':'sk_gel_mending',
    '古木之心':'sk_ancient_heart',
    '召喚樹精':'sk_summon_treant',
    '毒箭':'sk_poison_arrow',
    '順手牽羊':'sk_pickpocket',
    '喚沙':'sk_sand_call',
    '石心庇護':'sk_stone_heart',
    '大地震顫':'sk_earth_tremor'
  };

  function resolveFile(sk){
    if(!sk)return 'sk_active_strike';
    const name=String(sk.name||'').trim();
    if(name&&NAME_ART[name])return NAME_ART[name];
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

  function renderLegacySkillIcon(job,kind,index){
    const raw=kind==='core'?globalThis.CLASSES?.[job]?.skills?.[index]:kind==='support'?globalThis.SUPPORT?.[job]?.[index]:null;
    if(!raw)return '';
    const meta=kind==='core'?globalThis.__EMBERWILD_CHARACTER_LEVEL?.coreMeta?.(job,skillIdAt(job,'core',index)):raw;
    if(hasCustomEditorSvg(meta))return '';
    const name=kind==='core'?raw[0]:raw.name;
    const type=kind==='core'?(raw[1]==='proc'?'proc':'active'):'support';
    return imgHTML(resolveFile({name,type,element:raw?.element}),toneOf({type}),true);
  }

  // Hook canonical skill system UI (技能配置, 技能圖鑑, 被動管理, 裝備技能格, 夥伴技能)
  const SUI=globalThis.__EMBERWILD_SKILL_SYSTEM_UI;
  if(SUI&&typeof SUI.icon==='function'){
    const baseIcon=SUI.icon;
    SUI.icon=function(sk){
      return renderSkillIcon(sk,false)||baseIcon(sk);
    };
  }

  // Hook legacy/team skill UI (隊伍配置、舊版夥伴技能清單)
  const UI=globalThis.__EMBERWILD_SKILL_UI;
  if(UI&&typeof UI.skillIcon==='function'){
    const baseSkillIcon=UI.skillIcon;
    UI.skillIcon=function(job,kind,index,options={}){
      return renderLegacySkillIcon(job,kind,index)||baseSkillIcon(job,kind,index,options);
    };
  }

  globalThis.EmberwildSkillArt={
    version:VERSION,
    resolve:resolveFile,
    icon:renderSkillIcon,
    skillIconFor:renderLegacySkillIcon,
    imgHTML,
    files:NAME_ART
  };
})();
