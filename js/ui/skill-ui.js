
(()=>{
const M=globalThis.__EMBERWILD_CHARACTER_LEVEL;if(!M)return;
const ICONS=globalThis.__EMBERWILD_SKILL_ICONS;
// Skill tiles use a small, consistent vocabulary. The full palette is available
// to the balance editor for explicit choices and layered compositions.
const DEFAULT_CORE_ICONS={
  '裂地斬':'sword','堅毅壁壘':'shield','反擊之刃':'sword','浴血重擊':'axeBlood','聖鋼裁決':'sword','不屈戰意':'shield',
  '火焰箭':'fire','冰霜護幕':'ice','餘燼爆發':'fire','奧術汲取':'shadow','灼熱射線':'fire','魔力迴響':'wind',
  '穿透箭':'pierce','林間休憩':'eagleEye','連射':'volley','獵手印記':'trap','疾風箭雨':'volley','生命之箭':'pierce',
  '聖光審判':'light','治癒禱言':'heal','慈光禱言':'heal','懲戒':'shadow','生命泉源':'heal','黎明聖印':'light','神聖庇護':'light'
};
const DEFAULT_SUPPORT_ICONS={
  '戰吼':'sword','守護誓言':'shield','破甲怒吼':'axe',
  '奧術共鳴':'magic','時間凝滯':'ice','元素灼印':'fire',
  '鷹眼指引':'eagleEye','獵手標記':'trap','風行庇佑':'eagleEye',
  '晨光祝福':'light','聖光庇護':'light','光明祈願':'light'
};
function inferredCoreIcon(sk,i,job=state.job){
  const meta=M.coreMeta(job,skillIdAt(job,'core',i)),explicit=meta?.iconType;
  if(explicit&&explicit!=='auto')return explicit;
  if(Object.hasOwn(DEFAULT_CORE_ICONS,sk[0]))return DEFAULT_CORE_ICONS[sk[0]];
  if(sk[5]==='heal')return 'heal';
  if(sk[5]==='shield')return 'shield';
  if(job===0){
    const weapon=(meta?.weaponTypes||[]).find(w=>['sword','axe','hammer'].includes(w))||'sword';
    if(sk[5]==='drain')return weapon==='axe'?'axeBlood':'swordBlood';
    return weapon;
  }
  if(job===2)return sk[1]==='proc'?'volley':'pierce';
  const element=coreSkillElement(job,skillIdAt(job,'core',i));
  if(['fire','ice','wind','light','shadow'].includes(element))return element;
  if(sk[5]==='drain')return 'blood';
  return 'magic';
}
function inferredSupportIcon(sk,job=state.job){
  const explicit=sk?.iconType;if(explicit&&explicit!=='auto')return explicit;
  if(Object.hasOwn(DEFAULT_SUPPORT_ICONS,sk?.name))return DEFAULT_SUPPORT_ICONS[sk.name];
  if(job===2)return ['fracture','weaken'].includes(sk?.kind)?'trap':'eagleEye';
  if(job===0)return sk?.kind==='guard'?'shield':'sword';
  if(['fire','ice','wind','light','shadow'].includes(sk?.element))return sk.element;
  if(sk?.kind==='regen')return 'heal';
  if(sk?.kind==='guard')return 'shield';
  return 'magic';
}
function skillIconHTML(type,options={},inline=false){
  const definitions=M.iconDefinitions(),custom=typeof type==='string'&&type.startsWith('custom:')&&definitions.some(icon=>icon.id===type.slice(7));
  const key=ICONS.hasIcon(type)||ICONS.isLucideReference(type)||custom?type:'magic',tone=ICONS.toneByKey[key]||'neutral';
  return `<span class="skill-icon-glyph ${custom?'icon-custom':ICONS.isLucideReference(key)?'icon-lucide':'icon-'+key} tone-${tone}" aria-hidden="true"${inline?' style="display:inline-grid;vertical-align:middle;margin-right:6px"':''}>${ICONS.svgFor(key,definitions,options)}</span>`;
}
// Rows and loadouts share the tile icon vocabulary, independent of the actor
// currently selected elsewhere. Auto icons stay compact; configured appearance
// keeps its own size unless a small loadout preview explicitly requests one.
function skillIconFor(job,kind,index,options={}){
  const painted=globalThis.EmberwildSkillArt?.skillIconFor?.(job,kind,index);
  if(painted)return painted;
  const sk=kind==='core'?CLASSES[job]?.skills?.[index]:kind==='support'?SUPPORT[job]?.[index]:null;
  if(!sk)return '';
  const meta=kind==='core'?M.coreMeta(job,skillIdAt(job,'core',index)):sk;
  const type=kind==='core'?inferredCoreIcon(sk,index,job):inferredSupportIcon(sk,job);
  const size=meta?.iconType&&meta.iconType!=='auto'?{}:{size:24};
  return skillIconHTML(type,{...size,...options,color:globalThis.__EMBERWILD_ICON_COLOR?.('skill',kind+':'+job+':'+index)||options.color},true);
}

globalThis.__EMBERWILD_SKILL_UI={skillIcon:skillIconFor};
})();
