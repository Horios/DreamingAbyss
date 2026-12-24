'use strict';
// Presentation-only functions used by core-game.js.
function meter(n,max,cls=''){return `<div class="bar ${cls}"><i style="width:${Math.max(0,Math.min(100,n/max*100))}%"></i></div>`;}
function battleShieldValue(target){
  if(!target)return 0;
  if(target===state)return Math.max(0,Number(state.shield)||0);
  const own=Math.max(0,Number(target.shield)||0);
  const polymorph=Math.max(0,Number(globalThis.EmberwildControlState?.states?.[target.id]?.polymorph?.shield)||0);
  return Math.max(own,polymorph);
}
function battleHealthMeter(hp,max,shield=0){
  max=Math.max(1,Number(max)||1);
  hp=Math.max(0,Math.min(max,Number(hp)||0));
  shield=Math.max(0,Number(shield)||0);
  const hpPct=Math.max(0,Math.min(100,hp/max*100));
  const shieldPct=Math.max(0,Math.min(100,shield/max*100));
  return `<div class="battle-health-bar" role="img" aria-label="生命 ${Math.ceil(hp)} / ${Math.ceil(max)}${shield>0?'，護盾 '+Math.ceil(shield):''}"><i class="battle-health-fill" style="width:${hpPct}%"></i>${shieldPct>0?`<i class="battle-shield-fill" style="width:${shieldPct}%"></i>`:''}</div>`;
}

function pixel(index,extra=''){return '';}

function creationSkillPreview(job){
  const api=globalThis.__EMBERWILD_SKILLS;
  if(api){const rows=api.system().classRules.find(r=>r.job===job).initial;return `<section class="creation-skill-preview" aria-label="${esc(CLASSES[job].name)}技能預覽"><h3>初始技能（精簡原生技）</h3><ul>${rows.map(row=>{const sk=api.byId(row.skillId);return `<li><b>${esc(sk.name)}</b><span class="creation-skill-meta">主動 · 人物 Lv.${Math.max(1,Number(row.level)||1)}</span><p>${esc(sk.description||'')}</p></li>`;}).join('')}</ul></section>`;}
  const skills=CLASSES[job].skills.filter(sk=>sk[6]?.partnerId==null).slice(0,3);
  if(!skills.length)return '';
  return `<section class="creation-skill-preview" aria-label="${esc(CLASSES[job].name)}技能預覽"><h3>技能預覽</h3><ul>${skills.map(sk=>{
    const meta=sk[6]||{},type=meta.activation||sk[1],requirements=Number(sk[2])>1?[`人物等級 Lv.${Number(sk[2])}`]:[];
    return `<li><b>${esc(sk[0])}</b><span class="creation-skill-meta">${esc(({active:'主動',proc:'普攻觸發',passive:'被動'})[type]||type)} · ${esc(requirements.join('／'))}</span>${meta.description?`<p>${esc(meta.description)}</p>`:''}</li>`;
  }).join('')}</ul></section>`;
}

function renderPage(){if(!state){$('app').innerHTML=`<section class="start"><span class="eyebrow">DREAMING ABYSS · 選擇你的遠征者</span><div class="cards">${CLASSES.map((c,i)=>`<article class="card"><div class="class-art">${pixel(i)}</div><h2>${c.name}</h2><span class="tag">${c.main}</span><p>${c.desc}</p>${creationSkillPreview(i)}<button class="primary" onclick="requestHeroName(${i},true)">選擇${c.name}</button></article>`).join('')}</div></section>`;return;}
$('wallet').textContent=`◈ ${state.gold.toLocaleString()} 金幣`;
const legacyNavigation=[['battle','荒野探索'],['statistics','戰鬥統計'],['roster','隊伍編成'],['partnerRoster','夥伴名冊'],['character','角色能力'],['skills','技能'],['equipment','背包'],['worn','裝備與信物'],['crafting','製作'],['story','主要任務'],['quests','委託'],['shop','商店'],['guide','冒險指南']].map(([id,name])=>`<button data-page="${id}" class="${tab===id?'active':''}" onclick="setTab('${id}')"><span>${name}</span>${globalThis.numberBadgeHTML?.(id)||''}</button>`).join('');
const navigationHTML=globalThis.gameNavigationHTML?.(tab)||legacyNavigation;
const view={battle:battleView,roster:rosterView,partnerRoster:globalThis.partnerRosterView,character:characterView,skills:skillsView,talents:globalThis.talentTreeView,equipment:equipmentView,worn:wornEquipmentView,crafting:globalThis.craftingView,story:globalThis.storyView,quests:questView,achievements:globalThis.achievementsView,mailbox:globalThis.mailboxView,shop:shopView,guide:guideView,options:globalThis.optionsView||guideView}[tab]||battleView;
$('app').innerHTML=`<div class="layout"><aside><section class="adventurer-summary" aria-label="主角進度"><h2>${esc(characterName(playerHero()))}</h2><p class="small">${esc(CLASSES[playerHero().job].name)}</p>${playerProgressView('sidebar')}</section><nav>${navigationHTML}</nav><div class="aside-foot">累計擊敗 ${state.totalKills} 隻<br>自動儲存 · 每 5 秒</div></aside><main>${globalThis.gameSubtabsHTML?.(tab)||''}${tutorial()}${view()}</main>${sharedBattleJournal()}</div>`;globalThis.EmberwildPageMarks?.sync();}
function setTab(t){tab=t;render();}
function heading(k,t,right=''){return `<div class="heading"><div><div class="eyebrow">${k}</div><h1>${t}</h1></div>${right}</div>`;}

function characterView(){const v=stats();return heading('ADVENTURER / 角色能力',esc(characterName(state)))+`<div class="grid"><section class="panel"><h2>人物能力</h2><div class="stat-grid"><span>生命上限 <b class="gold">${v.hp}</b></span><span>攻擊力 <b class="gold">${v.atk}</b></span><span>防禦力 <b class="gold">${v.def}</b></span><span>暴擊率 <b class="gold">${Math.round(v.crit*100)}%</b></span>${typeof speedPanelHTML==='function'?speedPanelHTML(state):''}</div></section></div>`;}

function modePicker(){if(DIFFICULTY_OPEN.length<2)return '';let mode=state.difficulty||0,d=MODES[mode];return `<details class="panel difficulty-panel"><summary>探索難度：${d.name}</summary><div><span class="eyebrow">WORLD DIFFICULTY</span><label>探索難度 <select aria-label="探索難度" onchange="changeDifficulty(this.value)">${MODES.map((x,i)=>`<option value="${i}" ${mode===i?'selected':''} ${DIFFICULTY_OPEN.includes(i)?'':'disabled'}>${x.name}${DIFFICULTY_OPEN.includes(i)?'':'（暫未開放）'}</option>`).join('')}</select></label></div><p>怪物生命 ×${d.hp} · 攻擊 ×${d.atk} · 防禦 ×${d.def}<br><span class="small">切換會結束目前遭遇；不會恢復生命。</span></p><p class="small">各怪物的裝備與寶石掉落率見怪物圖鑑 · 金幣／經驗 ×${d.xp}</p></details>`;}

// Unified Character Level progress bar.
function playerProgressView(context){
 const h=playerHero();if(!h)return '';
 const lp=globalThis.EmberwildStages?.characterLevelProgress?.(h)||(()=>{const p=globalThis.__EMBERWILD_CHARACTER_LEVEL?.levelProgress?.(characterXp(h))||{level:1,max:10,current:0,next:120};return {level:p.level,maxLevel:p.max,current:p.current,next:p.next,capped:p.level>=p.max,pct:p.level>=p.max?100:Math.min(100,(p.current/Math.max(1,p.next))*100)};})();
 const cap=globalThis.EmberwildStages?.equipmentSkillSlotCap?.(h)||1;
 const label=lp.capped?'人物等級已達上限':`${lp.current.toLocaleString()} / ${lp.next.toLocaleString()} EXP`;
 return `<div class="player-progress player-progress-${context}" data-character-level="${lp.level}"><span class="player-progress-level" title="人物等級與裝備技能格上限">人物等級 Lv.${lp.level} · 技能格 ${cap}</span><div class="player-exp-bar" role="progressbar" aria-label="人物等級經驗" aria-valuemin="0" aria-valuemax="${lp.capped?1:Math.max(1,lp.next)}" aria-valuenow="${lp.capped?1:Math.min(lp.current,lp.next)}" aria-valuetext="${label}"><div class="player-exp-fill" style="width:${lp.pct}%"></div><span class="player-exp-text">${label}</span></div></div>`;
}

function uiHelp(title,body){return `<details class="ui-help"><summary>${title}</summary><div>${body}</div></details>`;}
