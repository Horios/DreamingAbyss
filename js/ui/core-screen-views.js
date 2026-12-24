'use strict';
// Presentation-only legacy functions extracted unchanged from core-game.js.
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
var enemyArt;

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

function render(){if(!state){$('app').innerHTML=`<section class="start"><span class="eyebrow">DREAMING ABYSS · 選擇你的遠征者</span><div class="cards">${CLASSES.map((c,i)=>`<article class="card"><div class="class-art">${pixel(i)}</div><h2>${c.name}</h2><span class="tag">${c.main}</span><p>${c.desc}</p>${creationSkillPreview(i)}<button class="primary" onclick="requestHeroName(${i},true)">選擇${c.name}</button></article>`).join('')}</div></section>`;return;}
let v=stats();$('wallet').textContent=`◈ ${state.gold.toLocaleString()} 金幣`;
const legacyNavigation=[['battle','荒野探索'],['statistics','戰鬥統計'],['roster','隊伍編成'],['partnerRoster','夥伴名冊'],['character','角色能力'],['skills','技能'],['equipment','背包'],['worn','裝備與信物'],['crafting','製作'],['story','主要任務'],['quests','委託'],['shop','商店'],['guide','冒險指南']].map(([id,name])=>`<button data-page="${id}" class="${tab===id?'active':''}" onclick="setTab('${id}')"><span>${name}</span>${globalThis.numberBadgeHTML?.(id)||''}</button>`).join('');
const navigationHTML=globalThis.gameNavigationHTML?.(tab)||legacyNavigation;
const view={battle:battleView,roster:rosterView,partnerRoster:globalThis.partnerRosterView,character:characterView,skills:skillsView,talents:globalThis.talentTreeView,equipment:equipmentView,worn:wornEquipmentView,crafting:globalThis.craftingView,story:globalThis.storyView,quests:questView,achievements:globalThis.achievementsView,mailbox:globalThis.mailboxView,shop:shopView,guide:guideView,options:globalThis.optionsView||guideView}[tab]||battleView;
$('app').innerHTML=`<div class="layout"><aside><section class="adventurer-summary" aria-label="主角進度"><h2>${esc(characterName(playerHero()))}</h2><p class="small">${esc(CLASSES[playerHero().job].name)}</p>${playerProgressView('sidebar')}</section><nav>${navigationHTML}</nav><div class="aside-foot">累計擊敗 ${state.totalKills} 隻<br>自動儲存 · 每 5 秒</div></aside><main>${globalThis.gameSubtabsHTML?.(tab)||''}${tutorial()}${view()}</main>${sharedBattleJournal()}</div>`;globalThis.EmberwildPageMarks?.sync();}
function setTab(t){tab=t;render();}function heading(k,t,right=''){return `<div class="heading"><div><div class="eyebrow">${k}</div><h1>${t}</h1></div>${right}</div>`;}
function tutorial(){if(state.tutorial>=3)return '';let texts=[['01 / 初次狩獵','在無名密林開始自動探索，擊敗 3 隻怪物。',state.totalKills>=3],['02 / 整理行囊','在裝備視窗開啟「裝備強化」，將任一裝備強化一次。',state.bag.some(g=>g.plus>0)],['03 / 學習技能','前往「技能」，將初始主動技能提升至 2 級。',initialSkillLevel(state)>=2]][state.tutorial];return `<div class="tutorial"><div><b>${texts[0]}</b><p>${texts[1]}</p></div><button ${texts[2]?'':'disabled'} onclick="claimTutorial()">領取獎勵</button></div>`;}

function characterView(){const v=stats();return heading('ADVENTURER / 角色能力',esc(characterName(state)))+`<div class="grid"><section class="panel"><h2>人物能力</h2><div class="stat-grid"><span>生命上限 <b class="gold">${v.hp}</b></span><span>攻擊力 <b class="gold">${v.atk}</b></span><span>防禦力 <b class="gold">${v.def}</b></span><span>暴擊率 <b class="gold">${Math.round(v.crit*100)}%</b></span>${typeof speedPanelHTML==='function'?speedPanelHTML(state):''}</div></section></div>`;}

function skillsView(){let c=CLASSES[state.job];return heading('SKILLS / 技能','主動技能與普攻觸發技能','')+`<p>兩個主動槽獨立計算冷卻；普攻觸發技能必須配置於觸發槽才會啟用。每項技能最高 10 級，每點增加基礎效果 40%、可鑲嵌 1 顆寶石，替換時退還舊寶石。</p><div class="panel" style="margin-bottom:20px"><div class="row"><span>${GEMS.map((g,i)=>` ${esc(equipmentDisplayName(g))} ×${state.gems[i]}`).join('　')}</span></div></div><div class="cards">${c.skills.map((sk,i)=>{let id=coreSkillId(sk),locked=false,gem=state.sockets[id]??null;return `<article class="card"><div class="row"><span class="icon">${sk[1]==='active'?'':'ϟ'}</span><span class="tag">${sk[1]==='active'?'主動':'普攻觸發'}</span></div><h2>${sk[0]} <span class="gold">${skillLevel(state,'core',id)}/${RULES.skillMax}</span></h2>${skillTypeBadges(state.job,i)}${skillMechanicsDetails(state.job,i)}<p>${skillDescription(id)}<br><span class="small">${sk[1]==='active'?`冷卻 ${skillCooldown(id)} 回合`:`每次普攻 ${Math.round(procChance(id)*100)}% 觸發`} · 人物等級 Lv.${Math.max(1,Number(sk[2])||1)}</span></p><button ${locked||skillLevel(state,'core',id)>=skillCap()?'disabled':''} onclick="learn('${id}')">${locked?'尚未解鎖':skillLevel(state,'core',id)?'升級1點':'學習'}</button>${sk[1]==='active'?`<button ${!skillLevel(state,'core',id)?'disabled':''} onclick="equipSkill('${id}',0)">${state.active[0]===id?' 槽 1':'設為槽 1'}</button><button ${!skillLevel(state,'core',id)?'disabled':''} onclick="equipSkill('${id}',1)">${state.active[1]===id?' 槽 2':'設為槽 2'}</button>`:'<p class="small">學會後需配置於觸發槽</p>'}<div class="divider"></div><div class="small">鑲嵌寶石</div><select aria-label="${sk[0]}寶石" style="width:100%;margin-top:8px" ${!skillLevel(state,'core',id)?'disabled':''} onchange="socket('${id}',this.value)"><option value="-1">空插槽</option>${GEMS.map((g,j)=>`<option value="${j}" ${gem===j?'selected':''} ${(!gemCompatible(j,state.job,id)||state.gems[j]<1&&gem!==j)?'disabled':''}>${esc(equipmentDisplayName(g))} · ${g.desc}</option>`).join('')}</select></article>`;}).join('')}</div>`;}
var skillDescription;

function questView(){let m=MAPS[state.map],repeatMat=m.mobs[0][2];return heading('JOURNAL / 委託手札','荒野裡的小小約定。')+`<div class="cards">${QUESTS.map(q=>`<article class="card"><span class="tag">一次性支線</span><h2 style="margin-top:15px">${q.title}</h2><p>${q.desc}</p><p>${q.mat}　${state.materials[q.mat]||0} / ${q.n}</p><p class="gold">${q.gold} 金幣 · ${q.ore} 鍛鐵 · 隨機寶石 ×1</p><button class="primary" onclick="claimQuest('${q.id}')" ${state.claimed.includes(q.id)||(state.materials[q.mat]||0)<q.n?'disabled':''}>${state.claimed.includes(q.id)?'已完成':'交付材料'}</button></article>`).join('')}<article class="card"><span class="tag">可重複 · ${m.name}</span><h2 style="margin-top:15px">營地物資募集</h2><p>收集本地常見怪物的材料。切換地圖後會更新募集品項。</p><p>${repeatMat}　${state.materials[repeatMat]||0} / 8</p><p class="gold">${regionTier(questRegion())*150} 金幣 · 15 鍛鐵 · 3 粉塵</p><button class="primary" onclick="claimRepeat()" ${(state.materials[repeatMat]||0)<8?'disabled':''}>交付材料</button><p class="small">累計完成 ${state.repeat} 次</p></article></div>`;}

function guideView(){return heading('FIELD NOTES / 冒險指南','你的遠征，由你安排。')+`<section class="panel"><h2>完整遊戲流程</h2><p>選擇職業 → 完成三步教學 → 擊敗地圖首領開放新區域 → 收集專屬材料、裝備與寶石 → 提升人物等級解鎖技能 → 打造星隕裝備與技能組合 → 擊敗地圖首領開放新地圖。</p><h3>戰鬥與越級</h3><p>1倍速每回合至少 6 秒。普攻每回合一次；兩個主動技在冷卻完成時各自施放，只有配置於普攻觸發槽的觸發技會在普攻時各自判定，不搶佔普攻。暴擊傷害 150%。傷害以攻擊減去 65% 防禦計算，最低 1。護盾可抵擋單一角色受到的所有來源傷害，沒有生命比例上限；新的護盾不與既有護盾相加，只保留兩者較高值。一般探索只會遇見不高於自己 5 級的敵人；傷害承受會隨越級增加，每級 +12%。</p><h3>探索與補給</h3><p>遭遇機率：普通 83%、菁英 12%、地圖首領 5%。首領等級為區域最高級，尚未達到越級條件時改遇普通怪。戰後回滿生命、清空護盾；下一場遭遇開始時技能冷卻重置。戰敗自動停戰並扣除 5% 金幣，不失去經驗或裝備。每次遭遇結束自動回滿生命；暫停不會重置敵人，切換地圖會放棄當前遭遇，但不會回復。</p><h3>掉落與鍛造</h3><p>專屬素材掉率：普通 65%、菁英與首領 100%。裝備掉率：普通 22%、菁英 55%、首領 100%。寶石掉率：普通 4%、菁英 12%、首領 35%。每次擊殺另有 0.15% 獨立機率取得本區傳說裝備。鍛鐵每次擊殺必掉。背包達 720 件時，新掉落裝備自動分解。裝備職業通用：武器會依職業作為近戰、弓箭或法術攻擊來源。</p><h3>存檔</h3><p>每 5 秒與重要操作後存入此瀏覽器。匯出 JSON 可搬移到另一台裝置；匯入會先顯示確認，再覆蓋當前角色。只保存成長進度，不保存戰鬥中敵人；續玩從整備狀態開始。關閉頁面不會離線戰鬥。</p><button class="danger" onclick="confirmNew()">建立新角色</button></section>`;}

var logContent;

var battleView;

function modePicker(){if(DIFFICULTY_OPEN.length<2)return '';let mode=state.difficulty||0,d=MODES[mode];return `<details class="panel difficulty-panel"><summary>探索難度：${d.name}</summary><div><span class="eyebrow">WORLD DIFFICULTY</span><label>探索難度 <select aria-label="探索難度" onchange="changeDifficulty(this.value)">${MODES.map((x,i)=>`<option value="${i}" ${mode===i?'selected':''} ${DIFFICULTY_OPEN.includes(i)?'':'disabled'}>${x.name}${DIFFICULTY_OPEN.includes(i)?'':'（暫未開放）'}</option>`).join('')}</select></label></div><p>怪物生命 ×${d.hp} · 攻擊 ×${d.atk} · 防禦 ×${d.def}<br><span class="small">切換會結束目前遭遇；不會恢復生命。</span></p><p class="small">各怪物的裝備與寶石掉落率見怪物圖鑑 · 金幣／經驗 ×${d.xp}</p></details>`;}


// Unified Character Level progress bar.
function playerProgressView(context){
 const h=playerHero();if(!h)return '';
 const lp=globalThis.EmberwildStages?.characterLevelProgress?.(h)||(()=>{const p=globalThis.__EMBERWILD_CHARACTER_LEVEL?.levelProgress?.(characterXp(h))||{level:1,max:10,current:0,next:120};return {level:p.level,maxLevel:p.max,current:p.current,next:p.next,capped:p.level>=p.max,pct:p.level>=p.max?100:Math.min(100,(p.current/Math.max(1,p.next))*100)};})();
 const cap=globalThis.EmberwildStages?.equipmentSkillSlotCap?.(h)||1;
 const label=lp.capped?'人物等級已達上限':`${lp.current.toLocaleString()} / ${lp.next.toLocaleString()} EXP`;
 return `<div class="player-progress player-progress-${context}" data-character-level="${lp.level}"><span class="player-progress-level" title="人物等級與裝備技能格上限">人物等級 Lv.${lp.level} · 技能格 ${cap}</span><div class="player-exp-bar" role="progressbar" aria-label="人物等級經驗" aria-valuemin="0" aria-valuemax="${lp.capped?1:Math.max(1,lp.next)}" aria-valuenow="${lp.capped?1:Math.min(lp.current,lp.next)}" aria-valuetext="${label}"><div class="player-exp-fill" style="width:${lp.pct}%"></div><span class="player-exp-text">${label}</span></div></div>`;
}

function shopView(){return heading('SUPPLIES / 商店','元素補給',`<span class="tag">${state.gold} 金幣</span>`)+`<section class="panel"><p>購買與使用均針對本區塊的隊員。附魔、抗性、增幅各保留一種，同類藥水覆蓋屬性並重設持續回合；不同類可同時生效。只有角色出戰的實際戰鬥回合會扣減，暫停或關閉遊戲不會消耗回合。</p><p id="supply-status">${supplyStatus(state)||'目前沒有道具增益'}</p></section><div class="cards">${SHOP.map(item=>`<article class="card supply-card"><h3>${item.name}</h3><p>${item.desc}</p><p>${item.duration?'持續 '+item.duration+' 回合':'立即生效'}</p><p>持有 ${state.consumables[item.id]||0} 瓶 · 單價 ${item.cost} 金幣</p><button onclick="buySupply('${item.id}')" ${state.gold<item.cost?'disabled':''}>購買</button><button onclick="useSupply('${item.id}')" ${(state.consumables[item.id]||0)<1?'disabled':''}>使用</button></article>`).join('')}</div>`;}

function rosterView(){return heading('PARTY / 編成與招募','隊伍編成',`<span class="tag">出戰 ${heroes().length} / 3 · 已招募 ${party.members.length} / 4</span>`)+`<section class="panel roster-page">${uiHelp('編成說明','每職業一人，最多三人出戰。候補不獲經驗；招募等級依出戰最低等級。')}<p class="small">調整編成會放棄當前遭遇。</p><div class="roster-list">${CLASSES.map((c,job)=>{const h=party.members.find(h=>h.job===job),active=h&&party.active.includes(job);return `<article class="roster-row"><div><b>${h?esc(characterName(h)):c.name}</b><span class="tag">${h?(active?'出戰':'候補'):'尚未招募'}</span><p class="small">${c.desc}</p></div>${h?`<div class="roster-member-actions"><button onclick="toggleMember(${job})">${active?'移至候補':'加入出戰'}</button><button onclick="requestRename(${job})">改名</button></div>`:`<button class="primary" onclick="requestHeroName(${job},false)">招募${c.name}</button>`}</article>`;}).join('')}</div></section>`;}

function showRegionBestiary(){const m=MAPS[party.map];$('modal').innerHTML=`<h2>${m.name} · 怪物與掉落</h2>${m.mobs.concat([m.boss]).map(x=>`<p><b>${esc(x[0])}</b> · ${ELEMENTS[species.get(x[2])?.element||'physical']}／${RACES[species.get(x[2])?.race||'beast']}<br>專屬掉落：${esc(x[2])}</p>`).join('')}<button onclick="closeModal()">關閉</button>`;$('modal').showModal();}
function uiHelp(title,body){return `<details class="ui-help"><summary>${title}</summary><div>${body}</div></details>`;}
