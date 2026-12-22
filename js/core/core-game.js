'use strict';
// Replaced by later modules; declared here so their strict-mode reassignment has a binding.
var salvage,tick,useSupply,accountMaterialsView,activeSupply,armorProfile,autoReroll,awardEther,boardRefreshCost,bossCraftView,claimTutorial,ensureBoard,ensureMarket,equipmentComparison,etherDropChance,gearBaseStats,gearDesc,generateMarket,heroDropRateBonus,inlineAffixComparison,inventoryGearDetail,itemForm,makeBaseEnemy,makeEnemy,marketCards,marketOfferName,modeAffixes,newcomerPartyGuide,performEnemyBasic,procChance,questRegion,radiantDropChance,refillParty,refreshBattleBuffTimers,regionTier,rewardGroupKill,rollAffixes,skillCap,skillPower,sortedFilteredGear,supportAmount,update12BossMemberView,validateMonsterDropDynamicInput,weaponElement,canEnhance,coreSkillDetail,resolveHit,spawnGroup,inventoryTabs,castSupport,combatSpeed,bossGear,craftBoss,skillManaCost,skillCooldown,supplyDetail,supplyStatus,battleBuffRows,supportSkillDetail,upgradeMaterials;
// Published data is supplied before any runtime module or player save loads.
// Legacy browser balance caches never override a published build implicitly.
function balanceSourceText(){
  if(globalThis.__EMBERWILD_BALANCE_SOURCE)return JSON.stringify(globalThis.__EMBERWILD_BALANCE_SOURCE);
  const raw=localStorage.getItem(BALANCE_KEY); // test harness / old offline HTML only
  if(!raw)return raw;try{return JSON.stringify((globalThis.EmberwildClassRefs?.toRuntime??(x=>x))(JSON.parse(raw)));}catch{return raw;}
}

// 發布版啟動時，全部模組載入後會統一套用一次平衡資料；模組載入當下不必各自再套用整份資料。
function balanceTextToReapply(){return globalThis.__EMBERWILD_BALANCE_FINAL_APPLY_PENDING?null:balanceSourceText();}

function GS(path,fallback){
  let cur=globalThis.__EMBERWILD_GAMEPLAY_SETTINGS;
  if(!cur)return fallback;
  for(const part of String(path).split('.')){
    if(cur==null||!Object.prototype.hasOwnProperty.call(cur,part))return fallback;
    cur=cur[part];
  }
  return cur===undefined?fallback:cur;
}
// v0.266: no equipment tier; an item's required level is its own equipmentLevel, otherwise the fixed base level.
function gearRequiredLevel(g){return Number.isInteger(g?.equipmentLevel)?g.equipmentLevel:Math.max(1,Math.round(GS('equipment.requiredLevel.base',1)));}



















function gemCompatible(id,job,skill){
 const sk=coreSkillById(job,skill);if(!sk||!Number.isInteger(id)||id<0||id>=GEMS.length)return false;
 return id%GEM_KINDS===0?Number(sk[4])>0:id%GEM_KINDS===1?sk[1]==='active':id%GEM_KINDS===2?sk[1]==='proc':['active','proc'].includes(sk[1]);
}



// Preview has a separate copy so the older production client cannot discard
// the new permanent/build extension when it saves its single-team projection.
const IS_PREVIEW=/(?:^|\/)preview(?:\/|$)/.test(location.pathname);
// Preview path or the deployment banner injected into /preview/index.html.
function isPreviewBuild(){return IS_PREVIEW||!!document.getElementById('preview-build-banner');}
const environmentStorageKey=key=>IS_PREVIEW?key.replace(/^emberwild-/,'emberwild-preview-'):key;
// v0.304: the preview no longer copies production saves on its own. 選項 → 存檔 → 從正式版複製存檔 does it on request
// (js/ui/options.js), one slot at a time.
const SAVE_SLOT_SESSION_KEY=environmentStorageKey('emberwild-selected-slot-v1'),SAVE_SLOT_INTENT_KEY=environmentStorageKey('emberwild-slot-intent-v1');
const ACTIVE_SAVE_SLOT=(()=>{try{const slot=Number(sessionStorage.getItem(SAVE_SLOT_SESSION_KEY));return [1,2,3].includes(slot)?slot:1;}catch{return 1;}})();
const saveKeyForSlot=slot=>environmentStorageKey('emberwild-save-v1'+(slot===1?'':'-slot-'+slot));
const backupKeyForSlot=slot=>saveKeyForSlot(slot)+'-backup';
// Third generation: the last bytes that a complete cold boot actually loaded.
// Autosaves never rotate it, so it survives a bad state saved twice in a row.
const verifiedKeyForSlot=slot=>saveKeyForSlot(slot)+'-verified';
const battleStatsKeyForSlot=slot=>environmentStorageKey('emberwild-battle-statistics-v1'+(slot===1?'':'-slot-'+slot));
const KEY=saveKeyForSlot(ACTIVE_SAVE_SLOT),BACKUP_KEY=backupKeyForSlot(ACTIVE_SAVE_SLOT),VERIFIED_KEY=verifiedKeyForSlot(ACTIVE_SAVE_SLOT);let state=null,tab='battle',running=false,enemy=null,cd={},logs=[],timer=null;let toastTimer;
// Do not persist a partially hydrated save while later modules are still loading.
let saveReady=false;
let migrateWorldSave=data=>data;
const $=x=>x==='modal'&&globalThis.__EMBERWILD_SIMULATION_MODAL?globalThis.__EMBERWILD_SIMULATION_MODAL:document.getElementById(x);const rand=n=>Math.floor(Math.random()*n);let uidSerial=0;const uid=()=>{let id;do{id=Date.now().toString(36)+'-'+(++uidSerial).toString(36)+'-'+Math.random().toString(36).slice(2,8);}while(party?.members.some(h=>h.bag.some(g=>g.id===id)));return id;};

function initial(job){return migrate({version:1,job,lv:1,xp:0,gold:150,ore:12,dust:0,hp:CLASSES[job].hp,shield:0,map:0,advanced:false,skills:[1,0,0,0,0,0],active:[0,null],procSlots:[null,null],gems:Array(GEMS.length).fill(0),sockets:{},bag:[],equipped:[null,null,null,null,null],materials:{},kills:{},totalKills:0,tutorial:0,claimed:[],repeat:0,won:false,autoPotion:true,potions:5,discovered:[],created:Date.now()});}
function equipment(s=state){return s.companionId!==undefined?s.bag.filter(g=>EmberwildTokens.isToken(g)&&g.id===s.tokenId):s.equipped.map(id=>s.bag.find(g=>g.id===id&&!EmberwildTokens.isToken(g))).filter(Boolean);}

function note(t){logs.unshift(t);logs=logs.slice(0,65);}function toast(t){$('toast').textContent=t;$('toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.display='none',2800);}function esc(t){return String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function save(show=false){if(!state)return;try{localStorage.setItem(KEY,JSON.stringify(state));if(show)toast('進度已儲存');}catch{toast('瀏覽器無法儲存，請匯出 JSON 備份');}}













































function equipSkill(id,slot){if(coreSkillById(state.job,id)?.[1]!=='active'||![0,1].includes(slot)||!skillLevel(state,'core',id))return;let other=1-slot;if(state.active[other]===id)state.active[other]=null;state.active[slot]=id;save();render();}var socket;
(function installEquipmentAttributePresentation(){
  if(globalThis.equipmentAttributeDetailsHTML)return;
  const style=document.createElement('style');
  style.id='equipment-attribute-collapse-style';
  style.textContent=`
    .equipment-total-summary{margin:3px 0;font-size:12px;color:#e5e7df}
    .equipment-attribute-details{margin:4px 0 0;font-size:12px}
    .equipment-attribute-details>summary{color:#cfd9d3;font-size:12px;line-height:1.6}
    .equipment-attribute-list{margin-top:5px;border-top:1px solid var(--line);max-height:min(460px,48dvh);overflow-y:auto;overflow-x:hidden;scrollbar-gutter:stable;overscroll-behavior:contain;padding-right:3px}
    .equipment-attribute-line{display:grid;grid-template-columns:minmax(150px,.8fr) minmax(0,1.2fr);gap:8px;padding:4px 0;border-bottom:1px solid #2b373b;line-height:1.55;align-items:start}
    .equipment-attribute-line>b{font-size:11px;color:var(--muted);font-weight:500;overflow-wrap:anywhere}
    .equipment-attribute-line>span{min-width:0;overflow-wrap:anywhere}
    .equipment-affix-line .affix{display:inline;font-size:12px;line-height:1.55}
    @media(max-width:620px){.equipment-attribute-line{grid-template-columns:1fr;gap:1px}}
  `;
  document.head.appendChild(style);
})();
function findGear(id){return state.bag.find(g=>g.id===id);}var equipGear;var enhance;
let pendingAffix=null;
function acceptAffix(){if(pendingAffix){let g=findGear(pendingAffix.id);if(g)g.affix=pendingAffix.affix;}pendingAffix=null;clampVitals();save();closeModal();render();}function closeModal(){const m=$('modal');m.close();delete m.dataset.view;pendingAffix=null;}


function claimQuest(id){let q=QUESTS.find(q=>q.id===id);if(!q||state.claimed.includes(id)||(state.materials[q.mat]||0)<q.n)return;state.materials[q.mat]-=q.n;state.gold+=q.gold;state.ore+=q.ore;state.gems[rand(GEM_KINDS)]++;state.claimed.push(id);save();render();toast('委託完成，已領取獎勵');}


var toggleBattle;function potion(quiet=false){if(state.potions<1)return;let v=stats();if(state.hp>=v.hp)return;state.potions--;state.hp=Math.min(v.hp,state.hp+v.hp*.45);note('使用治療藥水，恢復 45% 生命。');if(!quiet){save();render();}}function buyPotion(){if(state.gold<75)return toast('金幣不足');state.gold-=75;state.potions+=5;save();render();}
function damage(amount,critical=false){let d=Math.max(1,Math.round(amount-enemy.def*.65));if(critical)d=Math.round(d*1.5);enemy.hp=Math.max(0,enemy.hp-d);return d;}
function cast(id,v){let sk=coreSkillById(state.job,id),power=v.atk*skillPower(id),effect=sk[5];if(effect==='heal'){let h=Math.min(v.hp-state.hp,Math.round(power));state.hp+=h;note(`${sk[0]} · 回復 ${h} 生命`);}else if(effect==='shield'){const shieldResult=applyPureShield(state,power);note(shieldResult.upgraded?`${sk[0]} · 獲得護盾 ${shieldResult.generated}，目前護盾 ${Math.round(shieldResult.current)}`:`${sk[0]} · 產生護盾 ${shieldResult.generated}，現有護盾 ${Math.round(shieldResult.previous)} 較高，維持不變`);}else{let d=damage(power,Math.random()<v.crit);if(effect==='drain')state.hp=Math.min(v.hp,state.hp+d);note(`${sk[0]} · ${d} 傷害${effect==='drain'?'並吸取生命':''}`);}}
var addGear;
function exportSave(){if(!state)return toast('請先建立角色');save();let blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`dreaming-abyss-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast('已匯出角色 JSON');}

let pendingImport=null;var importSave;

function confirmNew(){running=false;$('modal').innerHTML='<h2>建立新角色？</h2><p>目前角色將被覆蓋。請先匯出 JSON 留存，再開始新旅程。</p><div class="actions"><button onclick="exportSave()">匯出目前角色</button><button class="danger" onclick="newGame()">確認重新開始</button><button onclick="closeModal()">取消</button></div>';$('modal').showModal();}
// Dreaming Abyss 2: progression, commissions and class loot.


let BOARD_INTERVAL=20*60*1000;
let filters={slot:'all',rar:'all',job:'own',effectRank:'all',special:false},motion={player:false,enemy:false,skill:false,heal:false},currentEvents=[];
const originalNote=note,originalCast=cast,originalGuide=guideView;

function balanceQualityKeys(){return ['normal','fine','rare','legendary'];}
function balanceQualityKey(rank){return balanceQualityKeys()[Math.max(0,Math.min(3,Number(rank)||0))];}
function rankRoll(){const q=GAME_BALANCE.affixes.qualityChance,r=Math.random();let acc=0;for(let i=0;i<4;i++){acc+=Number(q[balanceQualityKeys()[i]])||0;if(r<acc)return i;}return 3;}
function affixLabel(a,g){let sk=CLASSES[g.job??state.job].skills[a.skill??0];return a.type<4?`${AFFIX[a.type]} +${a.value}${a.type===3?'%':''}`:a.type===4?`${sk[0]} 效果 +${a.value}%`:`${sk[0]} ${sk[1]==='active'?`冷卻 ${globalThis.DreamingAbyssSecondsCombat?.cooldownReductionText?.('affixSkill',a.value)??'−'+a.value+' 回合'}`:`觸發率 +${a.value*GAME_BALANCE.affixes.procChancePerPointPercent}%`}`;}
function affixHTML(a,g){return `<span class="affix effect-quality-${a.rank??0}">[${AFFIX_RANK[a.rank??0]}] ${affixLabel(a,g)}</span>`;}
function bonusFor(id,type,s=state){return equipment(s).filter(g=>g.job===s.job).flatMap(g=>g.affix.map(a=>[g,a])).filter(([g,a])=>a.type===type&&affixSkillId(g,a)===id).reduce((n,[,a])=>n+a.value,0);}
var learn;;

note=function(t){originalNote(t);currentEvents.push(t);};
cast=function(id,v){motion.skill=true;if(['heal','drain'].includes(coreSkillById(state.job,id)?.[5]))motion.heal=true;originalCast(id,v);};

var buildBoard;
function refreshBoard(){ensureBoard();let cost=boardRefreshCost();if(state.gold<cost)return toast(`需要 ${cost} 金幣`);$('modal').innerHTML=`<h2>刷新委託？</h2><p>消耗 ${cost} 金幣，取代目前三張委託，依目前地圖生成新委託。已持有的材料不受影響。</p><div class="actions"><button class="primary" onclick="confirmRefresh()">支付並刷新</button><button onclick="closeModal()">取消</button></div>`;$('modal').showModal();}
function confirmRefresh(){let cost=boardRefreshCost();if(state.gold<cost)return;state.gold-=cost;buildBoard();closeModal();save();render();}
function claimBoard(id){ensureBoard();let q=state.board.tasks.find(q=>q.id===id);if(!q||q.done||(state.materials[q.mat]||0)<q.n)return;if(q.kind==='gear'&&state.bag.length>=RULES.bagCapacity)return toast('背包已滿，請先整理再領取裝備獎勵');state.materials[q.mat]-=q.n;q.done=true;state.gold+=(regionTier(q.map))*180;state.ore+=(regionTier(q.map))*8;if(q.kind==='gear')addGear(gear(q.slot,q.rar,q.job??rand(4)));else state.gems[q.gem]+=2;state.repeat++;save();render();toast('委託完成，獎勵已放入背包');}
const oldQuestView=questView;questView=function(){ensureBoard();let mins=Math.max(1,Math.ceil((state.board.next-Date.now())/60000));return heading('COMMISSION BOARD / 委託看板','荒野的新委託',`<span class="tag">第 ${state.board.serial} 批</span>`)+`<section class="panel board-bar"><div><b>${mins} 分鐘內自動刷新</b><p class="small">每 20 分鐘更換三張委託。刷新依目前地圖生成；切換地圖不會立即更換。過期未交付委託會移除，材料保留。</p></div><button onclick="refreshBoard()">立即刷新 · ${boardRefreshCost()}◈</button></section><div class="cards">${state.board.tasks.map(q=>`<article class="card"><span class="tag">${MAPS[q.map].name} · ${q.done?'已交付':'物資委託'}</span><h2 style="margin-top:16px">${q.mat}募集</h2>${q.kind==='gear'?equipmentArt({job:state.job,slot:q.slot}):''}<p>${state.materials[q.mat]||0} / ${q.n} 份</p><p class="gold">${q.kind==='gear'?`${RARITY[q.rar]} ${esc(characterName(state))}${SLOTS[q.slot]} ×1`:`${GEMS[q.gem].name} ×2`}</p><p class="small">另獲 ${(regionTier(q.map))*180} 金幣、${(regionTier(q.map))*8} 鍛鐵</p><button class="primary" ${q.done||(state.materials[q.mat]||0)<q.n?'disabled':''} onclick="claimBoard('${q.id}')">${q.done?'已完成':'交付並領獎'}</button></article>`).join('')}</div><h2 style="margin-top:28px">支線手札與常駐募集</h2>`+oldQuestView().replace(/<div class="heading">[\s\S]*?<\/h1><\/div><\/div>/,'');};
function setFilter(k,v){filters[k]=v;render();}
var filteredGear;
var reroll;;

guideView=function(){return `<section class="panel release-notes"><h2>2.0 · 成長與戰利品更新</h2><p>升級所需經驗依等級約為原版的 2.4–6.9 倍，打怪經驗維持原值。LV30 仍為上限；舊存檔等級、經驗、點數與物品全部保留。</p><p>技能上限提高為 10 級，每點增加該技能基礎效果 40%。角色每 3 級提高 1 級技能上限。稀有以上詞條可額外強化本職業特定技能的效果、冷卻或觸發率；效果加成加總、冷卻最低 2 回合、觸發率最高 85%。</p><p>委託每 20 分鐘刷新，亦可付費立即刷新。各區 BOSS 專屬材料保底掉落、25% 額外掉落專屬裝備；5 份材料可製造。既有裝備會轉為角色所屬職業，舊詞條列為尋常。</p><p>最終 BOSS 同步調整為 180,000 生命、1,000 攻擊。建議高人物等級、10 級技能、星隕 +10、職業詞條與寶石配置，搭配治療藥水。</p></section>`+originalGuide().replace('85,000 生命、850 攻擊','180,000 生命、1,000 攻擊').replaceAll('核心技能 5 級','核心技能 10 級').replace('裝備職業通用：武器會依職業作為近戰、弓箭或法術攻擊來源。','裝備限定對應職業使用；劍／板甲／戰旗、法杖／法袍／魔典、弓／皮甲／箭袋、權杖／聖衣／聖徽分別對應四職業。');};

setInterval(()=>{if(state&&state.board?.next<=Date.now()&&MAPS[questRegion()]?.mobs?.length){ensureBoard();if(tab==='quests')render();}},1000);

// All portraits and bestiary art use the same pixel-art asset family.
let lastDefeatedEnemy=null;
function monsterPixel(index,mini=false,element='physical'){return '';}

const monsterArtByMaterial=new Map();
MAPS.forEach((m,mi)=>{m.mobs.concat([m.boss]).forEach((mob,j)=>{let index=mi*4+j;monsterArtByMaterial.set(mob[2],index);mob[1]=monsterPixel(index,true);});});
enemyArt=function(e){let shown=e||lastDefeatedEnemy;if(!shown)return '<span class="waiting-art">尚未開始探索</span>';let index=monsterArtByMaterial.get(shown.mat);return monsterPixel(index??24,false,shown.element||species.get(shown.mat)?.element||'physical');};
CLASSES.forEach((c,i)=>{c.icon=pixel(i,'mini-portrait');});
GEMS.forEach((g,i)=>{g.icon='';});


function equipmentArt(g){return '';}

let forgeSelection=null;





function salvageFromDetail(id){if(state.equipped.includes(id))return;closeModal();salvage(id);}
function openForge(id){if(!findGear(id))return;forgeSelection=id;closeModal();setTab('forge');}
function chooseForge(id){forgeSelection=id;render();}






function regionFamily(mi){return MAPS[mi].family??0;}
// Maps open by exploration: a map opens once the boss of the previous map with monsters is defeated.
// Early fallbacks for renders that run before the character level, world and level-removal modules load (cold boot of a
// save). Those modules replace these globals with the real rules.
function characterXp(){return 0;}function characterLevel(){return 1;}
function legacySkillLevel(){const own=party?.legacySkillLevel;if(Number.isSafeInteger(own)&&own>0)return own;return Math.max(0,...(party?.members||[]).map(h=>Number.isSafeInteger(h.legacyLevel)?h.legacyLevel:0));}
function levelRequirementMet(h,level){const need=Math.max(0,Math.floor(Number(level)||0));return need<=1||characterLevel(h)>=need||legacySkillLevel()>=need;}function mapRecommendedGearLevel(i){return Math.max(1,Math.round(MAPS[i]?.max||1));}function heroGearLevel(){return 0;}
function mapBossDefeated(j,s=state,data=party){if(j<0)return true;const m=MAPS[j],id=GAMEPLAY_SETTINGS?.maps?.catalog?.[j]?.id;return !!m&&((s?.kills?.[m.boss?.[2]]||0)>0||s===data?.members?.[0]&&((data?.achievements?.bossKills?.[j]||0)>0||(id&&data?.mapClears?.[id]===true)));}
function mapUnlockPrevious(mi){for(let i=mi-1;i>=0;i--)if(MAPS[i]?.mobs?.length)return i;return -1;}
// data：進度來源，預設為目前隊伍；讀檔檢查時隊伍尚未載入，傳入存檔資料。
function mapUnlocked(mi,s=state,data=party){if(!s||!Number.isInteger(mi)||!MAPS[mi])return false;
 // Companions follow the protagonist's exploration.
 if(s.companionId!==undefined&&data?.members?.[0]&&data.members[0]!==s)s=data.members[0];return mapBossDefeated(mapUnlockPrevious(mi),s,data);}
function canVisit(mi,s=state){return mapUnlocked(mi,s);}
function bossMaterial(mi,mode=state.difficulty||0){return (mode?'【'+MODES[mode].name+'】':'')+MAPS[mi].boss[2];}


function gearName(g){return (g.difficulty?'【'+MODES[g.difficulty].name+'】':'')+(g.boss!==undefined?BOSS_GEAR[g.boss]:'')+CLASS_GEAR[g.job??state?.job??0][g.slot];};




const progressionBattleView=battleView;battleView=function(){let d=MODES[state.difficulty||0];return modePicker()+progressionBattleView().replace('專屬素材：普通怪 65%、菁英與首領 100%。一般裝備 22% 起、屬性寶石 4% 起；地圖 BOSS 專屬裝備 25%，或以 5 份素材保底製作。',`目前模式：普通怪素材 ${Math.round((GAMEPLAY_SETTINGS.difficulty.materialChance[state.difficulty||0]??0)*100)}%、裝備 ${Math.round(d.equip[0]*100)}%、寶石 ${Math.round(d.gem[0]*100)}%。菁英與首領素材必掉，地圖 BOSS 專屬裝備 ${d.boss*100}%；${Math.round(GS('equipment.boss.craftMaterialCount',5))} 份對應難度素材可保底製作。`);};

function victory(){let e=enemy;if(!e)return;lastDefeatedEnemy={...e};let mode=e.difficulty||0,d=MODES[mode],mi=e.region??state.map,tier=regionTier(mi),kindIndex=e.kind==='normal'?0:e.kind==='elite'?1:2,mult=[1,1.7,3][kindIndex];state.totalKills++;state.kills[e.mat]=(state.kills[e.mat]||0)+1;if(!state.discovered.includes(e.mat))state.discovered.push(e.mat);let gold=Math.round((12+e.lv*4)*mult*d.xp);state.gold+=gold;state.ore+=Math.ceil(tier*(kindIndex===0?1:3)*d.ore);if(Math.random()<[.65,.8,.95][mode]||kindIndex>0){let mat=e.kind==='boss'?bossMaterial(mi,mode):e.mat;state.materials[mat]=(state.materials[mat]||0)+1;note('獲得 '+mat+' ×1');}if(Math.random()<d.equip[kindIndex]){let g=gear(rand(4),Math.random()<.18?2:Math.random()<.45?1:0);modeAffixes(g,mode);addGear(g);}if(Math.random()<d.rare){let g=gear(rand(4),3);modeAffixes(g,mode);addGear(g);}if(e.kind==='boss'&&Math.random()<d.boss)addGear(bossGear(mi,state.job,mode));if(Math.random()<d.gem[kindIndex]){let i=rand(GEM_KINDS);state.gems[i]++;note('獲得 '+GEMS[i].name);}awardEther(e);if(Math.random()<.08)state.potions++;if(Math.random()<radiantDropChance(e.kind)){state.materials['光輝碎塊']=(state.materials['光輝碎塊']||0)+1;note('獲得極稀有道具：光輝碎塊 ×1');}state.hp=Math.min(stats().hp,state.hp+stats().hp*.12);state.shield=0;note(`擊敗 ${e.name}（${d.name}）· ${gold} 金幣`);enemy=null;save();};
const progressionGuide=guideView;guideView=function(){return `<section class="panel"><h2>難度</h2><table class="mode-table"><thead><tr><th>模式</th><th>生命／攻擊／防禦</th><th>普通怪裝備／寶石</th><th>BOSS 專屬</th></tr></thead><tbody>${MODES.map(d=>`<tr><td>${d.name}</td><td>×${d.hp}／×${d.atk}／×${d.def}</td><td>${d.equip[0]*100}%／${d.gem[0]*100}%</td><td>${d.boss*100}%</td></tr>`).join('')}</tbody></table><p>困難普通／精良裝備有 65% 機會直接附帶詞條，地獄為 90%；已有詞條的掉落也會重新套用難度詞條，其中至少一條為稀有以上，可能強化職業技能。洗鍊的機率與費用維持原設定。</p><p>困難 BOSS 裝備：基礎能力 ×1.25、固定技能效果 +40%。地獄 BOSS 裝備：基礎能力 ×1.55、傳說品質、固定技能效果 +55%。以相同品質比較倍率，品質加成另計。素材與裝備會標示難度；切換模式不影響已獲得裝備。</p><p>覺醒地圖覆蓋 31–35、36–40、41–45、46–50、51–55、56–60 級。每區三種普通怪與一隻 BOSS，沿用對應物種圖像，掉落新素材及階級 7–12 裝備；一般遇敵仍限制不高於玩家 5 級。</p></section>`+progressionGuide().replace('LV30 仍為上限','未通關上限為 LV30；通關後為 LV60').replace('等級的終點是 30','等級的終點是 60');};

function gear(slot=rand(4),rar=0,job=null) {
  const owner=job??(state?(Math.random()<.75?state.job:rand(4)):0);
  const g={id:uid(),slot,rar,plus:0,affix:[],job:owner,difficulty:0};
  g.name=gearName(g);
  if(rar>=2)g.affix=rollAffixes(g);
  return g;
}
// Shared rules: rewards, UI and validation use the same limits and region mapping.
const RULES = Object.freeze({get bagCapacity(){const base=Math.max(1,Math.floor(GS('equipment.bagCapacity',720)));/* bought equipment + token slots raise the gear limit */try{const M=EmberwildInventory,s=M.normalizeSettings(GS('inventory',null)),e=M.normalizeExpansions(party?.bagExpansions);return Math.max(base,['equipment','token'].reduce((n,k)=>n+M.expandedCapacity(s.capacities[k],e[k],s.maxCapacities[k]),0));}catch{return base;}},get maxLevel(){return Math.max(1,Math.floor(GS('equipment.maxLevel',60)));},get skillMax(){return Math.max(1,Math.floor(GS('skills.core.maxLevel',10)));},get enhanceMax(){return Math.max(0,Math.floor(GS('equipment.enhance.maxLevel',10)));},affixMax:10000});
function clampVitals() {
  const v=stats();
  // Companion/token sources are installed after bootstrap save validation.
  // Preserve saved HP until those sources are available, then clamp once.
  if(state.companionId===undefined||globalThis.__EMBERWILD_TOKEN_READY)state.hp=Math.max(0,Math.min(state.hp,v.hp));
  state.shield=Number.isFinite(state.shield)?Math.max(0,state.shield):0;
}
// v0.344: every shield source stacks; a hero's total shield is capped at SHIELD_CAP_PCT of their max HP.
const SHIELD_CAP_PCT=.8;
function shieldCap(target){const hp=Number(stats(target)?.hp);return Number.isFinite(hp)&&hp>0?Math.round(hp*SHIELD_CAP_PCT):Infinity;}
function applyPureShield(target,amount){
  const generated=Math.max(0,Math.round(Number(amount)||0));
  const previous=Number.isFinite(target.shield)?Math.max(0,target.shield):0;
  target.shield=Math.max(previous,Math.min(shieldCap(target),previous+generated));
  return {generated,previous,current:target.shield,upgraded:target.shield>previous};
}
function pureShieldCastLog(caster,skillName,result){
  if(result.upgraded)return `${characterName(caster)}・${skillName} → 獲得護盾 ${result.generated}，目前護盾 ${Math.round(result.current)}`;
  return `${characterName(caster)}・${skillName} → 產生護盾 ${result.generated}，護盾已達上限 ${Math.round(result.current)}，維持不變`;
}
function resetEncounter() {
  running=false; enemy=null; lastDefeatedEnemy=null; cd={};
  motion={}; currentEvents=[];
  if(state) state.shield=0;
}
function resetSession() {
  resetEncounter(); logs=[]; pendingAffix=null; pendingImport=null;
  forgeSelection=null; filters={slot:'all',job:'all',boss:'all',effectRank:'all'}; tab='battle';
  inlineAffixDrafts.clear();pageHeroSelection.clear();teamForgeSelection.clear();viewPositions.clear();previousViewKey=null;inventoryCategory='equipment';skillPanel='active';
}
function migrate(s) {
  if(s.version===1) {
    s.bag.forEach(g=>{g.job=s.job;g.affix.forEach(a=>a.rank=0);g.name=gearName(g);});
    s.version=2;
  }
  s.board??={next:0,serial:0,tasks:[]};
  s.difficulty??=0; s.modeClears??=[s.won?1:0,0,0];
  return s;
}
function stats(s=state) {
  const c=CLASSES[s.job];
  const v={hp:c.hp,atk:c.atk,
    def:c.def,crit:s.job===2?.17:.07};
  if(s.advanced){v.hp*=1.18;v.atk*=1.22;v.def*=1.15;}
  for(const g of equipment(s)) {
    const base=gearBaseStats(g);
    for(const key of ['hp','atk','def']) v[key]+=base[key];
    for(const a of g.affix) {
      const key=['atk','hp','def','crit'][a.type];
      if(key) v[key]+=a.value/(key==='crit'?100:1);
    }
  }
  v.crit=Math.min(.65,v.crit);
  for(const key of ['hp','atk','def'])v[key]=Math.round(v[key]);
  return v;
}
























































































































var chooseMap;
var changeDifficulty;
function acceptImport() {
  if(!pendingImport)return;
  const next=pendingImport; resetSession();state=next;clampVitals();closeModal();save();render();toast('存檔已載入');
}
var newGame;
function start(job) {
  if(!Number.isInteger(job)||!CLASSES[job])return;
  resetSession();state=initial(job);note('抵達無名密林。點擊「開始自動探索」展開第一場戰鬥。');save();render();
}
function claimRepeat() {
  const mi=questRegion(),mat=MAPS[mi].mobs[0][2];
  if((state.materials[mat]||0)<8)return;
  state.materials[mat]-=8;state.gold+=regionTier(mi)*150;state.ore+=15;state.dust+=3;state.gems[rand(GEM_KINDS)]++;state.repeat++;save();render();
}
function salvageAll() {
  const targets=state.bag.filter(g=>g.rar===0&&g.plus===0&&!g.affix.length&&g.boss===undefined&&!state.equipped.includes(g.id));
  const ids=new Set(targets.map(g=>g.id));
  for(const g of targets){state.ore+=3;state.dust++;}
  state.bag=state.bag.filter(g=>!ids.has(g.id));pruneGearSelections();save();render();toast(`已分解 ${ids.size} 件未養成普通裝備`);
}


// Party state owns persistence and expedition settings; state is the selected hero.
let party=null,foes=[],partyClock=0,actorCooldowns={},supportCooldowns={},effects=[],partyBusy=false;
function playerHero(){return party?.members[0]||state;}





// Party keys identify people; job remains the class used by skills and equipment.
function memberKey(h){return h?.companionId??h?.playerId??h?.job;}
// 成員 key：主角是數字，夥伴是字串 id。parseMemberKey 把表單與 data 屬性的字串轉回 key，keyArg 產生可放進 HTML 事件的字面值。
function parseMemberKey(v){return typeof v==='number'?v:/^-?\d+$/.test(String(v))?Number(v):String(v??'');}
function keyLiteral(k){return typeof k==='number'?String(k):"'"+String(k).replace(/[^a-zA-Z0-9_-]/g,'')+"'";}
function keyArg(h){return keyLiteral(memberKey(h));}
function partyMember(key){key=parseMemberKey(key);return party?.members.find(h=>memberKey(h)===key);}
const solo={render,initial,save,validateSave,resetEncounter,stats,canVisit,victory,skillsView,guideView,start,exportSave};








function initHero(h){h.name??='';h.supportLevels??={};h.supportSlots??=[null,null];return h;}
function createParty(hero){hero.playerId??=hero.job;return {version:3,members:[initHero(hero)],active:[memberKey(hero)],selected:memberKey(hero),map:hero.map,difficulty:hero.difficulty||0,encounterMode:'group',etherBossClaims:[],cleared:hero.won,playTimeMs:0};}
function heroes(){return party?party.active.map(partyMember).filter(Boolean):state?[state]:[];}
function living(){return heroes().filter(h=>h.hp>0);}
function withHero(hero,fn){const previous=state;state=hero;try{return fn();}finally{state=previous;}}
function syncParty(){if(!party)return;if(!DIFFICULTY_OPEN.includes(party.difficulty||0))party.difficulty=0;for(const h of party.members){h.map=party.map;h.difficulty=party.difficulty;if(party.cleared)h.won=true;}}
function packParty(){syncParty();return party;}
// 存檔以技能 id 為 key：執行期陣列位置只在 skillSaveTables 對應。
// 執行期技能池（CLASSES[job].skills、SUPPORT[job]）仍是陣列；位置與技能 id 只在這兩個函式對照。
// skillIdAt 回傳技能定義 id（共用技能各職業同一個 id，同職業內唯一）；skillIndexOf 反查執行期位置。
function skillIdAt(job,kind,i){const sk=kind==='support'?SUPPORT[job]?.[i]:CLASSES[job]?.skills?.[i];return kind==='support'?sk?.id:(sk?.[6]?.id||sk?.[6]?.sharedId);} // index-ok: 執行期位置轉技能 id
function skillIndexOf(job,kind,id){const list=kind==='support'?SUPPORT[job]:CLASSES[job]?.skills;return (list||[]).findIndex((_,i)=>skillIdAt(job,kind,i)===id);} // index-ok: 技能 id 轉執行期位置
// 技能等級以 id 讀取。initialSkillLevel 讀職業規則裡第一個初始技能（新手教學用）。
function skillLevelById(h,id){if(!h||!id)return 0;const i=CLASSES[h.job]?.skills?.findIndex((_,k)=>skillIdAt(h.job,'core',k)===id);return i>=0?Number(levelAt(h,'core',i))||0:0;} // index-ok: 執行期技能池位置
function initialSkillLevel(h=state){const id=globalThis.__EMBERWILD_SKILLS?.system?.()?.classRules?.find(r=>r.job===h?.job)?.initial?.[0]?.skillId;return skillLevelById(h,id);}
// 角色技能狀態：skills、supportLevels 是 {技能id: 等級}；active、procSlots、supportSlots 存技能 id。
// 技能池陣列只決定顯示順序，levelAt／setLevelAt 以池中位置換成 id 後讀寫狀態。
function levelField(kind){return kind==='support'?'supportLevels':'skills';}
function skillLevel(h,kind,id){const box=h?.[levelField(kind)];if(!box||id==null)return 0;return Array.isArray(box)?Number(box[skillIndexOf(h.job,kind,id)])||0:Number(box[id])||0;} // index-ok: 過渡期陣列格式
function setSkillLevel(h,kind,id,n){if(!h||id==null)return;const f=levelField(kind);if(Array.isArray(h[f])){const i=skillIndexOf(h.job,kind,id);if(i>=0)h[f][i]=n;return;}h[f]??={};if(n>0)h[f][id]=n;else delete h[f][id];} // index-ok: 過渡期陣列格式
// 平衡檔技能列 id（共用技能帶職業尾碼）對應的執行期技能。
function coreRowFor(job,rowId){return (CLASSES[job]?.skills||[]).find(sk=>sk?.[6]?.sharedId===rowId||sk?.[6]?.id===rowId)||null;}
function supportRowFor(job,rowId){return (SUPPORT[job]||[]).find(sk=>sk?.id===rowId)||null;}
function coreSkillById(job,id){return CLASSES[job]?.skills?.[skillIndexOf(job,'core',id)];} // index-ok: 技能 id 查技能池
function supportSkillById(job,id){return SUPPORT[job]?.[skillIndexOf(job,'support',id)];} // index-ok: 技能 id 查技能池
// 技能列本身的 id；裝備詞綴的技能欄位（新存 skillId，舊存檔為技能池位置）轉成技能 id。
function coreSkillId(sk){return sk?.[6]?.id||sk?.[6]?.sharedId||null;}
function affixSkillId(g,a){if(typeof a?.skillId==='string')return a.skillId;return Number.isInteger(a?.skill)?skillIdAt(g?.job??state?.job,'core',a.skill)??null:null;}
function slotIdAt(job,kind,i){return i===null||i===undefined?null:skillIdAt(job,kind,i)??null;}
function levelAt(h,kind,i){return skillLevel(h,kind,skillIdAt(h?.job,kind,i));}
function setLevelAt(h,kind,i,n){setSkillLevel(h,kind,skillIdAt(h?.job,kind,i),n);}
function learnedIds(h,kind){const box=h?.[levelField(kind)];if(!box)return [];return Array.isArray(box)?box.map((v,i)=>v>0?skillIdAt(h.job,kind,i):null).filter(Boolean):Object.keys(box).filter(id=>box[id]>0);} // index-ok: 過渡期陣列格式
// 地圖引用：資料可寫地圖 id（map-nameless-forest），舊資料與舊存檔可能是位置數字；回傳目前位置，找不到為 -1。
function mapRef(k){if(Number.isInteger(k))return k;if(typeof k==='string'){if(/^-?\d+$/.test(k))return Number(k);return (globalThis.__EMBERWILD_GAMEPLAY_SETTINGS?.maps?.catalog||[]).findIndex(m=>m?.id===k);}return -1;} // index-ok: 地圖 id 轉執行期位置
function saveMapIds(){const c=globalThis.__EMBERWILD_GAMEPLAY_SETTINGS?.maps?.catalog;return Array.isArray(c)&&c.length===MAPS.length?c.map(m=>m?.id):null;}
function skillSaveTables(){return {maps:saveMapIds(),jobs:CLASSES.map(c=>c.id),forms:typeof ITEM_FORMS!=='undefined'?ITEM_FORMS.map(g=>g.map(s=>s.map(f=>f?.id))):null,core:CLASSES.map((c,job)=>c.skills.map((_,i)=>skillIdAt(job,'core',i))),support:SUPPORT.map((list,job)=>list.map((_,i)=>skillIdAt(job,'support',i)))};}
function serializeParty(space,replacer){return JSON.stringify(EmberwildSaveIds.encodeSave(packParty(),skillSaveTables()),replacer,space);}
// v0.173: the reason of the last refused save, so a failed action can say why it was not kept.
globalThis.__EMBERWILD_SAVE_ERROR='';
globalThis.saveFailureText=function(){const r=globalThis.__EMBERWILD_SAVE_ERROR;return '無法儲存'+(r?'（'+r+'）':'');};
save=function(show=false){
 globalThis.__EMBERWILD_SAVE_ERROR='';
 if(globalThis.__EMBERWILD_SAVE_OWNER===false){globalThis.__EMBERWILD_SAVE_ERROR='存檔已交給其他分頁，請重新整理此頁';return false;}
 if(globalThis.__EMBERWILD_BALANCE_SOURCE&&!globalThis.__EMBERWILD_BALANCE_READY)return true;
 if(globalThis.__EMBERWILD_TEAM_BOOT_RAW&&!globalThis.__EMBERWILD_TEAM_READY)return;
 if(!saveReady||!state||partyBusy)return;
 if(!party)party=createParty(state);
 let payload,previous=null;
 try{
  payload=serializeParty(undefined,(key,value)=>{if(typeof value==='number'&&!Number.isFinite(value))throw Error('存檔包含非有限數值：'+key);return value;});
  previous=localStorage.getItem(KEY);
  // On the first save after backup recovery, the previous primary is known bad.
  // Never replace the only verified backup with those unreadable bytes.
  // When the game started from a verified backup, keep that recovery point for
  // the entire session. A newly written primary is not cold-load verified yet.
  // Rotate only bytes committed by this game session (or validated at boot).
  // If another writer or a damaged storage entry changed KEY, never copy it
  // over the previously verified backup.
  if(previous&&previous===globalThis.__EMBERWILD_BOOT_SAVE_RAW&&previous!==payload&&!globalThis.__EMBERWILD_RECOVERED_BACKUP_SESSION&&previous!==globalThis.__EMBERWILD_UNREADABLE_PRIMARY_RAW){try{localStorage.setItem(BACKUP_KEY,previous);}catch{}}
  // A failed primary write must never delete the last recovery copy to make
  // room for a retry. Report failure and keep the previously committed main.
  localStorage.setItem(KEY,payload);
  globalThis.__EMBERWILD_BOOT_SAVE_RAW=payload;
  // Keep the restored-backup flag until a fresh browser boot has verified the
  // primary. Deleting it here would allow the next timer save to rotate again.
  delete globalThis.__EMBERWILD_UNREADABLE_PRIMARY_RAW;
  if(show)toast('隊伍進度已儲存');
  return true;
 }catch(e){
  console.warn('存檔寫入失敗',e);
  globalThis.__EMBERWILD_SAVE_ERROR=/quota/i.test(e?.name+' '+e?.message)?'瀏覽器儲存空間已滿':String(e?.message||e);
  toast('無法自動儲存，舊存檔仍保留；請匯出 JSON 備份');
  return false;
 }
};
function validateParty(data){
 data=repairMemberVitals(data);
 data=EmberwildSaveIds.decodeSave(data,skillSaveTables());
 data=EmberwildGearInventory.prepareSave(data);
 data=EmberwildTimedBoosts.prepareSave(data);
 EmberwildCompanionSkills.validateUnlockProgress(data?.companionUnlocks);
 EmberwildAchievements.validateState(data?.achievements);
 EmberwildAchievements.validateMailbox(data?.mailbox);
 EmberwildAchievements.validateNumberReminders(data?.numberReminders);
 data=EmberwildTeams.prepareSave(data);
 data=EmberwildTokens.prepareSave(data,RULES.bagCapacity);
 if(data?.version!==3){const h=initHero(solo.validateSave(data));return createParty(h);}
 if(!Array.isArray(data.members)||data.members.length<1||data.members.length>513||!Array.isArray(data.active)||data.active.length<1||data.active.length>3||new Set(data.active).size!==data.active.length||!['single','group'].includes(data.encounterMode)||!Number.isInteger(data.map)||!MAPS[data.map]||![0,1,2].includes(data.difficulty)||typeof data.cleared!=='boolean')throw Error('隊伍資料無效');
 const playTimeMs=Number.isSafeInteger(data.playTimeMs)&&data.playTimeMs>=0?data.playTimeMs:0;
 const result={bagExpansions:EmberwildInventory.normalizeExpansions(data.bagExpansions),numberReminders:EmberwildAchievements.validateNumberReminders(data.numberReminders),mailbox:EmberwildAchievements.validateMailbox(data.mailbox),achievements:EmberwildAchievements.validateState(data.achievements),companionUnlocks:EmberwildCompanionSkills.validateUnlockProgress(data.companionUnlocks),companionEquipmentVersion:EmberwildTokens.VERSION,version:3,enlisted:data.enlisted,members:[],active:[...data.active],selected:data.selected,map:data.map,difficulty:data.difficulty,encounterMode:'group',cleared:data.cleared,playTimeMs,companionNames:data.companionNames,companionProfiles:data.companionProfiles,...EmberwildTimedBoosts.validateState(data)};
 for(const raw of data.members){
  // Reserves may be below the expedition level; validate their personal data at home.
  const companion=result.members.length>0,h=solo.validateSave({...raw,map:0},{companion});initHero(h);
  if(h.companionId!==undefined&&(!(typeof h.companionId==='string'&&/^[a-z0-9-]{1,60}$/.test(h.companionId))||EmberwildCompanions.defaultPlans.find(p=>p.id===h.companionId)?.job!==h.job&&data.companionProfiles?.[h.companionId]?.job!==h.job))throw Error('夥伴識別無效');
  if(!h.supportLevels||typeof h.supportLevels!=='object'||Array.isArray(h.supportLevels)||Object.entries(h.supportLevels).some(([id,n])=>skillIndexOf(h.job,'support',id)<0||!Number.isInteger(n)||n<1||n>Math.max(1,Math.floor(GS('skills.support.maxLevel',5))))||!Array.isArray(h.supportSlots)||h.supportSlots.length!==((h.skillLoadout||companion)?globalThis.__EMBERWILD_SKILLS?.slotCounts(h).support??2:2)||h.supportSlots.some(id=>id!==null&&skillLevel(h,'support',id)<1)||new Set(h.supportSlots.filter(i=>i!==null)).size!==h.supportSlots.filter(i=>i!==null).length)throw Error('輔助技能資料無效');
  if(result.members.length===0)h.playerId=raw.playerId??h.job;
  result.members.push(h);
 }
 if(result.enlisted!==undefined){const keys=result.members.map(memberKey);if(!Array.isArray(result.enlisted)||!result.enlisted.length||new Set(result.enlisted).size!==result.enlisted.length||result.enlisted.some(k=>!keys.includes(k))||result.active.some(k=>!result.enlisted.includes(k)))throw Error('現役夥伴資料無效');if(!result.enlisted.includes(result.selected))result.selected=result.enlisted[0];}
 if(result.members[0].companionId!==undefined||new Set(result.members.map(memberKey)).size!==result.members.length||!result.members.some(h=>memberKey(h)===result.selected)||result.active.some(key=>!result.members.some(h=>memberKey(h)===key))||!mapUnlocked(result.map,result.members[0],{members:result.members,achievements:data.achievements,mapClears:data.mapClears}))throw Error('隊伍角色或區域未解鎖');
 const tokenIds=new Set();for(const [i,h] of result.members.entries()){h.tokenId??=null;if(h.tokenId!==null&&(i===0||typeof h.tokenId!=='string'||tokenIds.has(h.tokenId)||!result.members.some(x=>x.bag.some(g=>g.id===h.tokenId&&EmberwildTokens.isToken(g)))))throw Error('信物穿戴關係無效');if(h.tokenId)tokenIds.add(h.tokenId);}
 return result;
}
function loadParty(data){const validated=validateParty(data);resetSession();party=validated;ensureAccountResources();ensureSharedGear();ensureSharedItems();ensureAccountQuests();restorePendingAffixes(validated.pendingAffixes);delete party.pendingAffixes;state=partyMember(party.selected);syncParty();resetEncounter();for(const h of party.members)withHero(h,clampVitals);}
start=function(job){party=null;solo.start(job);party=createParty(state);save();render();};
resetEncounter=function(){solo.resetEncounter();foes=[];effects=[];partyClock=0;actorCooldowns={};supportCooldowns={};if(party)for(const h of party.members)h.shield=0;};
function selectHero(key){if(!party)return;const h=partyMember(key);if(!h||typeof isPartnerEnlisted==='function'&&!isPartnerEnlisted(h))return;closeModal();party.selected=key;state=h;pendingAffix=null;forgeSelection=null;save();render();}
function recruitHero(job){if(!party||party.members.some(h=>h.job===job)||!CLASSES[job])return;resetEncounter();const h=initial(job);h.won=!!party.cleared;h.hp=solo.stats(h).hp;party.members.push(h);if(party.active.length<3)party.active.push(job);syncParty();save();render();toast('新同伴已加入；技能與裝備需獨立配置');}
function toggleMember(key){const h=partyMember(key);if(!h)return;const present=party.active.includes(key);if(present&&party.active.length===1)return toast('至少需要一名出戰角色');if(!present&&party.active.length>=3)return toast('最多三名出戰角色，請先將一人移至候補');if(!present&&!solo.canVisit(party.map,h))return toast('此角色未達目前地圖門檻，請先切換較低級地圖');const deferRoster=!!globalThis.EmberwildBattleConfiguration?.pending();if(!deferRoster)resetEncounter();else EmberwildBattleConfiguration.notify();if(present)party.active=party.active.filter(j=>j!==key);else party.active.push(key);save();render();}
// The protagonist's exploration opens maps for the whole party.
chooseMap=function(mi){if(!canVisit(mi))return;resetEncounter();party.map=mi;syncParty();save();render();};
changeDifficulty=function(value){const mode=Number(value);if(!DIFFICULTY_OPEN.includes(mode))return;resetEncounter();party.difficulty=mode;syncParty();save();render();};
function setEncounterMode(mode){if(mode!=='group')return;resetEncounter();party.encounterMode='group';save();render();}
// v0.327 法師詛咒：受詛咒的敵人；法師的普攻與技能主目標優先選它。
function cursedEnemy(e){return !!e&&effects.some(x=>x.curse&&x.target===e.id&&x.until>partyClock);}
// 詛咒的受傷加成倍率；resolveHit 已透過 damageAmp 計入，輔助追打用這個補上；持續傷害（中毒、狀態跳傷）不吃。
function curseDamageTakenMultiplier(e){return 1+(e?effects.filter(x=>x.curse&&x.kind==='damageAmp'&&x.target===e.id&&x.until>partyClock).reduce((n,x)=>n+x.value,0):0);}
function preferCursed(list,h){if(!h||h.job!==1||!Object.hasOwn(h,'job'))return list;const c=list.filter(cursedEnemy);return c.length?[...c,...list.filter(e=>!cursedEnemy(e))]:list;}
function effectTotal(target,kind){return effects.filter(e=>e.target===target&&e.kind===kind&&e.until>partyClock).reduce((sum,e)=>sum+e.value,0);}
function heroKey(h){return 'hero-'+memberKey(h);}
function healingAmount(h,amount){return globalThis.scaleHeroHealing?.(h,amount)??amount;}
function battleStats(h){const v=solo.stats(h),key=heroKey(h);v.atk=Math.round(v.atk*(1+effectTotal(key,'attack')));v.crit=Math.min(GAME_BALANCE.combat.statCaps.crit,v.crit+effectTotal(key,'critical'));return v;}
function learnSupport(i){const sk=SUPPORT[state.job][i];if(!sk||levelAt(state,'support',i)>=Math.max(1,Math.floor(GS('skills.support.maxLevel',5)))||!skillPrerequisitesMet(sk,state))return;setLevelAt(state,'support',i,levelAt(state,'support',i)+1);save();render();}
function slotSupport(i,slot){if(![0,1].includes(slot)||i!==null&&(!Number.isInteger(i)||!levelAt(state,'support',i)||typeof skillAllowedForPartner==='function'&&!skillAllowedForPartner(state,SUPPORT[state.job]?.[i])))return;const sid=slotIdAt(state.job,'support',i);if(sid!==null&&state.supportSlots[1-slot]===sid)state.supportSlots[1-slot]=null;state.supportSlots[slot]=sid;save();render();}
toggleBattle=function(){if(!living().length)return toast('請先戰後恢復');running=!running;if(running&&!foes.length)spawnGroup();render();};
var castPartySkill;
var partyPicker;
// Insert the picker's nodes in front instead of re-serializing the whole app (it is usually empty).
render=function(){solo.render();if(state&&party){const html=partyPicker();if(html)$('app').insertAdjacentHTML('afterbegin',html);}};
function combatStatusDetail(e){
 const pct=Number((Math.max(0,Number(e?.value)||0)*100).toFixed(1));
 const detail={
  attack:'攻擊增加 '+pct+'%',
  guard:'受到傷害減少 '+pct+'%',
  fracture:'防禦降低 '+pct+'%',
  power:'技能效果增加 '+pct+'%',
  weaken:'攻擊降低 '+pct+'%',
  damageAmp:'承受傷害增加 '+pct+'%',
  critical:'暴擊率增加 '+pct+'%',
  regen:'每回合恢復最大生命 '+pct+'%（施放時也立即恢復一次）'
 }[e?.kind];
 if(detail)return detail;
 if(e?.kind==='speedPct')return '速度 +'+Number((Number(e.value)||0).toFixed(2))+'%'+(e.stacks?'（'+e.stacks+' 層）':'');
 if(e?.kind==='followup')return '受到攻擊時追加來源角色攻擊力 '+pct+'% 的'+(ELEMENTS[e.element]||e.element||'無')+'屬性追打';
 return (EFFECT_NAMES[e?.kind]||e?.kind||'狀態效果')+(pct?' '+pct+'%':'');
}
function combatStatusBadge(name,turns,detail,labelExtra=''){
 const left=Number(turns),time=Number.isFinite(left)?' '+Math.max(0,Math.ceil(left))+'t':'';
 const label=String(name||'狀態')+(labelExtra?' '+labelExtra:'')+time;
 const tooltip=String(detail||name||'狀態效果');
 return `<span class="tag combat-status-badge" title="${esc(tooltip)}" aria-label="${esc(label+'：'+tooltip)}">${esc(label)}</span>`;
}
function effectBadges(key){return effects.filter(e=>e.target===key&&e.until>partyClock).map(e=>combatStatusBadge(e.name,e.until-partyClock,combatStatusDetail(e))).join('');}
battleView=function(){const m=MAPS[party.map];
const skillLine=(h,slots,list,cds)=>slots.map(id=>{const i=id===null?-1:skillIndexOf(h.job,list===SUPPORT[h.job]?'support':'core',id);if(i<0||!list[i])return '未配置';const left=Math.max(0,Math.floor(cds[memberKey(h)+':'+id]||0));return esc(Array.isArray(list[i])?list[i][0]:list[i].name)+' <em>'+(left?left+' 回合':'就緒')+'</em>';}).join(' ／ ');
return heading('EXPEDITION / 遠征手札',m.name,`<span class="tag">${running?'探索中':foes.length?'已暫停':'整備中'} · 第 ${partyClock} 秒</span>`)+`<div class="expedition-progress">${playerProgressView('exploration')}</div>`+modePicker()+`<div class="text-battle-layout"><section class="panel party-combat"><div class="actions"><span class="tag">群怪 · 3～6 隻</span><button class="primary" onclick="toggleBattle()">${running?'暫停戰鬥':'開始探索'}</button></div><p class="small combat-rule">1倍速每回合至少 6 秒 · 技能冷卻按各單位回合 · 集火首位存活敵人 · 戰後全隊回滿生命</p><div class="squad-field"><section class="squad-allies"><h3>出戰隊員 <small>${heroes().length} / 3</small></h3>${heroes().map(h=>{const v=solo.stats(h);return `<article data-combat-id="${heroKey(h)}" class="unit ${h.hp<=0?'fallen':''}" ${actionVisualStyle(heroKey(h))}><div class="unit-title"><b>${esc(characterName(h))}</b><span>${h.hp<=0?'倒下':esc(CLASSES[h.job]?.name||'')}</span></div><div class="unit-numbers"><span>生命 <b>${Math.ceil(h.hp)} / ${v.hp}</b></span><span>護盾 <b>${Math.round(h.shield)}</b> · ${ELEMENTS[weaponElement(h)]}普攻 · 速度 ${EmberwildActionSpeed.formatPct(Number(battleStats(h).speedPct)||0)}</span></div>${battleHealthMeter(h.hp,v.hp,battleShieldValue(h))}<div class="unit-skills"><div>主動｜${skillLine(h,h.active,CLASSES[h.job].skills,actorCooldowns)}</div><div>輔助｜${skillLine(h,h.supportSlots,SUPPORT[h.job],supportCooldowns)}</div></div><div class="unit-effects">${effectBadges(heroKey(h))}<span class="small supply-countdown" data-job="${memberKey(h)}">${supplyStatus(h)}</span></div></article>`;}).join('')}</section><section class="squad-enemies"><h3>遭遇敵人 <small>${foes.filter(e=>e.hp>0).length} / ${foes.length}</small></h3>${foes.length?foes.map((e,i)=>`<article data-combat-id="${e.id}" class="unit ${e.hp<=0?'fallen':''}" ${actionVisualStyle(e.id)}><div class="unit-title"><b>${esc(enemyDisplayName(e))}</b><span>LV ${e.lv} · ${e.hp<=0?'已擊敗':e.kind==='boss'?'首領':e.kind==='elite'?'菁英':'普通'}</span></div><div class="unit-numbers"><span>生命 <b>${Math.ceil(e.hp)} / ${e.maxhp}</b></span><span class="element-${e.element}">${ELEMENTS[e.element]} · ${RACES[e.race]} · 攻擊 ${e.atk} / 防禦 ${e.def} · 速度 ${combatSpeed(e)}</span></div>${battleHealthMeter(e.hp,e.maxhp,battleShieldValue(e))}<div class="unit-effects enemy-status-effects">${effectBadges(e.id)}</div><div class="enemy-action-status">${typeof enemySharedSkillStatus==='function'?enemySharedSkillStatus(e):''}</div></article>`).join(''):'<p class="empty">尚無遭遇<br>開始探索，遭遇3～6隻敵人。</p>'}</section></div></section></div>${battleBuffPanel()}<section class="panel expedition-tools"><div class="compact-supplies"><b>補給 · ${esc(characterName(state))}</b><button onclick="setTab('shop')">商店</button><button onclick="potion()" ${state.potions<1?'disabled':''}>喝藥 (${state.potions})</button><button onclick="buyPotion()" ${state.gold<75?'disabled':''}>藥水 +5／75 金幣</button><label class="auto-potion"><input type="checkbox" ${state.autoPotion?'checked':''} onchange="state.autoPotion=this.checked;save()">生命低於 35% 自動喝藥</label></div><div class="map-list-heading"><h2>探索地圖</h2><button onclick="showRegionBestiary()">圖鑑</button><span class="small">目前：${m.name} · 出戰全員須符合門檻</span></div><div class="compact-map-list" aria-label="探索地圖">${MAPS.map((area,i)=>`<button class="map-list-row ${party.map===i?'selected':''}" ${canVisit(i)?'':'disabled'} onclick="chooseMap(${i})"><span class="map-level">推薦等級 ${mapRecommendedGearLevel(i)}</span><b>${area.name}</b><span class="map-access">${party.map===i?'目前區域':canVisit(i)?'前往':'未解鎖'}</span></button>`).join('')}</div><details><summary>區域圖鑑與掉落</summary>${m.mobs.concat([m.boss]).map(x=>`<p><b>${x[0]}</b> · ${ELEMENTS[species.get(x[2])?.element||'physical']}／${RACES[species.get(x[2])?.race||'beast']}<br>專屬掉落：${x[2]}</p>`).join('')}</details></section>`;};
skillsView=function(){return `<section class="panel"><h2>輔助技能 · 額外兩槽</h2><p>不占原本兩個主動槽。每回合檢查冷卻，自動施放；最高 5 級。每級增加基礎效果 20%，持續時間與冷卻不變。同來源同技能刷新時間，不重複疊加；不同來源可相加。此類技能暫不鑲嵌寶石。</p><div class="actions">${state.supportSlots.map((id,i)=>`<span>槽 ${i+1}：${id===null?'空':esc(supportSkillById(state.job,id)?.name||'')+skillTypeBadges(state.job,skillIndexOf(state.job,'support',id),'support')}<button onclick="slotSupport(null,${i})">清空</button></span>`).join('')}</div><div class="cards">${SUPPORT[state.job].map((sk,i)=>`<article class="card"><h3>${sk.name} [${ELEMENTS[sk.element]}] Lv.${levelAt(state,'support',i)}/${Math.max(1,Math.floor(GS('skills.support.maxLevel',5)))}</h3>${skillTypeBadges(state.job,i,'support')}${skillMechanicsDetails(state.job,i,'support')}<p>${TARGET_NAMES[sk.target]} · ${EFFECT_NAMES[sk.kind]} ${+(sk.value*(1+Math.max(0,levelAt(state,'support',i)-1)*GS('skills.support.effectPerExtraLevel',.2))*100).toFixed(1)}%<br>持續 ${sk.duration} 戰鬥回合 / 冷卻 ${sk.cooldown} 回合<br>需求人物等級 Lv.${Math.max(1,Number(sk.level)||1)}</p><button onclick="learnSupport(${i})" ${levelAt(state,'support',i)>=Math.max(1,Math.floor(GS('skills.support.maxLevel',5)))?'disabled':''}>${levelAt(state,'support',i)?'升級1點':'學習'}</button>${[0,1].map(slot=>`<button onclick="slotSupport(${i},${slot})" ${levelAt(state,'support',i)?'':'disabled'}>設定槽 ${slot+1}</button>`).join('')}</article>`).join('')}</div></section>`+solo.skillsView();};
guideView=function(){return `<section class="panel"><h2>3.0 · 小隊遠征</h2><p>建立一位自由培養的玩家角色，再從五位固定走向夥伴中招募；最多三人出戰。角色操作頁可獨立切換對象；金幣、材料、寶石、消耗品與背包由帳號共用，角色保有各自的穿戴及技能，任務由帳號共用。夥伴加入時依出戰最低等級配置固定技能，並帶來五件普通白板裝備；升級後自動成長。</p><p>固定群怪模式，每場3～6隻。每隻怪物只結算一次戰利品，隨機交給一位出戰角色；經驗由出戰成員平分，倒下成員也分得經驗，候補不分得。治療技能自動支援生命比例最低的存活隊員，吸血僅回復本人且不計溢出傷害。</p><p>每人有兩個主動槽、兩個輔助槽，以及已配置的普攻觸發技。輔助技能不消耗主要行動；輔助處理後，每名角色在自己的回合最多只會施放 1 個可用主動技能，若沒有可用主動技能才進行普攻與觸發判定。主動技能或普攻執行後即結束該角色回合。速度縮短行動間隔，最多每秒普攻 1.5 次；不縮短技能冷卻。BUFF／DEBUFF 以戰鬥回合計時，暫停和對話框不會推進；換圖、換出戰成員會清除遭遇及效果。全隊戰後回滿生命，倒下隊員可在戰後恢復。</p><p>多來源減傷最高 75%、破甲最高 75%、敵方攻擊降低最高 70%、戰鬥暴擊率最高 85%。存檔保存全隊養成、未確認洗鍊與消耗品剩餘回合；不保存當前敵人與戰鬥技能效果。</p></section>`+solo.guideView();};
// Android browsers ignore a click on a detached link and give no feedback: the link joins the page for the click,
// the object URL lives long enough for slow downloads, and a toast reports the result either way.
exportSave=function(){if(!state)return toast('請先建立角色');save();try{const blob=new Blob([serializeParty(2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`dreaming-abyss-party-${new Date().toISOString().slice(0,10)}.json`;a.rel='noopener';a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);toast('已匯出存檔，請到瀏覽器的下載項目查看');}catch(error){toast('匯出失敗：'+(error?.message||error));}};
importSave=async function(ev){const f=ev.target.files[0];ev.target.value='';if(!f)return;try{if(f.size>8e6)throw Error('存檔過大');const migrated=migrateWorldSave(JSON.parse(await f.text())),preview=validateParty(migrated);pendingImport=migrated;running=false;$('modal').innerHTML=`<h2>載入隊伍？</h2><p>${preview.members.map(h=>esc(characterName(h))).join('、')}</p><p>確認後取代目前全隊進度。</p><button onclick="acceptImport()">確認載入</button><button onclick="closeModal();pendingImport=null">取消</button>`;$('modal').showModal();}catch(e){pendingImport=null;console.warn('手動匯入存檔失敗',e);toast('匯入失敗：'+e.message);}};
acceptImport=function(){if(!pendingImport)return;const data=pendingImport;try{loadParty(data);closeModal();const stored=save();pendingImport=null;render();toast(stored===false?'存檔已載入，但瀏覽器無法寫入；請先匯出 JSON 備份':'存檔已匯入');}catch(e){pendingImport=null;console.warn('套用匯入存檔失敗',e);toast('匯入失敗：'+e.message);}};
newGame=function(){resetSession();party=null;state=null;delete globalThis.__EMBERWILD_RECOVERED_BACKUP_SESSION;delete globalThis.__EMBERWILD_UNREADABLE_PRIMARY_RAW;try{localStorage.removeItem(KEY);localStorage.removeItem(BACKUP_KEY);localStorage.removeItem(VERIFIED_KEY);}catch{}closeModal();$('wallet').textContent='';render();};


const partyGearDetail=showGearDetail;
showGearDetail=function(id){partyGearDetail(id);const g=findGear(id);if(!g||state.equipped.includes(id))return;const recipient=party.members.find(h=>h.job===g.job&&h!==state);if(recipient)$('modal').innerHTML+=`<div class="actions"><button onclick="transferGear('${g.id}',${keyArg(recipient)})">交給${esc(characterName(recipient))}</button></div>`;};
function transferGear(id,job){const item=findGear(id),target=partyMember(job);if(!item||!target||target===state||state.equipped.includes(id)||item.job!==target.job)return;if(target.bag.length>=RULES.bagCapacity)return toast('對方背包已滿');state.bag=state.bag.filter(g=>g.id!==id);target.bag.push(item);closeModal();save();render();toast('裝備已交給'+CLASSES[target.job].name);}


// Preserve in-panel scrolling and disclosure state across automatic redraws.
const stablePartyRender=render;
let previousViewKey=null;
const viewPositions=new Map();
const SCROLL_REGIONS='#app,.layout>main .bag-grid-pane,.layout>main,.layout>aside,.current-events,.history-events,.unit-effects,.unit-skills,.inventory-table,.buff-table-scroll,.compact-map-list,.member-content,.member-skill-content,.member-equipment-content,.page-owner-content,.inline-equipment-list,.worn-overview,.worn-character-list,.worn-detail-pane,.guide-scroll,.forge-detail-pane,.forge-gear-list,.player-skill-page,.layout>aside nav,.layout>aside .mobile-more-pages,.party-picker,.party-tabs,.journal-content,.journal-loot-list,.layout>main .inventory-list-scroll,.layout>main .inventory-detail-wrap,.layout>main .shop-catalog-scroll,.layout>main .account-material-groups,.layout>main .companion-management-page,.layout>main .partner-owned-list,.layout>main .character-ability-scroll,.layout>main .squad-allies,.layout>main .squad-enemies,.layout>main .expedition-control-card,.layout>main .expedition-tools>details,.layout>main .initiative-panel,.layout>main .last-actions,.layout>main .roster-page,.layout>main .shared-shop-grid,.mobile-journal-body,.mobile-loot-body,.layout>main .forge-layout,.layout>main .forge-preview,.layout>main .forge-controls,.layout>main .squad-field,.layout>main .filters,.layout>main .cards>.card,.layout>main .material-panel,.layout>main .destination-panel';
const SCROLL_REGION_TYPES=SCROLL_REGIONS.split(',');
function scrollRegionEntries(){
 const seen=new Map();
 return [...document.querySelectorAll(SCROLL_REGIONS)].map(el=>{
  // Conditional panels must not shift the scroll positions of unrelated regions.
  const type=el.id?'id:'+el.id:SCROLL_REGION_TYPES.find(selector=>el.matches?.(selector))||el.tagName;
  const order=seen.get(type)||0;
  seen.set(type,order+1);
  return [type+':'+order,el];
 });
}
render=function(){
 if(document.querySelectorAll&&previousViewKey){
  viewPositions.set(previousViewKey,{
   scroll:scrollRegionEntries().map(([name,el])=>[name,el.scrollTop,el.scrollLeft]),
   details:[...document.querySelectorAll('.layout main details')].map(el=>el.open)
  });
 }
 stablePartyRender();
 const key=state?tab+':'+(party?memberKey(pageHero(tab)):state.job):'start',position=viewPositions.get(key);
 if(position&&document.querySelectorAll){
  [...document.querySelectorAll('.layout main details')].forEach((el,i)=>{el.open=!!position.details[i];});
  const savedScroll=new Map(position.scroll.map(([name,top,left])=>[name,[top,left]]));scrollRegionEntries().forEach(([name,el])=>{const coords=savedScroll.get(name);if(coords){el.scrollTop=coords[0];el.scrollLeft=coords[1];}});
 }
 previousViewKey=key;
};

// Elemental equipment, parallel regions and expedition supplies.
const ELEMENTS={physical:'無屬性',fire:'火',ice:'冰',wind:'風',light:'光',shadow:'暗'};
const RACES={beast:'野獸',plant:'植物',undead:'不死',construct:'構裝',demon:'惡魔',spirit:'精靈'};




SUPPORT.forEach(list=>list.forEach(sk=>{sk.element??='physical';}));
const species=new Map();
MAPS.forEach(map=>{map.mobs.concat([map.boss]).forEach((m,i)=>species.set(m[2],{element:map.element||'physical',race:map.races?.[i]||'beast'}));});
















const GLOBAL_EQUIPMENT_FORM_GROUP=CLASSES.length;
function normalizeEquipmentFormsArray(forms){
 if(!Array.isArray(forms))return forms;const classCount=CLASSES.length;
 while(forms.length<classCount)forms.push([[],[],[],[]]);
 for(let job=0;job<classCount;job++){let slots=Array.isArray(forms[job])?forms[job]:[];if(slots.length===3){const mixed=Array.isArray(slots[2])?slots[2]:[],offhand=mixed.length?[mixed[0]]:[],accessories=mixed.slice(1);if(!accessories.length&&mixed[0])accessories.push(JSON.parse(JSON.stringify(mixed[0])));slots=[Array.isArray(slots[0])?slots[0]:[],Array.isArray(slots[1])?slots[1]:[],offhand,accessories];}while(slots.length<4)slots.push([]);forms[job]=slots.slice(0,4);}
 let globalSlots=Array.isArray(forms[classCount])?forms[classCount]:[[],[],[],[]];if(globalSlots.length===3){const mixed=Array.isArray(globalSlots[2])?globalSlots[2]:[];globalSlots=[Array.isArray(globalSlots[0])?globalSlots[0]:[],Array.isArray(globalSlots[1])?globalSlots[1]:[],mixed.length?[mixed[0]]:[],mixed.slice(1)];}while(globalSlots.length<4)globalSlots.push([]);forms[classCount]=globalSlots.slice(0,4);forms.length=classCount+1;return forms;
}
normalizeEquipmentFormsArray(ITEM_FORMS);
function equipmentFormGroup(g){const group=Number.isInteger(g?.formJob)?g.formJob:Number(g?.job);return Number.isInteger(group)&&group>=0&&group<ITEM_FORMS.length?group:Number(g?.job)||0;}
function rollEquipmentForm(job,slot){const candidates=[];for(const group of [job,GLOBAL_EQUIPMENT_FORM_GROUP])for(let index=0;index<(ITEM_FORMS[group]?.[slot]?.length||0);index++){
 const id=ITEM_FORMS[group][slot][index].id;
 if(!globalThis.__EMBERWILD_STORY?.isRewardForm(id)&&!globalThis.__EMBERWILD_EQUIPMENT_SKILLS?.dropOnlyForm(id))candidates.push({group,index});
 }
 // v0.215: a class may have no template of its own for a slot (armor is one shared template); use another class group's form this job can wear.
 if(!candidates.length)for(let group=0;group<CLASSES.length;group++)if(group!==job)for(let index=0;index<(ITEM_FORMS[group]?.[slot]?.length||0);index++){
  const form=ITEM_FORMS[group][slot][index];
  if((form.wearableJobs||[]).includes(job)&&!globalThis.__EMBERWILD_STORY?.isRewardForm(form.id)&&!globalThis.__EMBERWILD_EQUIPMENT_SKILLS?.dropOnlyForm(form.id))candidates.push({group,index});
 }
 return candidates.length?candidates[rand(candidates.length)]:{group:job,index:0};}
function gearEquipPositions(g){return g?.slot===3?[3,4]:Number.isInteger(g?.slot)&&g.slot>=0&&g.slot<=2?[g.slot]:[];}
function bossEquipmentSlot(family){return [0,1,2,0,1,3][Math.max(0,Math.min(5,Number(family)||0))]??0;}
function normalizeEquipmentFormWearability(){
 const all=CLASSES.map((_,i)=>i);
 ITEM_FORMS.forEach((slots,job)=>slots.forEach((forms,slot)=>forms.forEach(form=>{
  if(!form||typeof form!=="object")return;
  const fallback=job>=CLASSES.length||slot===1?[...all]:[job],raw=Array.isArray(form.wearableJobs)?form.wearableJobs:fallback;
  const jobs=[...new Set(raw.map(Number).filter(j=>Number.isInteger(j)&&j>=0&&j<CLASSES.length))];
  form.wearableJobs=jobs.length?jobs:fallback;
 })));
}
normalizeEquipmentFormWearability();
function gearWearableJobs(g){
 if(!g)return [];
 const all=CLASSES.map((_,i)=>i),form=itemForm(g),fallback=g.slot===1?all:[Number(g.job)];
 const raw=Array.isArray(form?.wearableJobs)?form.wearableJobs:fallback;
 const jobs=[...new Set(raw.map(Number).filter(j=>Number.isInteger(j)&&j>=0&&j<CLASSES.length))];
 return jobs.length?jobs:fallback.filter(j=>Number.isInteger(j)&&j>=0&&j<CLASSES.length);
}
function gearWearableJobsText(g){const jobs=gearWearableJobs(g);return jobs.length===CLASSES.length?"全職業":jobs.map(j=>CLASSES[j]?.name).filter(Boolean).join("、")||"無";}
function normalizeEquippedWearability(){
 if(!party?.members)return;
 for(const h of party.members){while((h.equipped||[]).length<5)h.equipped.push(null);const seen=new Set();h.equipped=Array.from({length:5},(_,position)=>{const id=h.equipped[position];if(!id||seen.has(id))return null;const g=(h.bag||[]).find(x=>x.id===id);if(!g||!gearEquipPositions(g).includes(position)||!gearWearableJobs(g).includes(h.job))return null;seen.add(id);return id;});}
}
const oldEquipmentFactory=gear,oldEquipmentName=gearName,oldAffixLabel=affixLabel,oldStats=stats,oldHeroInit=initHero;
gearName=function(g){if(g.boss!==undefined&&MAPS[g.region]?.parallel)return (g.difficulty?'【'+MODES[g.difficulty].name+'】':'')+MAPS[g.region].boss[0]+'・'+CLASS_GEAR[g.job][g.slot];const name=oldEquipmentName(g),form=itemForm(g);return form?name.replace(CLASS_GEAR[g.job][g.slot],form.name):name;};
gear=function(slot=rand(4),rar=0,job=null){const g=oldEquipmentFactory(slot,rar,job),choice=rollEquipmentForm(g.job,slot);g.formJob=choice.group;g.form=choice.index;g.name=gearName(g);return g;};
const EXTRA_AFFIX_NAMES={6:'暴擊傷害',7:'防禦穿透',8:'生命竊取',9:'閃避率',12:'屬性傷害',13:'種族增傷',14:'屬性抗性',15:'攻擊力'};
affixLabel=function(a,g){if(a.type<6)return oldAffixLabel(a,g);return (a.element?ELEMENTS[a.element]+'屬性 ':a.race?'對'+RACES[a.race]+' ':'')+EXTRA_AFFIX_NAMES[a.type]+' +'+a.value+([10,11].includes(a.type)?'':'%');};
stats=function(h=state){const v=oldStats(h);Object.assign(v,{critDamage:1.5,pierce:0,lifesteal:0,evasion:0,elementBonus:0,elementDamage:{},raceDamage:{},resist:{}});
 for(const g of equipment(h)){const form=itemForm(g);if(form){for(const k of ['critDamage','pierce','lifesteal','evasion','elementBonus'])v[k]+=(form[k]||0)/100;}
 for(const a of g.affix){if(a.type>=6&&a.type<=9)v[{6:'critDamage',7:'pierce',8:'lifesteal',9:'evasion'}[a.type]]+=a.value/100;else if(a.type===12)v.elementDamage[a.element]=(v.elementDamage[a.element]||0)+a.value/100;else if(a.type===13)v.raceDamage[a.race]=(v.raceDamage[a.race]||0)+a.value/100;else if(a.type===14)v.resist[a.element]=(v.resist[a.element]||0)+a.value/100;}}
 v.pierce=Math.min(.65,v.pierce);v.evasion=Math.min(.45,v.evasion);v.lifesteal=Math.min(.25,v.lifesteal);return v;};
solo.stats=stats;
const PROC_SLOT_COUNT=2;
function legacyProcRates(settings=null){
 const p=settings?.skills?.proc,per=Math.max(0,Number.isFinite(Number(p?.perSkillLevel))?Number(p.perSkillLevel):GS('skills.proc.perSkillLevel',.025)),pre=Math.max(0,Number.isFinite(Number(p?.baseChance))?Number(p.baseChance):GS('skills.proc.baseChance',.22));
 return {base:Math.min(1,pre+per),per:Math.min(1,per)};
}
function ensureProcSkillMeta(job,id,settings=null){return ensureProcSkillMetaOf(coreSkillById(job,id),settings);}
function ensureProcSkillMetaOf(sk,settings=null){
if(!sk||sk[1]!=='proc')return null;
 if(!sk[6]||typeof sk[6]!=='object'||Array.isArray(sk[6]))sk[6]={};
 const d=legacyProcRates(settings);
 if(!Number.isFinite(sk[6].procBaseChance))sk[6].procBaseChance=d.base;
 if(!Number.isFinite(sk[6].procChancePerLevel))sk[6].procChancePerLevel=d.per;
 sk[6].procBaseChance=Math.max(0,Math.min(1,Number(sk[6].procBaseChance)));
 sk[6].procChancePerLevel=Math.max(0,Math.min(1,Number(sk[6].procChancePerLevel)));
 return sk[6];
}
function ensureAllProcSkillMeta(settings=null){for(let job=0;job<CLASSES.length;job++)for(const sk of CLASSES[job].skills)ensureProcSkillMetaOf(sk,settings);}
function validProcSkill(h,id){return id!=null&&coreSkillById(h?.job,id)?.[1]==='proc'&&skillLevel(h,'core',id)>0;}
function ensureProcSlots(h){
 if(!h)return h;
 if(globalThis.__EMBERWILD_SKILLS&&h.skillLoadout)return globalThis.__EMBERWILD_SKILLS.projectHero(h);
 const had=Array.isArray(h.procSlots);let slots=had?h.procSlots.slice(0,PROC_SLOT_COUNT):[];
 if(!had){const learned=[];for(const sk of CLASSES[h.job].skills){const id=coreSkillId(sk);if(validProcSkill(h,id))learned.push(id);}slots=learned.slice(0,PROC_SLOT_COUNT);}
 while(slots.length<PROC_SLOT_COUNT)slots.push(null);
 slots=slots.map(id=>id===null||validProcSkill(h,id)?id:null);
 if(slots[0]!==null&&slots[0]===slots[1])slots[1]=null;
 h.procSlots=slots;return h;
}
function slotProcSkill(id,slot){
 ensureProcSlots(state);if(!Number.isInteger(slot)||slot<0||slot>=PROC_SLOT_COUNT)return;
 if(id!==null&&!validProcSkill(state,id))return;
 const sid=id??null;if(sid!==null)for(let s=0;s<PROC_SLOT_COUNT;s++)if(s!==slot&&state.procSlots[s]===sid)state.procSlots[s]=null;
 state.procSlots[slot]=sid;save();render();
}
function clearProcSkill(slot){ensureProcSlots(state);if(!Number.isInteger(slot)||slot<0||slot>=PROC_SLOT_COUNT)return;state.procSlots[slot]=null;save();render();}
ensureAllProcSkillMeta();
initHero=function(h){oldHeroInit(h);h.consumables??={};h.imbue??=null;h.ward??=null;h.elementTonic??=null;ensureProcSlots(h);return h;};
// 攻擊屬性 → 被它剋制的屬性；圖鑑也讀這張表。
const ELEMENT_STRENGTHS={fire:'wind',wind:'ice',ice:'fire',light:'shadow',shadow:'light'};
function elementFactor(attack,defend){
 const m=GAME_BALANCE.combat.elementMultipliers;
 if(attack==='physical'||defend==='physical')return m.neutral;
 if(attack===defend)return m.same;
 const strengths=ELEMENT_STRENGTHS;
 if(strengths[attack]===defend)return m.strong;
 if(strengths[defend]===attack)return m.weak;
 return m.neutral;
}
function supplyEffect(h,key,element){return EmberwildTimedBoosts.elementalActive(h?.[key]).filter(b=>b.element===element).reduce((sum,b)=>sum+(Number.isFinite(b.effectPercent)?b.effectPercent/100:GS(key==='ward'?'combat.supply.wardResistance':'combat.supply.elementTonicDamage',key==='ward'?.25:.2)),0);}
// Supply definitions remain available independently of shop pools; buffs retain their own clock across saves.
const SHOP=[];
for(const element of ['fire','ice','wind','light','shadow'])for(const type of ['imbue','ward','elementTonic'])SHOP.push({id:type+'_'+element,element,type,cost:type==='imbue'?180:type==='ward'?140:200,duration:type==='imbue'?300:0,...(type==='imbue'?{}:{durationMinutes:5,effectPercent:type==='ward'?25:20}),name:ELEMENTS[element]+{imbue:'屬性附魔藥水',ward:'屬性抗性藥水',elementTonic:'屬性增幅藥水'}[type],desc:''});
SHOP.push(...EmberwildTimedBoosts.DEFAULT_ITEMS.map(item=>JSON.parse(JSON.stringify(item))));
function buySupply(id){const item=SHOP.find(x=>x.id===id);if(!item||state.gold<item.cost)return toast('金幣不足');state.gold-=item.cost;state.consumables[id]=(state.consumables[id]||0)+1;save();render();}

const expansionCharacterView=characterView,expansionGuide=guideView;
characterView=function(){const v=stats();return expansionCharacterView()+`<section class="panel"><h2>進階能力</h2><div class="stat-grid"><span>暴擊傷害 ${Math.round(v.critDamage*100)}%</span><span>防禦穿透 ${Number((v.pierce||0).toFixed(1))}</span><span>防禦無視 ${Math.round((v.defenseIgnore||0)*100)}%</span><span>生命竊取 ${Math.round(v.lifesteal*100)}%</span><span>閃避 ${Math.round(v.evasion*100)}%</span><span>武器屬性 ${ELEMENTS[weaponElement(state)]}</span><span>全屬性增傷 ${Math.round(v.elementBonus*100)}%</span></div><p>${Object.entries(v.elementDamage).map(([k,n])=>ELEMENTS[k]+'傷害 +'+Math.round(n*100)+'%').join(' / ')}</p><p>${Object.entries(v.raceDamage).map(([k,n])=>'對'+RACES[k]+' +'+Math.round(n*100)+'%').join(' / ')}</p><p>${Object.entries(v.resist).map(([k,n])=>ELEMENTS[k]+'抗性 '+Math.round(n*100)+'%').join(' / ')}</p></section>`;};
guideView=function(){return `<section class="panel"><h2>元素遠征</h2><p>每次遭遇結束（勝利或全隊戰敗）後，全隊含候補回滿生命。暫停、換圖、換人、切換模式不視為戰鬥結束，不會回復。戰敗仍扣 5% 金幣並停止探索，恢復後可重新開始。</p><p>主動技能只受冷卻時間限制；冷卻完成後施放。觸發技能依普攻觸發率判定，輔助技能使用各自冷卻。</p><p>火剋風、風剋冰、冰剋火：傷害 ×1.3；逆向 ×0.85；同屬性 ×0.8。光暗互剋 ×1.3；無屬性不參與剋制。附魔只改普攻，技能使用標示屬性。種族增傷與屬性增傷相乘。抗性最高 75%、穿透最高 65%、閃避最高 45%、裝備吸血最高 25%。</p><p>新增 12 個同級區域，各有四種一般怪物及專屬首領；每 5 級有兩個地區可選。怪物有各自素材、種族和屬性。裝備以文字顯示職業、部位與變體。</p></section>`+expansionGuide();};
const expansionValidateParty=validateParty;
validateParty=function(data){const p=expansionValidateParty(data);for(const h of p.members){/* v0.280: renamed potions (heal_standard → heal_small_vip) */const renamed=globalThis.EmberwildHealingPotions?.RENAMED||{};if(h.consumables&&typeof h.consumables==='object'&&!Array.isArray(h.consumables))for(const [old,id] of Object.entries(renamed))if(Object.hasOwn(h.consumables,old)){const n=h.consumables[old];if(Number.isInteger(n)&&n>0)h.consumables[id]=(Number(h.consumables[id])||0)+n;delete h.consumables[old];}if(!h.consumables||Array.isArray(h.consumables)||typeof h.consumables!=='object'||Object.entries(h.consumables).some(([id,n])=>id!=='mana'&&!SHOP.some(x=>x.id===id)||!Number.isInteger(n)||n<0||n>1e6))throw Error('道具資料無效');delete h.consumables.mana;for(const key of ['imbue','ward','elementTonic']){const api=EmberwildTimedBoosts,real=api.ELEMENTAL_TYPES.includes(key),rows=real?api.buffRows(h[key]):h[key]===null?[]:[h[key]],sources=new Set();if(rows.length>200)throw Error('附魔資料無效');const migrated=[];for(const b of rows){if(!b||!Object.keys(ELEMENTS).includes(b.element)||b.element==='physical'||!Number.isFinite(b.until)||b.until<0||b.until>8.64e15)throw Error('附魔資料無效');if(real){const out=api.migrateElementalBuff(b,key,{item:SHOP.find(x=>x.id===b.itemId)||SHOP.find(x=>x.type===key&&x.element===b.element),settings:GAMEPLAY_SETTINGS});if(out){const source=api.sourceKey(out);if(sources.has(source))throw Error('同名增益來源重複');sources.add(source);migrated.push(out);}}}if(real)h[key]=api.compactBuffs(migrated);}for(const g of h.bag){if(g.boss===undefined&&g.formJob!==undefined&&(!Number.isInteger(g.formJob)||g.formJob<0||g.formJob>=ITEM_FORMS.length))throw Error('裝備來源類別無效');if(g.boss===undefined&&g.form!==undefined&&(!Number.isInteger(g.form)||!itemForm(g)))throw Error(`裝備類型無效：${g.name||g.id||'未知裝備'}（來源 ${g.formJob??g.job}／部位 ${g.slot}／類型 ${g.form}）`);}}return p;};


const expansionClampVitals=clampVitals;
clampVitals=function(){expansionClampVitals();};
// Imported defeated legacy parties can restart without the removed camp action.
const expansionLoadParty=loadParty;
loadParty=function(data){expansionLoadParty(data);if(!living().length)refillParty();};


setInterval(()=>{if(state&&party)refreshBattleBuffTimers();},1000);


// Refresh every prebuilt bestiary icon after region/species registration is complete.
for(const map of MAPS)for(const mob of map.mobs.concat([map.boss])){
 const index=monsterArtByMaterial.get(mob[2])??24;
 const element=species.get(mob[2])?.element||'physical';
 mob[1]=monsterPixel(index,true,element);
}

function battleBuffPanel(){return `<section class="panel battle-buffs"><div class="row"><h2>生效效果與持續時間</h2><span class="small">剩餘／總回合</span></div><div class="buff-table-scroll"><table class="buff-table"><thead><tr><th>對象</th><th>效果</th><th>能力變化</th><th>持續時間</th><th>計時方式</th></tr></thead><tbody id="battle-buff-rows">${battleBuffRows()}</tbody></table></div></section>`;}
function refreshSupplyStatus(){
  if(!state||!party)return;
  const label=$('supply-status');if(label)label.textContent=supplyStatus(state)||'目前沒有道具增益';
  if(document.querySelectorAll)for(const el of document.querySelectorAll('.supply-countdown')){const hero=partyMember(parseMemberKey(el.dataset.job));if(hero)el.textContent=supplyStatus(hero);}
}

// Keep each generated control bound to its owner without changing global selection.
function ownerControls(html,job){return html.replace(/on(click|change)="([^"]*)"/g,(all,event,code)=>code.startsWith('heroMenuAction(')?all:`on${event}="heroMenuAction(${job},()=>{${code}})"`);}
function heroMenuAction(job,action){
 const hero=partyMember(job);if(!hero)return;
 const priorTab=tab;
 withHero(hero,action);
 // Navigation to a single-character page carries the equipment owner along.
 if(tab!==priorTab&&!['skills','equipment'].includes(tab)){party.selected=memberKey(hero);state=hero;save();}
 if($('modal').open)$('modal').innerHTML=ownerControls($('modal').innerHTML,job);
 render();
}
const singleOwnerInventoryView=equipmentView;
const individualSkillsView=skillsView;
function memberMenuTitle(h){return `${esc(characterName(h))} · ${party.active.includes(memberKey(h))?'出戰':'候補'}`;}
skillsView=function(){return heading('PARTY SKILLS / 全隊技能','隊伍技能')+`<p class="small">直接操作各隊員的技能、主動／輔助槽與寶石。技能點、寶石及材料仍由各角色分別持有。</p><div class="team-menus team-skills">${party.members.map(h=>withHero(h,()=>`<details class="team-member" open><summary><b>${memberMenuTitle(h)}</b><span>技能點 ${h.sp} · 寶石粉塵 ${h.dust}</span></summary><div class="member-skill-content">${ownerControls(individualSkillsView(),memberKey(h))}</div></details>`)).join('')}</div>`;};
equipmentView=function(){return heading('PARTY INVENTORY / 全隊背包','隊伍裝備')+`<section class="panel team-inventory-filters">${gearFilters()}<p class="small">篩選套用到全隊；「本職業」依各背包主人的職業判定。點開裝備可穿戴、分解、轉交或前往強化。</p></section><div class="team-menus team-equipment">${party.members.map(h=>withHero(h,()=>{const items=filteredGear();return `<details class="team-member" open><summary><b>${memberMenuTitle(h)}</b><span>${items.length}／${h.bag.length} 件 · ${h.gold.toLocaleString()} 金幣</span></summary><div class="member-equipment-content"><div class="equipped-summary">${[0,1,2,3,4].map(position=>{const g=findGear(h.equipped[position]);return `<span>${EQUIP_POSITION_NAMES[position]}：${g?`<button onclick="heroMenuAction(${keyArg(h)},()=>showGearDetail('${g.id}'))">${equipmentNameHTML(g)}</button>`:'未穿戴'}</span>`;}).join('')}</div><div class="member-inventory-toolbar"><span class="small">鍛鐵 ${h.ore} · 粉塵 ${h.dust}</span><button onclick="heroMenuAction(${keyArg(h)},()=>salvageAll())">分解本角色未養成普通裝備</button></div><div class="inventory-table" aria-label="${esc(characterName(h))}背包">${items.map(g=>`<button class="inventory-row rarity-row-${g.rar}" onclick="heroMenuAction(${keyArg(h)},()=>showGearDetail('${g.id}'))"><span class="inventory-name"><b>${equipmentNameHTML(g)}</b><small>${gearWearableJobsText(g)} · ${CLASS_GEAR[g.job][g.slot]} · 裝等 ${gearRequiredLevel(g)}</small></span><span class="inventory-quality"><span class="rank-${g.rar}">${RARITY[g.rar]}</span>${g.boss!==undefined?'<small>BOSS 專屬</small>':''}</span><span class="inventory-summary">${gearDesc(g)}</span><span class="inventory-state">${h.equipped.includes(g.id)?'已穿戴':'查看詳情'}</span></button>`).join('')||'<p class="empty">沒有符合篩選的裝備。</p>'}</div>${materialView()}</div></details>`;})).join('')}</div>`;};

const teamForgeSelection=new Map();
const originalOpenForge=openForge,originalChooseForge=chooseForge;
openForge=function(id){teamForgeSelection.set(memberKey(state),id);originalOpenForge(id);};
chooseForge=function(id){teamForgeSelection.set(memberKey(state),id);originalChooseForge(id);};
function unifiedMemberPage(title,view,kind){return heading('PARTY / 全隊管理',title)+`<div class="team-menus team-all team-${kind}">${party.members.map(h=>withHero(h,()=>{
 const previousForge=forgeSelection;
 if(kind==='forge')forgeSelection=teamForgeSelection.get(memberKey(h))||null;
 let content;try{content=view();if(kind==='forge')teamForgeSelection.set(memberKey(h),forgeSelection);}finally{forgeSelection=previousForge;}
 content=content.replace(/id="supply-status"/g,`class="supply-countdown" data-job="${memberKey(h)}"`);
 return `<details class="team-member" open><summary><b>${memberMenuTitle(h)}</b><span>金幣 ${h.gold}</span></summary><div class="member-content">${ownerControls(content,memberKey(h))}</div></details>`;
})).join('')}</div>`;}
const memberCharacterView=characterView,memberQuestView=questView,memberShopView=shopView;
characterView=function(){return unifiedMemberPage('全隊角色能力',memberCharacterView,'character');};
questView=function(){return unifiedMemberPage('全隊委託',memberQuestView,'quests');};
shopView=function(){return unifiedMemberPage('商店',memberShopView,'shop');};
const beforeSharedSupplies=battleView;
battleView=function(){return beforeSharedSupplies().replace(/<div class="compact-supplies">[\s\S]*?<div class="map-list-heading">/,`<div class="team-battle-supplies"><button onclick="setTab('shop')">商店</button>${party.members.map(h=>`<div class="compact-supplies"><b>${esc(characterName(h))}</b><button onclick="heroMenuAction(${keyArg(h)},()=>potion())" ${h.potions<1?'disabled':''}>喝藥 (${h.potions})</button><button onclick="heroMenuAction(${keyArg(h)},()=>buyPotion())" ${h.gold<GS('quests.potion.buyCost',75)?'disabled':''}>+${Math.round(GS('quests.potion.buyQuantity',5))} 瓶／${Math.round(GS('quests.potion.buyCost',75))} 金幣</button><label class="auto-potion"><input type="checkbox" ${h.autoPotion?'checked':''} onchange="heroMenuAction(${keyArg(h)},()=>{state.autoPotion=this.checked;save()})">低於${Math.round(GS('combat.autoPotionThreshold',.35)*10000)/100}%自動喝藥</label></div>`).join('')}</div><div class="map-list-heading">`);};
// Actions always retain their owner, including modal follow-up actions.
const allTeamRender=render;
render=function(){allTeamRender();if(party&&state){const wallet=$('wallet');if(wallet)wallet.textContent='金幣 '+party.members[0].gold.toLocaleString();}};

const basePartyBattleView=battleView;
battleView=function(){return newcomerPartyGuide()+basePartyBattleView();}


partyPicker=function(){return '';};

const pageHeroSelection=new Map();
function pageHero(page=tab){const h=partyMember(pageHeroSelection.get(page)),members=typeof enlistedHeroes==='function'?enlistedHeroes():party.members;return members.includes(h)?h:members[0];}
function selectPageHero(page,job){if(!partyMember(job)||typeof isPartnerEnlisted==='function'&&!isPartnerEnlisted(partyMember(job)))return;pageHeroSelection.set(page,job);closeModal();render();}
function memberRatingTag(rating){
 if(!rating)return '';
 const grade=['D','C','B','A','S','SS','SSS'].includes(rating)?rating:'D';
 return `<span class="member-tag member-rating member-rating-${grade.toLowerCase()}" aria-label="夥伴評級 ${grade}">評級 ${grade}</span>`;
}
function memberStatusTag(h){
 const active=party.active.includes(memberKey(h)),enlisted=typeof isPartnerEnlisted==='function'?isPartnerEnlisted(h):true;
 return `<span class="member-tag member-status worn-status ${active?'is-active':enlisted?'is-reserve':'is-archived'}">${active?'已上陣':enlisted?'後備':'名冊'}</span>`;
}
function memberIdentityTags(h,{includeLevel=true,includeStatus=true}={}){
 const player=h===party?.members[0],rating=player?null:typeof partnerRating==='function'?partnerRating(h):'D';
 return `<span class="member-tags"><span class="member-tag member-job" aria-label="職業">${esc(CLASSES[h.job].name)}</span>${player?'<span class="member-tag member-player">玩家</span>':memberRatingTag(rating)}${includeStatus?memberStatusTag(h):''}</span>`;
}
function pageSelector(page){return `<div class="page-hero-tabs" aria-label="本頁操作角色">${(typeof sortedEnlistedHeroes==='function'?sortedEnlistedHeroes():party.members).map(h=>`<button class="member-selector ${pageHero(page)===h?'primary':''}" onclick="selectPageHero('${page}',${keyArg(h)})"><b>${esc(characterName(h))}</b>${memberIdentityTags(h)}</button>`).join('')}</div>`;}
function singlePagePanel(page,title,view){const h=pageHero(page);return heading('PARTY / 隊員操作',title)+pageSelector(page)+`<section class="panel page-owner-panel"><div class="page-owner-summary"><div class="member-identity"><b>${esc(characterName(h))}</b>${memberIdentityTags(h)}</div><span>金幣 ${h.gold}</span></div><div class="page-owner-content">${withHero(h,()=>{const prior=forgeSelection;if(page==='forge')forgeSelection=teamForgeSelection.get(memberKey(h))||null;let html;try{html=view();if(page==='forge')teamForgeSelection.set(memberKey(h),forgeSelection);}finally{forgeSelection=prior;}return ownerControls(html,memberKey(h));})}</div></section>`;}
characterView=function(){return singlePagePanel('character','角色能力',memberCharacterView);};
skillsView=function(){return singlePagePanel('skills','主動技能、普攻觸發技能',individualSkillsView);};
// The original inventory renderer already supplies filters, worn markers and detail actions.
equipmentView=function(){return singlePagePanel('equipment','裝備背包',singleOwnerInventoryView);};
questView=function(){return singlePagePanel('quests','委託',memberQuestView);};
heroMenuAction=function(job,action){const h=partyMember(job);if(!h||h!==playerHero()&&typeof isPartnerEnlisted==='function'&&!isPartnerEnlisted(h))return;const before=tab;withHero(h,action);if(tab!==before)pageHeroSelection.set(tab,memberKey(h));if($('modal').open)$('modal').innerHTML=ownerControls($('modal').innerHTML,job);render();};
// Runtime shared storage; saves write the inventory once to preserve old-save validation.
function ensureSharedItems(){if(!party)return;if(!party.sharedItems)Object.defineProperty(party,'sharedItems',{value:{consumables:{},potions:0,linked:new Set()},enumerable:false});const shared=party.sharedItems;for(const h of party.members){if(shared.linked.has(h))continue;for(const [id,n] of Object.entries(h.consumables||{}))shared.consumables[id]=(shared.consumables[id]||0)+n;shared.potions+=h.potions||0;Object.defineProperty(h,'consumables',{configurable:true,enumerable:true,get:()=>shared.consumables,set:v=>{shared.consumables=v;}});Object.defineProperty(h,'potions',{configurable:true,enumerable:true,get:()=>shared.potions,set:v=>{shared.potions=v;}});shared.linked.add(h);}}
const beforeSharedPack=packParty;
packParty=function(){ensureSharedItems();const data=beforeSharedPack();return {...data,members:data.members.map((h,i)=>({...h,consumables:i===0?{...party.sharedItems.consumables}:{},potions:i===0?party.sharedItems.potions:0}))};};
const beforeSharedRender=render;
render=function(){ensureSharedItems();beforeSharedRender();};
shopView=function(){const h=pageHero('shop');return heading('SUPPLIES / 全隊共用','商店')+pageSelector('shop')+`<section class="panel shared-shop-info"><b>使用對象／付款角色：${esc(characterName(h))} · ${h.gold} 金幣</b>${uiHelp('補給說明','道具與金幣共用，使用效果套用至選取角色。附魔、抗性、增幅各保留一種；同類覆蓋，不同類可並存。附魔藥水依角色參戰的戰鬥秒數扣時；抗性與屬性增幅藥水依現實時間計時。')}<div class="actions">${ownerControls(`<button onclick="buyPotion()" ${h.gold<GS('quests.potion.buyCost',75)?'disabled':''}>治療藥水 +${Math.round(GS('quests.potion.buyQuantity',5))}／${Math.round(GS('quests.potion.buyCost',75))} 金幣</button><button onclick="potion()" ${h.potions<1?'disabled':''}>使用治療藥水（共用 ${h.potions}）</button>`,memberKey(h))}</div><p class="supply-countdown" data-job="${memberKey(h)}">${supplyStatus(h)||'目前無消耗品效果'}</p></section><div class="shared-shop-grid">${SHOP.map(item=>`<article class="card"><h3>${item.name}</h3><p class="small">${item.desc} · ${item.duration?item.duration+' 秒':'立即生效'}</p><div class="row"><span>共用 ${h.consumables[item.id]||0} 瓶</span><span>${item.cost} 金幣</span></div><div class="actions">${ownerControls(`<button onclick="buySupply('${item.id}')" ${h.gold<item.cost?'disabled':''}>購買</button><button onclick="useSupply('${item.id}')" ${!h.consumables[item.id]?'disabled':''}>對${esc(characterName(h))}使用</button>`,memberKey(h))}</div></article>`).join('')}</div>`;};

function characterName(h){return typeof h.name==='string'&&h.name.trim()?h.name.trim():CLASSES[h.job].name;}
function validCharacterName(value){if(value===undefined)return '';if(typeof value!=='string'||Array.from(value.trim()).length>20||/[\u0000-\u001f\u007f]/.test(value))throw Error('角色名字需為 20 字以內的文字');return value.trim();}
const namesValidateParty=validateParty;
validateParty=function(data){const result=namesValidateParty(data);for(const h of result.members){const raw=data.version===3?data.members.find(x=>memberKey(x)===memberKey(h)):data;h.name=validCharacterName(raw?.name);}return result;};
function requestHeroName(job,first=false){if(!CLASSES[job]||!first&&party?.members.some(h=>h.job===job))return;$('modal').innerHTML=`<h2>${first?'建立角色':'招募'} · ${CLASSES[job].name}</h2><p>留白使用「${CLASSES[job].name}」，之後可改名。</p><label for="new-hero-name">角色名字（最多 20 字）</label><input id="new-hero-name" type="text" maxlength="40" autocomplete="off" placeholder="${CLASSES[job].name}"><div class="actions"><button class="primary" onclick="confirmHeroName(${job},${first})">確認${first?'建立':'招募'}</button><button onclick="closeModal()">取消</button></div>`;$('modal').showModal();}
function confirmHeroName(job,first){let name;try{name=validCharacterName($('new-hero-name').value||'');}catch(e){toast(e.message);return;}closeModal();if(first)start(job);else recruitHero(job);const h=party?.members.find(h=>h.job===job);if(h){h.name=name;save();render();}}

function requestRename(job){const h=party?.members.find(h=>h.job===job);if(!h)return;$('modal').innerHTML=`<h2>修改角色名字</h2><p>目前：${esc(characterName(h))} · ${CLASSES[job].name}<br>留白則恢復「${CLASSES[job].name}」。</p><label for="rename-hero-input">角色名字（最多 20 字）</label><input id="rename-hero-input" type="text" maxlength="40" autocomplete="off" value="${esc(h.name||'')}" placeholder="${CLASSES[job].name}"><div class="actions"><button class="primary" onclick="confirmRename(${job})">儲存名字</button><button onclick="closeModal()">取消</button></div>`;$('modal').showModal();}
function confirmRename(job){const h=party?.members.find(h=>h.job===job);if(!h)return;try{h.name=validCharacterName($('rename-hero-input').value||'');}catch(e){toast(e.message);return;}closeModal();save();render();toast('名字已更新');}

let lastActionOrder=[],actionVisualTime=0;
const beforeSpeedStats=stats;
// v0.196: heroes and companions have no speed points; their basic attack interval comes from attack speed percent.
stats=function(h=state){const v=beforeSpeedStats(h);delete v.speed;v.speedPct??=0;return v;};
solo.stats=stats;
// v0.264: a hero's or companion's own base and minimum action interval (combat.seconds.classes, or a companion override).
function heroActionTiming(h){const own=globalThis.DreamingAbyssSecondsCombat?.actorTiming?.(h);if(own?.baseIntervalSeconds)return own;const sec=GAMEPLAY_SETTINGS.combat?.seconds,row=sec?.classes?.find(c=>c.job===h.job);return {baseIntervalSeconds:row?.baseIntervalSeconds??EmberwildActionSpeed.CLASS_INTERVALS[h.job]??2,minIntervalSeconds:row?.minIntervalSeconds??EmberwildActionSpeed.DEFAULT_MIN_INTERVAL};}
function heroSpeedSummary(h){const sec=globalThis.DreamingAbyssSecondsCombat?.config?.()||GAMEPLAY_SETTINGS.combat?.seconds,t=heroActionTiming(h);return EmberwildActionSpeed.summary(t.baseIntervalSeconds,Number(battleStats(h).speedPct)||0,t.minIntervalSeconds,sec?.speedRule);}
// Legacy round order only: a hero's place follows its basic attack frequency, on the enemies' speed scale.
function speedPanelHTML(h){const a=heroSpeedSummary(h);return `<span>速度 <b class="gold">${EmberwildActionSpeed.formatPct(a.bonusPct)}</b></span><span>行動間隔 <b class="gold">${a.intervalSeconds.toFixed(3)} 秒</b></span><span>行動頻率 <b class="gold">${a.actionsPerSecond.toFixed(3)} 次／秒</b>${a.capped?' <small>已達上限</small>':''}</span><span>最小行動間隔 <b class="gold">${a.minIntervalSeconds.toFixed(3)} 秒</b></span>`;}
function recordAction(id,name,type){lastActionOrder.push({id,name,type});actionVisualTime=Date.now();}
function actionVisualStyle(id){const last=lastActionOrder.at(-1),age=Date.now()-actionVisualTime;if(!last||last.id!==id||age>420||!running)return '';return `style="animation:${id.startsWith('foe-')?'enemy-strike':'combat-strike'} .42s ease ${-age/1000}s both !important"`;}

var performHeroBasic;
function enemyDisplayName(e){
  if(!e)return '';
  const same=foes.filter(x=>x.name===e.name);
  if(same.length<=1)return e.name;
  return e.name+(same.indexOf(e)+1);
}
function combatEnemyName(e){return enemyDisplayName(e)||e?.name||'敵人';}
function enemyAvailableForSingleTarget(e){
  if(!e||e.hp<=0)return false;
  return !globalThis.EmberwildControlState?.isPolymorphed?.(e);
}
function singleTargetEnemyPool(){return foes.filter(enemyAvailableForSingleTarget);}
var initiativeView;
const beforeInitiativeBattle=battleView;battleView=function(){return beforeInitiativeBattle().replace('<div class="text-battle-layout">',initiativeView()+'<div class="text-battle-layout">');};
const beforeSpeedCharacter=characterView;characterView=function(){const h=pageHero('character');return beforeSpeedCharacter().replace('<div class="page-owner-content">',`<div class="page-owner-content"><p class="speed-description">${speedPanelHTML(h)}</p>`);};
const speedReset=resetEncounter;resetEncounter=function(){speedReset();lastActionOrder=[];actionVisualTime=0;};

let battleRate=1,nextActionAt=0;
const beforePaceReset=resetEncounter;resetEncounter=function(){nextActionAt=0;beforePaceReset();};
const beforePaceBattle=battleView;battleView=function(){return beforePaceBattle().replace('<div class="text-battle-layout">',`<div class="text-battle-layout">`);};



guideView=function(){return heading('FIELD NOTES / 冒險指南','冒險指南')+`<section class="guide-scroll panel">
${uiHelp('成長與隊伍','每職業可招募一人，最多三人出戰。戰力主要來自裝備與人物等級；每擊敗 1 隻怪物，上陣主角與夥伴皆獲得固定經驗，提升人物等級解鎖技能與裝備技能格。擊敗地圖首領開放下一張地圖。背包、金幣、材料與道具共用，技能與穿戴各自配置。')}
${uiHelp('戰鬥與速度','每個單位有自己的行動間隔讀條。行動間隔＝基礎間隔 ÷（1＋速度%），不低於該單位的最小行動間隔（速度上限）。基礎間隔：戰士 2.00、法師 2.40、弓箭手 1.40、牧師 2.65 秒，最小行動間隔皆為 2/3 秒。讀條結束時只做一個動作：條件型救援技能（復活、隊友受傷時的治療）優先；其次是冷卻完成的主動技能，冷卻較長者優先；都沒有時普攻。技能冷卻在背景各自倒數，不受速度影響。速度來自裝備、寶石、信物與技能，全部加算。')}
${uiHelp('恢復與計時','遭遇結束後全隊回滿生命。戰敗扣除 5% 金幣並停止探索。暫停不會回復；換圖、換人或切換難度會放棄遭遇。BUFF／DEBUFF 持續時間使用戰鬥回合；消耗品只在角色出戰的戰鬥回合扣減。暫停與對話框都不會消耗回合。')}
${uiHelp('技能與寶石','主動技能、普攻觸發技能、輔助技能各自使用獨立槽位；普攻觸發技能只有配置於觸發槽時才會生效。主動技能耗魔，不足時暫緩施放。主動與觸發技能可鑲嵌寶石，替換時退還原寶石；輔助技能不鑲嵌寶石。效果、冷卻與需求請見技能頁。')}
${uiHelp('元素與能力上限','火剋風、風剋冰、冰剋火：×1.3；逆向 ×0.85；同屬性 ×0.8。光暗互剋 ×1.3，無屬性不參與剋制。附魔只改普攻。抗性、減傷與破甲上限 75%，穿透 65%，閃避 45%，裝備吸血 25%，敵方攻擊降低 70%，戰鬥暴擊率 85%。')}
${uiHelp('裝備與分解','護甲通用，武器與副手限職業；職業技能詞條只對標示職業生效。強化必定成功，最高 +10。洗鍊時扣款，可保留原詞條。批次分解涵蓋全部背包，不受篩選影響，排除已穿戴與待確認洗鍊裝備。背包滿時新掉落裝備自動分解。')}
${uiHelp('難度與掉落',`<table class="mode-table"><thead><tr><th>模式</th><th>生命／攻擊／防禦</th><th>普通怪裝備／寶石</th><th>BOSS 專屬</th></tr></thead><tbody>${MODES.map(d=>`<tr><td>${d.name}</td><td>×${d.hp}／×${d.atk}／×${d.def}</td><td>${d.equip[0]*100}%／${d.gem[0]*100}%</td><td>${d.boss*100}%</td></tr>`).join('')}</tbody></table>各難度 BOSS 裝備需用對應素材製作。地區怪物與專屬素材可在戰場查看。`)}
${uiHelp('存檔與備份','每 5 秒及重要操作後自動儲存。匯出可備份或搬移裝置；匯入會覆蓋目前隊伍。保存養成與未確認洗鍊，不保存當前敵人與戰鬥技能效果。關閉網頁後不會離線戰鬥。')}
${uiHelp('測試工具','<button onclick="showBalanceToolsAccess()">測試設定 JSON</button>')}
<button class="danger" onclick="confirmNew()">建立新角色</button></section>`;};

const beforeMapColumnBattle=battleView;
battleView=function(){let html=beforeMapColumnBattle();const start=html.indexOf('<section class="panel expedition-tools">');if(start<0)return html;const tail=html.slice(start),headingStart=tail.indexOf('<div class="map-list-heading">'),detailsStart=tail.indexOf('<details>');if(headingStart<0||detailsStart<0)return html;const maps=`<section class="panel battle-map-column">${tail.slice(headingStart,detailsStart)}</section>`;html=html.slice(0,start);const marker='</div><section class="panel battle-buffs">';return html.replace(marker,maps+marker);};
const beforeAutoPotionShop=shopView;
shopView=function(){const h=pageHero('shop');return beforeAutoPotionShop().replace('<div class="shared-shop-grid">',`<section class="panel auto-potion-settings"><b>自動喝藥 · ${esc(characterName(h))}</b><label><input type="checkbox" ${h.autoPotion?'checked':''} onchange="heroMenuAction(${keyArg(h)},()=>{state.autoPotion=this.checked;save()})">生命低於 35% 時使用共用治療藥水</label></section><div class="shared-shop-grid">`);};

function equipmentDisplayName(g){if(!Array.isArray(g.affix)&&g.slot===undefined)return g.name;return '+'+(g.plus||0)+' '+(g.name||gearName(g));}
var equipmentNameClass;
var equipmentNameHTML;

const inlineAffixDrafts=new Map();
const autoRerollMeta=new Map();
var affixDraftKey;
// 光輝碎塊 (v0.306): with the enhancement window's checkbox on, one shard keeps the next 洗鍊 at or above the current
// affix rarity (a 傳說 affix rolls again from the 傳說 pool). The checkbox state is per session, not saved.
const RADIANT_SHARD='光輝碎塊';let rerollKeepRank=false;
globalThis.radiantShardCount=()=>Math.max(0,Math.floor(Number(state?.materials?.[RADIANT_SHARD])||0));
globalThis.rerollKeepsRank=()=>rerollKeepRank;
globalThis.setRerollKeepRank=function(on){rerollKeepRank=!!on&&radiantShardCount()>0;if(typeof render==='function')render();return rerollKeepRank;};
reroll=function(id){
 const g=findGear(id);if(!g)return;const key=affixDraftKey(g);
 if(inlineAffixDrafts.has(key))return toast('請先採用或保留這件裝備的詞條');
 const cost=rerollCostFor(g);if(state.gold<cost.gold||state.dust<cost.dust)return toast('金幣或粉塵不足');
 const current=Array.isArray(g.affix)&&g.affix[0]?Number(g.affix[0].rank)||0:null;
 const useShard=rerollKeepRank&&current!==null;
 if(useShard&&radiantShardCount()<1){rerollKeepRank=false;render();return toast('光輝碎塊不足');}
 const oldRerolled=g.rerolled,oldLock=g.affixLock;
 if(g.affixLock!==undefined)delete g.affixLock;
 const draft=rollAffixes(g,useShard?{minRank:current}:undefined);
 autoRerollMeta.delete(key);
 state.gold-=cost.gold;state.dust-=cost.dust;if(useShard)state.materials[RADIANT_SHARD]-=1;
 inlineAffixDrafts.set(key,draft);g.rerolled=true;
 if(!save()){state.gold+=cost.gold;state.dust+=cost.dust;if(useShard)state.materials[RADIANT_SHARD]+=1;inlineAffixDrafts.delete(key);if(oldRerolled===undefined)delete g.rerolled;else g.rerolled=oldRerolled;if(oldLock!==undefined)g.affixLock=oldLock;}
 else if(useShard&&radiantShardCount()<1)rerollKeepRank=false;
 render();
};
function resolveInlineAffix(id,accept){const g=findGear(id);if(!g)return;const key=affixDraftKey(g),draft=inlineAffixDrafts.get(key);if(!draft)return;const old=g.affix;const vitals=party.members.map(h=>[h,h.hp,h.shield]);if(accept)g.affix=draft;inlineAffixDrafts.delete(key);autoRerollMeta.delete(key);for(const h of party.members)withHero(h,clampVitals);if(!save()){g.affix=old;inlineAffixDrafts.set(key,draft);for(const [h,hp,shield] of vitals)Object.assign(h,{hp,shield});}render();}
var inlineInventoryView;
equipmentView=function(){return singlePagePanel('equipment','裝備背包',inlineInventoryView);};

function ensureSharedGear(){if(!party)return;if(!party.sharedGear)Object.defineProperty(party,'sharedGear',{value:{items:[],linked:new Set()},enumerable:false});const shared=party.sharedGear;for(const h of party.members){if(shared.linked.has(h))continue;const ids=new Set(shared.items.map(g=>g.id));for(const g of h.bag){if(!ids.has(g.id)){shared.items.push(g);ids.add(g.id);}}Object.defineProperty(h,'bag',{enumerable:true,configurable:true,get:()=>shared.items,set:v=>{shared.items=v;}});shared.linked.add(h);}}
function gearWearer(id){return party.members.find(h=>h.equipped.includes(id)||h.tokenId===id);}
function eligibleWearers(g){return EmberwildTokens.isToken(g)?[]:party.members.slice(0,1).filter(h=>gearWearableJobs(g).includes(h.job));}
function equipSharedGear(id,job,position=null){ensureSharedGear();const g=party.sharedGear.items.find(g=>g.id===id),h=partyMember(job);if(!g||!h||!eligibleWearers(g).includes(h)||gearWearer(id)&&gearWearer(id)!==h)return;const positions=gearEquipPositions(g);if(position!==null&&(!Number.isInteger(position)||!positions.includes(position)))return;let target=Number.isInteger(position)&&positions.includes(position)?position:positions.find(p=>!h.equipped[p]);if(target===undefined)target=positions[0];if(target===undefined)return;for(const member of party.members)member.equipped=member.equipped.map(x=>x===id?null:x);while(h.equipped.length<5)h.equipped.push(null);h.equipped[target]=id;for(const member of party.members)withHero(member,clampVitals);save();render();}
function unequipSharedGear(id){ensureSharedGear();const wearer=gearWearer(id);if(!wearer)return;wearer.equipped=wearer.equipped.map(x=>x===id?null:x);withHero(wearer,clampVitals);save();render();}
equipGear=function(id){equipSharedGear(id,memberKey(state));};
const sharedGearPack=packParty;
packParty=function(){ensureSharedGear();const data=sharedGearPack();const equipped=new Set(party.members.flatMap(h=>h.equipped).filter(Boolean));return {...data,members:data.members.map((h,i)=>({...h,bag:party.sharedGear.items.filter(g=>h.equipped.includes(g.id)||(i===0&&!equipped.has(g.id)))}))};};
const sharedGearRender=render;render=function(){ensureSharedGear();sharedGearRender();};
affixDraftKey=function(g){return 'shared:'+g.id;};
transferGear=function(){toast('裝備已由全隊共用，不需要轉交');};
equipmentView=function(){ensureSharedGear();if(filters.job==='own')filters.job='all';const h=pageHero('equipment');return heading('SHARED INVENTORY / 全隊共用','裝備背包',`<span class="tag">${h.bag.length} / ${RULES.bagCapacity} 件</span>`)+`<div class="shared-maintenance"><label>強化／洗鍊付款與分解材料歸屬 <select onchange="selectPageHero('equipment',parseMemberKey(this.value))">${(typeof enlistedHeroes==='function'?enlistedHeroes():party.members).map(x=>`<option value="${memberKey(x)}" ${x===h?'selected':''}>${esc(characterName(x))}</option>`).join('')}</select></label><span class="small">前往夥伴裝備頁選擇角色與裝備欄位。</span></div><section class="panel page-owner-panel"><div class="page-owner-content">${withHero(h,()=>ownerControls(inlineInventoryView(),memberKey(h)))}</div></section>`;};

function ensureAccountResources(){if(!party)return;if(!party.accountResources)Object.defineProperty(party,'accountResources',{value:{gold:0,ore:0,dust:0,gems:Array(GEMS.length).fill(0),materials:{},linked:new Set()},enumerable:false});const r=party.accountResources;for(const h of party.members){if(r.linked.has(h))continue;for(const k of ['gold','ore','dust'])r[k]+=h[k]||0;h.gems.forEach((n,i)=>{if(i<GEMS.length)r.gems[i]=(r.gems[i]||0)+n;});for(const [k,n] of Object.entries(h.materials))r.materials[k]=(r.materials[k]||0)+n;for(const k of ['gold','ore','dust','gems','materials'])Object.defineProperty(h,k,{enumerable:true,configurable:true,get:()=>r[k],set:v=>{r[k]=v;}});r.linked.add(h);}}
const beforeAccountPack=packParty;packParty=function(){ensureAccountResources();const data=beforeAccountPack();return {...data,members:data.members.map((h,i)=>({...h,gold:i===0?h.gold:0,ore:i===0?h.ore:0,dust:i===0?h.dust:0,gems:i===0?[...h.gems]:Array(GEMS.length).fill(0),materials:i===0?{...h.materials}:{}}))};};
const beforeAccountRender=render;render=function(){ensureAccountResources();beforeAccountRender();};
const beforeArmorStats=stats;stats=function(h=state){const v=beforeArmorStats(h);for(const g of equipment(h)){const p=armorProfile(g);if(p)for(const k of ['hp','def','crit','evasion'])v[k]=(v[k]||0)+(p[k]||0);}v.crit=Math.min(.85,v.crit);v.evasion=Math.min(.45,v.evasion);return v;};solo.stats=stats;
const beforeArmorAffixLabel=affixLabel;affixLabel=function(a,g){return (g.slot===1&&[4,5].includes(a.type)?CLASSES[g.job].name+'專屬 · ':'')+beforeArmorAffixLabel(a,g);};
equipmentView=function(){ensureSharedGear();if(filters.job==='own')filters.job='all';const h=pageHero('equipment');return heading('ACCOUNT INVENTORY / 帳號共用','裝備背包',`<span class="tag">${h.bag.length} / ${RULES.bagCapacity} 件</span>`)+`<section class="panel page-owner-panel"><div class="page-owner-content">${withHero(h,()=>ownerControls(inlineInventoryView(),memberKey(h)))}</div></section>`;};
const accountShopView=shopView;shopView=function(){return accountShopView().replace('使用對象／付款角色：','道具使用對象：').replace('購買由上方角色付款，使用效果只施加到該角色；寶石及製作材料仍各自持有。','購買扣除帳號金幣，使用效果只施加到選取角色；寶石與製作材料也由帳號共用。');};

function previewEquip(id,job,position=null){const h=partyMember(job),g=state.bag.find(g=>g.id===id);if(!h||!g||!eligibleWearers(g).includes(h)||gearWearer(id)&&gearWearer(id)!==h)return;const positions=gearEquipPositions(g);if(position!==null&&(!Number.isInteger(position)||!positions.includes(position)))return;while(h.equipped.length<5)h.equipped.push(null);if(g.slot===3&&position===null&&positions.every(p=>h.equipped[p]&&h.equipped[p]!==id)){$('modal').innerHTML=`<h2>${esc(characterName(h))} · 選擇飾品欄位</h2><p>兩個飾品欄位都已裝備物品，請選擇要替換哪一格。</p><div class="actions">${positions.map(p=>{const current=h.bag.find(x=>x.id===h.equipped[p]);return `<button onclick="previewEquip('${id}',${job},${p})">替換 ${EQUIP_POSITION_NAMES[p]}${current?' · '+esc(equipmentDisplayName(current)):''}</button>`;}).join('')}<button onclick="closeModal()">取消</button></div>`;$('modal').showModal();return;}let target=Number.isInteger(position)&&positions.includes(position)?position:positions.find(p=>!h.equipped[p]||h.equipped[p]===id);if(target===undefined)target=positions[0];const current=h.bag.find(x=>x.id===h.equipped[target]);if(!current){equipSharedGear(id,job,target);return;}if(current.id===id)return;const rows=equipmentComparison(h,g,target),wearer=gearWearer(id);$('modal').innerHTML=`<h2>${esc(characterName(h))} · 換裝比較</h2><div class="equip-compare-grid">${[[current,'目前穿戴'],[g,'準備穿戴']].map(([item,label])=>`<section><h3>${label}</h3><b>${equipmentNameHTML(item)}</b><p class="equipment-total-summary">${globalThis.equipmentTotalSummaryHTML(item)}</p>${globalThis.equipmentAttributeDetailsHTML(item)}</section>`).join('')}</div><h3>角色能力變化</h3><table class="equip-delta-table"><thead><tr><th>能力</th><th>目前</th><th>穿戴後</th><th>差異</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.label)}</td><td>${r.before}${r.percent?'%':''}</td><td>${r.after}${r.percent?'%':''}</td><td class="${r.good?'delta-up':'delta-down'}">${r.delta>0?'+':''}${r.delta}${r.percent?' 百分點':''}</td></tr>`).join('')||'<tr><td colspan="4">數值無變化</td></tr>'}</tbody></table><h3>詞條變化</h3><table class="equip-delta-table equip-affix-delta-table"><thead><tr><th>詞條效果</th><th>目前</th><th>穿戴後</th><th>差異</th></tr></thead><tbody>${globalThis.equipmentAffixComparison(current,g).map(r=>`<tr><td>${esc(r.label)}</td><td>${r.before}${r.percent?'%':r.unit}</td><td>${r.after}${r.percent?'%':r.unit}</td><td class="${r.good?'delta-up':'delta-down'}">${r.delta>0?'+':''}${r.delta}${r.percent?' 百分點':r.unit}</td></tr>`).join('')||'<tr><td colspan="4">詞條數值無變化</td></tr>'}</tbody></table><p class="small">僅列出有變化的能力；隨機詞條依效果與目標合計，包含尚未學習的技能。冷卻縮短增加表示冷卻更短。</p><div class="actions"><button class="primary" onclick="confirmEquipComparison('${id}',${job},${target})">確認穿戴</button><button onclick="closeModal()">取消</button></div>`;$('modal').showModal();}
function confirmEquipComparison(id,job,position=null){closeModal();equipSharedGear(id,job,position);}

var forgeEquipmentOptions;
let wornSlotSelection=null;
function selectWornSlot(key,position){const h=partyMember(key);if(!h||h.companionId!==undefined||!EQUIP_POSITION_NAMES[position])return;pageHeroSelection.set('worn',key);wornSlotSelection={key,position};render();}
function wornEquipmentView(){
 const selected=party.members[0],key=memberKey(selected),members=party.members.slice(0,1);
 const selectedPosition=wornSlotSelection?.key===key?wornSlotSelection.position:globalThis.matchMedia?.('(min-width:901px)').matches?0:null;/* v0.347: the wide layout starts with the first slot's candidates instead of an empty pane */
 const characters=members.map(h=>`<button type="button" class="worn-character-item ${h===selected?'selected':''}" data-member-key="${memberKey(h)}" aria-pressed="${h===selected}" aria-controls="worn-equipment-detail" onclick="selectPageHero('worn',${keyArg(h)})"><span class="worn-character-heading"><b>${esc(characterName(h))}</b>${memberStatusTag(h)}</span><span class="worn-character-meta">${memberIdentityTags(h,{includeStatus:false})}</span></button>`).join('');
 const slots=EQUIP_POSITION_NAMES.map((name,position)=>{
  const g=selected.bag.find(x=>x.id===selected.equipped[position]);
  return `<article class="worn-slot ${position===selectedPosition?'selected-slot':''}"><button class="worn-slot-choice" onclick="selectWornSlot(${keyLiteral(key)},${position})" data-equip-position="${position}" aria-pressed="${position===selectedPosition}"><span class="slot-label">${esc(name)}</span>${g?gearSlotHTML(g,{contentOnly:true}):'<span>未穿戴</span>'}</button>${g?`<div class="actions"><button onclick="unequipSharedGear('${g.id}')">卸下</button><button type="button" onclick="showWornEquipmentDetail('${g.id}')">詳情</button>${!g.unidentified&&!EmberwildTokens.isToken(g)?`<button type="button" class="worn-enhance-open" onclick="openEnhanceWindow('${g.id}','enhance')">強化</button>`:''}</div>`:''}</article>`;
 }).join('');
 const candidates=selectedPosition===null?[]:selected.bag.map((g,index)=>({g,index})).filter(({g})=>!gearWearer(g.id)&&eligibleWearers(g).includes(selected)&&gearEquipPositions(g).includes(selectedPosition)&&!inlineAffixDrafts.has(affixDraftKey(g))).sort((a,b)=>(gearQualityRank(b.g)||0)-(gearQualityRank(a.g)||0)||(b.g.plus||0)-(a.g.plus||0)||a.index-b.index).map(({g})=>g);
 const candidatePane=`<section class="worn-candidate-pane" aria-label="背包候選裝備"><h3>${selectedPosition===null?'選擇裝備欄位':esc(EQUIP_POSITION_NAMES[selectedPosition])+' · 可用裝備 '+candidates.length+' 件'}</h3><p class="small">${selectedPosition===null?'點選左側部位，查看符合職業與部位限制的背包裝備。':'選擇裝備查看換裝比較。'}</p><div class="worn-candidate-list">${candidates.map(g=>gearSlotHTML(g,{className:'worn-candidate',onclick:`previewEquip('${g.id}',${key},${selectedPosition})`})).join('')|| (selectedPosition===null?'':'<p class="empty">背包沒有符合此欄位的可用裝備。</p>')}</div></section>`;
 return heading('EQUIPMENT / 主角裝備','主角裝備')+`<div class="worn-overview"><section class="panel worn-character-pane" aria-label="人物列表"><h2>玩家角色</h2><div class="worn-character-list">${characters}</div></section><section id="worn-equipment-detail" class="panel worn-member worn-detail-pane" aria-label="所選人物的穿戴詳細"><div class="row"><h2>${esc(characterName(selected))}</h2>${memberIdentityTags(selected)}</div><div class="worn-loadout-grid"><div>${slots}</div>${candidatePane}</div></section></div>`;
}

// Audit boundary: validate persistent shared data before replacing any live session.
function validateAffixList(list){
 if(!Array.isArray(list)||list.length>2)throw Error('待確認詞條數量無效');
 for(const a of list){if(!a||typeof a!=='object'||Array.isArray(a)||!Number.isInteger(a.type)||a.type<0||a.type>18||!Number.isInteger(a.rank)||a.rank<0||a.rank>3||!Number.isFinite(a.value)||a.value<0||a.value>RULES.affixMax||[4,5].includes(a.type)&&(!Number.isInteger(a.skill)||a.skill<0||a.skill>5)||[12,14].includes(a.type)&&!['fire','ice','wind','light','shadow'].includes(a.element)||a.type===13&&!Object.keys(RACES).includes(a.race))throw Error('待確認詞條資料無效');}
 return JSON.parse(JSON.stringify(list));
}
function restorePendingAffixes(data={}){inlineAffixDrafts.clear();for(const [id,list] of Object.entries(data))inlineAffixDrafts.set('shared:'+id,list);}
function pruneGearSelections(){const ids=new Set(state.bag.map(g=>g.id));if(!ids.has(forgeSelection))forgeSelection=null;for(const [job,id] of teamForgeSelection)if(!ids.has(id))teamForgeSelection.delete(job);}
const auditValidateParty=validateParty;
validateParty=function(data){
 const result=auditValidateParty(data),ids=new Set(),worn=new Set();
 for(const h of result.members){for(const g of h.bag){if(ids.has(g.id))throw Error('不同角色背包具有重複裝備 ID，請使用未損壞的備份');ids.add(g.id);}for(const id of h.equipped.filter(Boolean)){if(worn.has(id))throw Error('同一裝備不能由多人穿戴');worn.add(id);}}
 if(ids.size>EmberwildGearInventory.SAVE_LIMIT)throw Error('共用背包超過容量');
 for(const key of ['gold','ore','dust','potions'])if(!Number.isSafeInteger(result.members.reduce((n,h)=>n+h[key],0))||result.members.reduce((n,h)=>n+h[key],0)>1e12)throw Error('帳號資源超出可保存範圍');
 for(let i=0;i<GEMS.length;i++)if(result.members.reduce((n,h)=>n+h.gems[i],0)>1e9)throw Error('帳號寶石超出可保存範圍');
 for(const [field,limit] of [['materials',1e9],['consumables',1e6]]){const totals=new Map();for(const h of result.members)for(const [k,n] of Object.entries(h[field]))totals.set(k,(totals.get(k)||0)+n);if([...totals.values()].some(n=>n>limit))throw Error('帳號物品超出可保存範圍');}
 const pending=data.pendingAffixes??{};if(!pending||typeof pending!=='object'||Array.isArray(pending)||Object.keys(pending).length>RULES.bagCapacity)throw Error('待確認洗鍊資料無效');
 result.pendingAffixes={};for(const [id,list] of Object.entries(pending)){if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id)||['__proto__','constructor','prototype'].includes(id))throw Error('待確認裝備 ID 無效');const affixes=validateAffixList(list);if(ids.has(id)){if(result.members.some(h=>h.bag.some(g=>g.id===id&&g.affixLock!==undefined)))throw Error('待確認裝備不能另設潛能鎖定');result.pendingAffixes[id]=affixes;}}
 return globalThis.retireSkillAffixes?globalThis.retireSkillAffixes(result):result;
};
const auditPackParty=packParty;
packParty=function(){const data=auditPackParty(),ids=new Set(party.sharedGear.items.map(g=>g.id));const pendingAffixes={};for(const [key,list] of inlineAffixDrafts){const id=key.slice(7);if(ids.has(id))pendingAffixes[id]=list;}return {...data,pendingAffixes};};












































// Account-wide rare consumable; drop rates do not scale with difficulty.
function setAffixLock(id,value){
 const g=findGear(id),index=Number(value);if(!g||inlineAffixDrafts.has(affixDraftKey(g)))return;
 if(!Number.isInteger(index)||index< -1||index>=g.affix.length)return;
 const old=g.affixLock;if(index===-1)delete g.affixLock;else g.affixLock=index;
 if(!save()){if(old===undefined)delete g.affixLock;else g.affixLock=old;}render();
}
function affixLockControls(g){
 if(!g.affix.length)return '';
 return `<div class="affix-lock-controls"><label>下次洗鍊鎖定潛能 <select aria-label="${esc(equipmentDisplayName(g))}鎖定潛能" onchange="setAffixLock('${g.id}',this.value)"><option value="-1" ${g.affixLock===undefined?'selected':''}>不鎖定</option>${g.affix.map((a,i)=>`<option value="${i}" ${g.affixLock===i?'selected':''}>第 ${i+1} 條 · ${esc(AFFIX_RANK[a.rank])} · ${esc(affixLabel(a,g))}</option>`).join('')}</select></label><span class="small">共用光輝碎塊：${state.materials['光輝碎塊']||0}。洗鍊時消耗 1 個，保留指定潛能的品質與數值；僅生效一次。保留原詞條不退還碎塊。</span></div>`;
}

// Update 07: account testing supplies, grouped expeditions and tiered forging.
const TEST_SUPPLY_CODE='781206';
function showTestCodes(){if(!party)return;$('modal').innerHTML=`<h2>兌換碼</h2><label>兌換碼 <input id="test-code-input" maxlength="40" autocomplete="off" placeholder="輸入兌換碼" onkeydown="if(event.key==='Enter')redeemTestCode()"></label><button onclick="redeemTestCode()">兌換</button><button onclick="closeModal()">關閉</button>`;$('modal').showModal();}
function redeemTestCode(value){if(!party)return;const code=String(value??$('test-code-input')?.value??'').trim();if(code!==TEST_SUPPLY_CODE)return toast('兌換碼無效');const prior={gold:state.gold,ore:state.ore,dust:state.dust,materials:{...state.materials}};state.gold+=999999;state.ore+=999;state.dust+=999;state.materials['以太鍛鐵']=(state.materials['以太鍛鐵']||0)+999;state.materials['光輝碎塊']=(state.materials['光輝碎塊']||0)+99;if(state.gold>1e12||state.ore>1e12||state.dust>1e12||Object.values(state.materials).some(n=>n>1e9)){state.gold=prior.gold;state.ore=prior.ore;state.dust=prior.dust;state.materials=prior.materials;return toast('資源已達保存上限');}if(!save()){state.gold=prior.gold;state.ore=prior.ore;state.dust=prior.dust;state.materials=prior.materials;return;}render();toast('已獲得所有測試用道具');}
function upgradeCostText(g){const c=upgradeMaterials(g);return c.ore+' 鍛鐵'+(c.dust?'＋'+c.dust+' 粉塵':'')+(c.ether?'＋'+c.ether+' 以太鍛鐵':'')+(c.exclusive?'＋'+c.exclusive.quantity+' '+c.exclusive.material:'');}
let inventoryCategory='equipment';
function setInventoryCategory(category){if(category==='gems')category='items';if(!['equipment','materials','items'].includes(category))return;inventoryCategory=category;render();}
function accountGemsView(){return heading('GEMS / 帳號共用','屬性寶石')+`<section class="panel account-gem-list"><div class="account-gem-slots">${GEMS.map((g,i)=>({g,i})).filter(({i})=>state.gems[i]>0).map(({g,i})=>`<div data-inventory-gem="${i}">${itemSlotHTML('gem',String(i),{count:state.gems[i],context:'inventory'})}</div>`).join('')}</div></section>`;}

const categoriesEquipmentView=equipmentView;equipmentView=function(){return inventoryTabs()+(inventoryCategory==='materials'?accountMaterialsView():inventoryCategory==='gems'?accountGemsView():categoriesEquipmentView());};
function toggleGearLock(id){const g=findGear(id);if(!g)return;g.locked=!g.locked;if(!save()){g.locked=!g.locked;return;}render();toast(g.locked?'已鎖定 '+equipmentDisplayName(g):'已解除鎖定 '+equipmentDisplayName(g));}
const update07ValidateParty=validateParty;validateParty=function(data){const p=update07ValidateParty(data);p.encounterMode='group';const claims=data.etherBossClaims??[];if(!Array.isArray(claims)||claims.length>MAPS.length*3||new Set(claims).size!==claims.length||claims.some(k=>typeof k!=='string'||!/^\d+:[012]$/.test(k)||!MAPS[Number(k.split(':')[0])]))throw Error('以太鍛鐵首領紀錄無效');p.etherBossClaims=[...claims];return p;};
const testShopView=shopView;shopView=function(){return testShopView();};

// Compact skill lists keep owner-bound controls and all existing skill mechanics.
let skillPanel='active';
function setSkillPanel(panel){if(!['active','proc','support'].includes(panel))return;skillPanel=panel;render();}
function clearActiveSkill(slot){if(![0,1].includes(slot))return;state.active[slot]=null;save();render();}
var coreSkillRows;
var supportSkillRows;
skillsView=function(){return singlePagePanel('skills','技能 <span class="skill-rules-help" tabindex="0" aria-label="技能規則說明" data-tooltip="1. 主動技能／輔助技能的冷卻只在該角色自己的回合推進；冷卻 N 代表施放後要完整經過 N 次自身行動，之後才能再次施放。主動技能最低可降至 1 回合。&#10;2. 輔助技能不消耗主要行動；輔助處理後，本回合只會執行 1 個主動技能或 1 次普攻。主動技能與普攻執行後都會立即結束該角色回合。&#10;3. 主動技能不會觸發普攻觸發技能；觸發技能只會在普攻後判定。">?</span>',()=>`<div class="actions skill-subtabs"><button class="${skillPanel==='active'?'primary':''}" onclick="setSkillPanel('active')">主動技能</button><button class="${skillPanel==='proc'?'primary':''}" onclick="setSkillPanel('proc')">普攻觸發技能</button><button class="${skillPanel==='support'?'primary':''}" onclick="setSkillPanel('support')">輔助技能</button></div>${skillPanel==='active'?coreSkillRows():skillPanel==='proc'?procSkillRows():supportSkillRows()}`);};
// Shared quest accessors retain legacy callers; pack writes the account only once.
function ensureAccountQuests(){if(!party)return;if(!party.accountQuests)Object.defineProperty(party,'accountQuests',{enumerable:false,value:{claimed:[],repeat:0,board:{next:0,serial:0,tasks:[]},linked:new Set()}});const q=party.accountQuests;for(const h of party.members){if(q.linked.has(h))continue;q.claimed=[...new Set([...q.claimed,...h.claimed])];q.repeat+=h.repeat;const b=h.board;if([1,2].includes(b?.dailyVersion)){if(![1,2].includes(q.board.dailyVersion)||b.day>q.board.day||b.day===q.board.day&&b.dailyVersion>q.board.dailyVersion)q.board=JSON.parse(JSON.stringify(b));else if(b.day===q.board.day&&b.dailyVersion===q.board.dailyVersion){for(const task of b.tasks){const old=q.board.tasks.find(x=>x.id===task.id);if(old){old.done=old.done||task.done;old.started=old.started||task.started;}}if(b.bonusClaimed)q.board.bonusClaimed=true;}}else if(b&&![1,2].includes(q.board.dailyVersion)){q.board.next=Math.max(q.board.next,b.next);q.board.serial=Math.max(q.board.serial,b.serial);for(const task of b.tasks){const old=q.board.tasks.find(x=>x.id===task.id);if(old)old.done=old.done||task.done;else q.board.tasks.push(task);}}for(const key of ['claimed','repeat','board'])Object.defineProperty(h,key,{enumerable:true,configurable:true,get:()=>q[key],set:value=>{q[key]=value;}});q.linked.add(h);}}
const questAccountPack=packParty;packParty=function(){ensureAccountQuests();const data=questAccountPack();return {...data,members:data.members.map((h,i)=>({...h,claimed:i===0?[...h.claimed]:[],repeat:i===0?h.repeat:0,board:i===0?JSON.parse(JSON.stringify(h.board)):{next:0,serial:0,tasks:[]}}))};};
const questAccountRender=render;render=function(){ensureAccountQuests();questAccountRender();};
questView=function(){ensureAccountQuests();ensureBoard();const remaining=Math.max(1,Math.ceil((state.board.next-Date.now())/60000)),mat=MAPS[questRegion()].mobs[0][2];return heading('QUESTS / 帳號共用','任務')+`<section class="panel shared-quests"><div class="row"><span>${remaining} 分鐘內刷新 · 已完成募集 ${state.repeat} 次</span><button onclick="refreshBoard()">刷新委託 · ${boardRefreshCost()} 金幣</button></div>${uiHelp('委託規則','每 20 分鐘刷新 3 張，依當前地圖產生。刷新會替換未交付委託，材料保留。')}<div class="quest-list">${state.board.tasks.map(q=>`<article class="quest-list-row"><div><b>${esc(q.mat)}募集 · ${MAPS[q.map].name}</b><p>${state.materials[q.mat]||0}/${q.n} 份 · ${q.kind==='gear'?RARITY[q.rar]+' '+(q.job===undefined?'隨機職業':CLASSES[q.job].name)+' '+SLOTS[q.slot]+' ×1':GEMS[q.gem].name+' ×2'}</p><p>另獲 ${regionTier(q.map)*180} 金幣、${regionTier(q.map)*8} 鍛鐵</p></div><button onclick="claimBoard('${q.id}')" ${q.done||(state.materials[q.mat]||0)<q.n?'disabled':''}>${q.done?'已交付':'交付'}</button></article>`).join('')}</div><h3>支線</h3>${QUESTS.map(q=>`<article class="quest-list-row"><div><b>${q.title}</b><p>${q.desc} · ${q.mat} ${state.materials[q.mat]||0}/${q.n}</p><p>${q.gold} 金幣／${q.ore} 鍛鐵／隨機寶石 ×1</p></div><button onclick="claimQuest('${q.id}')" ${state.claimed.includes(q.id)||(state.materials[q.mat]||0)<q.n?'disabled':''}>${state.claimed.includes(q.id)?'已完成':'交付'}</button></article>`).join('')}<h3>重複募集</h3><article class="quest-list-row"><div><b>${esc(mat)} ${state.materials[mat]||0}/8</b><p>${regionTier(questRegion())*150} 金幣、15 鍛鐵、3 粉塵、隨機寶石 ×1</p></div><button onclick="claimRepeat()" ${(state.materials[mat]||0)<8?'disabled':''}>交付</button></article></section>`;};
let MARKET_REFRESH_COST=100;
function refreshMarket(){ensureMarket();if(state.gold<MARKET_REFRESH_COST)return toast('刷新需要100金幣');const old=party.market;state.gold-=MARKET_REFRESH_COST;party.market=generateMarket();if(!save()){party.market=old;state.gold+=MARKET_REFRESH_COST;return;}render();toast('素材商品已刷新');}
function buyMarketOffer(id){const o=party.market?.offers.find(x=>x.id===id);if(!o||o.sold)return;if(state.gold<o.price)return toast('金幣不足');const prior={gold:state.gold,ore:state.ore,dust:state.dust,gems:[...state.gems],materials:{...state.materials}};state.gold-=o.price;if(o.kind==='ore'||o.kind==='dust')state[o.kind]+=o.qty;else if(o.kind==='gem')state.gems[gemIndex(o.key)]+=o.qty;else state.materials[o.key]=(state.materials[o.key]||0)+o.qty;if(state.ore>1e12||state.dust>1e12||state.gems.some(n=>n>1e9)||Object.values(state.materials).some(n=>n>1e9)){Object.assign(state,prior);return toast('庫存已達上限');}o.sold=true;if(!save()){o.sold=false;Object.assign(state,prior);return;}render();toast('已購買 '+marketOfferName(o)+' ×'+o.qty);}
const materialShopView=shopView;shopView=function(){ensureMarket();return materialShopView().replace('<div class="shared-shop-grid">',`<div class="actions market-refresh"><span>素材商品 · 第 ${party.market.serial} 批</span><button onclick="refreshMarket()">刷新商店 · ${MARKET_REFRESH_COST} 金幣</button></div><div class="shared-shop-grid">${marketCards()}`);};
const update08ValidateParty=validateParty;validateParty=function(data){const p=update08ValidateParty(data);const tasks=p.members.flatMap(h=>h.board.tasks);if(new Set(tasks.map(q=>q.id)).size>12)throw Error('共用委託超過遷移容量');for(const q of tasks)if(q.job!==undefined&&(!Number.isInteger(q.job)||q.job<0||q.job>3))throw Error('委託裝備職業無效');const m=data.market;if(m!==undefined){const validMaterialKey=key=>typeof key==='string'&&key.length>0&&key.length<=80&&!/[<>]/.test(key)&&!['__proto__','constructor','prototype'].includes(key);if(!m||!Number.isSafeInteger(m.serial)||m.serial<1||!Array.isArray(m.offers)||m.offers.length>100)throw Error('商店資料無效');const ids=new Set();for(const o of m.offers){if(!o||typeof o.id!=='string'||!/^\d+-\d+$/.test(o.id)||ids.has(o.id)||!['ore','dust','gem','material','item'].includes(o.kind)||!Number.isInteger(o.qty)||o.qty<1||o.qty>10000||!Number.isInteger(o.price)||o.price<0||o.price>1e9||typeof o.sold!=='boolean'||typeof o.key!=='string'||o.kind==='item'&&!/^[A-Za-z0-9_-]{1,100}$/.test(o.key)||o.kind==='gem'&&!(Number.isInteger(gemIndex(o.key))&&gemIndex(o.key)>=0&&gemIndex(o.key)<GEM_KINDS)||o.kind==='material'&&!validMaterialKey(o.key)||['ore','dust'].includes(o.kind)&&o.key!=='')throw Error('素材商品無效');ids.add(o.id);}p.market=JSON.parse(JSON.stringify(m));}return p;};

// Combat-only counters are per open session; purchases and spending cannot alter totals.
let expeditionLoot={kills:0,items:new Map()};
function combatLootSnapshot(){const h=party.members[0];return {gold:h.gold,ore:h.ore,dust:h.dust,potions:h.potions,gems:[...h.gems],materials:{...h.materials},gear:new Set(h.bag.map(g=>g.id))};}
function itemRarity(name){return name==='光輝碎塊'?3:0;}
function addExpeditionLoot(name,n,rar=itemRarity(name)){if(n<=0)return;const old=expeditionLoot.items.get(name);expeditionLoot.items.set(name,{count:(old?.count||0)+n,rar:Math.max(old?.rar??0,rar)});}
const journalResetSession=resetSession;resetSession=function(){journalResetSession();expeditionLoot={kills:0,items:new Map()};};

const journalRender=render;render=function(){const live=$('liveLog'),list=$('journalLootList'),detail=live?.querySelector?.('details'),history=live?.querySelector?.('.history-events'),current=live?.querySelector?.('.current-events');const position={open:detail?.open,loot:list?.scrollTop||0,history:history?.scrollTop||0,current:current?.scrollTop||0};journalRender();const next=$('liveLog');if(next?.querySelector){const d=next.querySelector('details'),h=next.querySelector('.history-events'),c=next.querySelector('.current-events');if(d)d.open=!!position.open;if(h)h.scrollTop=position.history;if(c)c.scrollTop=position.current;}const l=$('journalLootList');if(l)l.scrollTop=position.loot;};

// Update the common journal without replacing controls the player is using.



















// Update 09: data-driven test balance JSON and real multi-target core attacks.
// Test settings are stored separately from player saves and can add entries that reuse existing mechanics.
const BALANCE_KEY=environmentStorageKey('emberwild-balance-test-v1'),BALANCE_SCHEMA='emberwild-balance-v1';


































let GAME_BALANCE=JSON.parse(JSON.stringify(GAME_BALANCE_DEFAULTS));
function cloneBalance(v){return JSON.parse(JSON.stringify(v));}
function qualityChanceText(){const q=GAME_BALANCE.affixes.qualityChance;return `普通 ${Math.round(q.normal*100)}%、精良 ${Math.round(q.fine*100)}%、稀有 ${Math.round(q.rare*100)}%、傳說 ${Math.round(q.legendary*100)}%`;}
function rerollCostFor(g){return {gold:Math.round(GAME_BALANCE.affixes.rerollCost.gold),dust:Math.round(GAME_BALANCE.affixes.rerollCost.dustPerRoll)};}
function balanceReference(){return {
  purpose:'_reference 僅供閱讀，不參與任何計算；可保留、刪除或修改文字。真正生效的是 balance / classes / supportSkills / equipmentForms / items。',
  units:{chance:'0~1 小數，例如 0.03 = 3%',percent:'整數百分點，例如 5 = 5%',multiplier:'倍率，例如 1.3 = 130%',power:'技能基礎倍率，例如 2.8 = 280% 攻擊倍率',cooldown:'戰鬥秒數',duration:'戰鬥秒數；抗性／屬性增幅為現實分鐘'},
  elements:{physical:'無屬性；不是物理屬性。攻擊方或防禦方為 physical 時不參與剋制，使用 neutral 倍率；全屬性增傷也不加成 physical。',fire:'火；剋 wind，被 ice 剋',ice:'冰；剋 fire，被 wind 剋',wind:'風；剋 ice，被 fire 剋',light:'光；與 shadow 互剋',shadow:'暗；與 light 互剋'},
  races:{beast:'野獸',plant:'植物',undead:'不死',construct:'構裝',demon:'惡魔',spirit:'精靈'},
  activations:{active:'主動技能；裝入主動槽，冷卻完成後施放',proc:'觸發技能；普通攻擊時各自判定觸發率'},
  effects:{damage:'造成傷害',heal:'治療生命比例最低的存活隊員',shield:'給予護盾',drain:'造成傷害並依技能機制回復生命'},
  qualities:{normal:'rank 0／普通',fine:'rank 1／精良',rare:'rank 2／稀有',legendary:'rank 3／傳說'},
  affixTypes:{'0':'固定攻擊','1':'固定生命','2':'固定防禦','3':'暴擊率 %','4':'指定技能效果 %','5':'主動技能冷卻減少；若該技能為 proc，則每 1 點依 procChancePerPointPercent 增加觸發率','6':'暴擊傷害 %','7':'防禦穿透 %','8':'生命竊取 %','9':'閃避率 %','12':'指定屬性傷害 %','13':'對指定種族增傷 %','14':'指定屬性抗性 %','15':'總攻擊力 %；目前只在稀有／傳說池出現'},
  equipmentExclusive:{basicElement:'武器攻擊屬性的唯一固定來源；設定於 equipmentForms[].fixedEffects，舊 element 僅在匯入時轉換',gearAtkPct:'只增加該件裝備的基礎攻擊 %',gearHpPct:'只增加該件裝備的基礎生命 %',gearDefPct:'只增加該件裝備的基礎防禦 %',attackPct:'增加角色總攻擊力 %',crit:'暴擊率 %',critDamage:'暴擊傷害 %',pierce:'防禦穿透 %',lifesteal:'生命竊取 %',evasion:'閃避率 %',elementBonus:'全元素傷害 %；不含 physical 無屬性'},
  equipmentSlots:{'0':'武器','1':'護甲','2':'副手','3':'飾品'},
  balancePaths:{
    'balance.combat.elementMultipliers':'neutral=無剋制、same=同屬性、strong=剋制、weak=被剋制',
    'balance.combat.statCaps':'暴擊、閃避、吸血、防禦無視使用 0~1 小數；防禦穿透為固定防禦點數',
    'balance.affixes.qualityChance':'每一條詞條獨立抽品質，四項總和必須 = 1',
    'balance.affixes.qualityMultiplier':'普通四種基礎詞條（攻擊/生命/防禦/暴擊）的品質倍率',
    'balance.affixes.skillSpecialChance':'精良以上先改抽技能類詞條的機率',
    'balance.affixes.skillEffectShare':'進入技能類詞條後，抽到技能效果 % 的比例；其餘為冷卻/觸發率類',
    'balance.affixes.extendedPoolChance':'基礎詞條生成後，替換成暴傷/穿透/吸血/閃避/屬傷/種族增傷/抗性/攻擊%池的機率',
    'balance.affixes.baseValues':'固定攻擊/生命/防禦與暴擊的基礎隨機範圍；前三者再乘品質倍率',
    'balance.affixes.skillEffectPercent':'各品質技能效果詞條 %',
    'balance.affixes.cooldownReduction':'各品質冷卻減少點數；proc 技能會把點數轉為觸發率',
    'balance.affixes.extendedValues.attackPercent':'新攻擊力 % 詞條；目前稀有 3%、傳說 5%',
    'balance.affixes.rerollCost':'洗鍊每次固定花費 gold 金幣與 dustPerRoll 粉塵；自動洗鍊逐次正常扣費'
  }
};}
function normalizeRuntimeBalance(input){
  const out=cloneBalance(GAME_BALANCE_DEFAULTS),src=input&&typeof input==='object'?input:{};
  function assignNumbers(target,source){if(!source||typeof source!=='object'||Array.isArray(source))return;for(const [k,v] of Object.entries(source)){if(target[k]&&typeof target[k]==='object'&&!Array.isArray(target[k]))assignNumbers(target[k],v);else if(Number.isFinite(v))target[k]=v;}}
  assignNumbers(out,src);
  delete out.affixes.rerollCost.orePerTier; // Legacy ore costs no longer apply to rerolling.
  const q=out.affixes.qualityChance,sum=Object.values(q).reduce((a,b)=>a+b,0);if(Object.values(q).some(v=>v<0||v>1)||Math.abs(sum-1)>1e-9)throw Error('qualityChance 四項必須介於 0~1 且總和為 1');
  for(const key of ['skillSpecialChance','skillEffectShare','extendedPoolChance'])if(out.affixes[key]<0||out.affixes[key]>1)throw Error(key+' 必須介於 0~1');
  for(const [k,v] of Object.entries(out.combat.elementMultipliers))if(!Number.isFinite(v)||v<0)throw Error('elementMultipliers.'+k+' 無效');
  for(const [k,v] of Object.entries(out.combat.statCaps)){const max=k==='pierce'?10000:1;if(!Number.isFinite(v)||v<0||v>max)throw Error('statCaps.'+k+' 必須介於 0~'+max);}
  for(const key of ['attack','hp','defense']){const r=out.affixes.baseValues[key];if(!Number.isFinite(r.min)||!Number.isFinite(r.max)||r.min<0||r.max<r.min)throw Error('baseValues.'+key+' 範圍無效');}
  const cr=out.affixes.baseValues.critPercent;if(!Number.isFinite(cr.min)||!Number.isFinite(cr.max)||!Number.isFinite(cr.cap)||cr.min<0||cr.max<cr.min||cr.cap<cr.max)throw Error('baseValues.critPercent 範圍無效');
  if(out.affixes.rerollCost.gold<0||out.affixes.rerollCost.dustPerRoll<0)throw Error('rerollCost 不可為負數');
  return out;
}
const BASE_BALANCE_SNAPSHOT={classes:JSON.parse(JSON.stringify(CLASSES)),support:JSON.parse(JSON.stringify(SUPPORT)),itemForms:JSON.parse(JSON.stringify(ITEM_FORMS))};
function replaceArray(target,source){target.splice(0,target.length,...JSON.parse(JSON.stringify(source)));}
// v0.168: the second class was removed; no skill waits for it.
function skillRequiresAdvanced(){return false;}
function skillPrerequisites(sk){
  const meta=Array.isArray(sk)?(sk?.[6]||{}):(sk&&typeof sk==='object'?sk:{}),rows=Array.isArray(meta.prerequisites)?meta.prerequisites:(Number.isInteger(meta.prerequisiteSkill)?[{skill:meta.prerequisiteSkill,level:meta.prerequisiteLevel}]:[]);
  return rows.slice(0,3).map(req=>({type:req?.type==='support'?'support':'core',skill:Number(req?.skill),level:Number.isInteger(req?.level)&&req.level>0?req.level:1})).filter(req=>Number.isInteger(req.skill));
}
function skillPrerequisiteLevel(req,s=state){
  return req?.type==='support'?(levelAt(s,'support',req.skill)||0):(levelAt(s,'core',req.skill)||0);
}
function skillPrerequisitesMet(sk,s=state){
  return skillPrerequisites(sk).every(req=>{
    const list=req.type==='support'?SUPPORT[s.job]:CLASSES[s.job]?.skills;
    return req.skill>=0&&req.skill<(list?.length||0)&&skillPrerequisiteLevel(req,s)>=req.level;
  });
}
function syncHeroSkillArrays(h){initHero(h);const supportCount=SUPPORT[h.job].length;for(const id of Object.keys(h.supportLevels))if(skillIndexOf(h.job,'support',id)<0)delete h.supportLevels[id];h.supportSlots=h.supportSlots.map(id=>id!==null&&!skillLevel(h,'support',id)?null:id);const n=CLASSES[h.job].skills.length;h.skills??={};for(const id of Object.keys(h.skills))if(skillIndexOf(h.job,'core',id)<0)delete h.skills[id];h.active=h.active.map(id=>typeof id==='string'&&skillIndexOf(h.job,'core',id)>=0?id:null);ensureProcSlots(h);}
function syncAllHeroSkillArrays(){if(party)party.members.forEach(syncHeroSkillArrays);else if(state)syncHeroSkillArrays(state);}
function shuffleCopy(list){const a=[...list];for(let i=a.length-1;i>0;i--){const j=rand(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
function coreSkillTargets(sk,h){const alive=foes.filter(e=>e.hp>0),m=sk[6]||{},requested=m.target==='enemies'?alive.length:Math.max(1,Math.floor(Number(m.maxTargets)||1));if(m.target==='enemies'||requested>1)return preferCursed(requested>=alive.length?alive:preferCursed(shuffleCopy(alive),h).slice(0,requested),h);const eligible=alive.filter(enemyAvailableForSingleTarget);return eligible.length?preferCursed(shuffleCopy(eligible),h).slice(0,1):[];}
function coreSkillElement(job,id){return coreSkillById(job,id)?.[6]?.element||'physical';}

// Core attacks now honor maxTargets. When fewer monsters exist, all are hit; otherwise targets are chosen randomly without replacement.
performHeroBasic=function(h){ensureProcSlots(h);const v=battleStats(h),target=preferCursed(foes.filter(enemyAvailableForSingleTarget),h)[0];if(!target)return;const crit=Math.random()<v.crit,d=resolveHit(target,v.atk,h,weaponElement(h),crit);note(characterName(h)+' 普攻 → '+combatEnemyName(target)+' '+combatHitText(target,d,crit),'playerDamage');for(const id of h.procSlots){if(!foes.some(e=>e.hp>0))break;if(validProcSkill(h,id)&&Math.random()<procChance(id,h))castPartySkill(h,id,v);}};
socket=function(id,value){let g=Number(value);if(!coreSkillById(state.job,id)||!skillLevel(state,'core',id)||!Number.isInteger(g)||g< -1||g>=GEMS.length||g>=0&&!gemCompatible(g,state.job,id))return;let old=state.sockets[id]??null;if(g===old)return;if(g>=0&&state.gems[g]<1)return;if(old!==null)state.gems[old]++;if(g<0)delete state.sockets[id];else state.sockets[id]=g;if(g>=0)state.gems[g]--;save();render();};

function exportableBalance(){return {schema:BALANCE_SCHEMA,_reference:balanceReference(),notes:['核心技能支援 active/proc。','maxTargets > 1 時，從存活敵人隨機抽取且不重複；target=enemies 表示全部存活敵人。','可直接在 skills 或 equipmentForms 陣列新增資料；新增技能會自動建立技能等級與寶石插槽。','balance 內的數值會實際影響遊戲；_reference 僅為中文對照說明，不參與計算。','proc 技能使用 2 個觸發槽；只有配置技能會在普攻後判定。','procBaseChance 為 Lv1 基礎觸發率，procChancePerLevel 為每次升級增加率。','核心技能 powerPerLevel 為每次升級直接加到基礎倍率的數值；基礎倍率即 Lv1 倍率，實際倍率 = 基礎倍率 + (技能等級 - 1) × 每級倍率；缺少時沿用舊版全域 effectPerExtraLevel。','輔助技能 effectPerLevel 為每次升級直接加到基礎效果的數值；基礎效果即 Lv1 效果，實際效果 = 基礎效果 + (技能等級 - 1) × 每級倍率；缺少時沿用舊版全域 effectPerExtraLevel。','核心與輔助技能皆可設定最多 3 個前置技能，前置可來自主動、觸發或輔助技能，且必須同時滿足各自需求等級才可學習／升級。'],balance:cloneBalance(GAME_BALANCE),classes:CLASSES.map((c,job)=>({id:c.id,name:c.name,advanced:c.advanced,hp:c.hp,atk:c.atk,def:c.def,main:c.main,skills:c.skills.map((sk,i)=>({id:`job${job}-skill${i}`,name:sk[0],activation:sk[1],requiredLevel:sk[2],cooldown:sk[3],power:sk[4],powerPerLevel:Number.isFinite(sk[6]?.powerPerLevel)?sk[6].powerPerLevel:GS('skills.core.effectPerExtraLevel',.18),effect:sk[5],element:sk[6]?.element||'physical',maxTargets:sk[6]?.target==='enemies'?99:(sk[6]?.maxTargets||1),requiresAdvanced:skillRequiresAdvanced(sk,i),...Object.fromEntries((sk[6]?.commonEffectKeys||[]).map(k=>[k,sk[6][k]])),prerequisites:skillPrerequisites(sk),...(sk[1]==='proc'?{procBaseChance:ensureProcSkillMetaOf(sk).procBaseChance,procChancePerLevel:ensureProcSkillMetaOf(sk).procChancePerLevel}:{})}))})),supportSkills:SUPPORT.map((list,job)=>list.map((sk,i)=>({id:`job${job}-support${i}`,...sk,prerequisites:skillPrerequisites(sk)}))),equipmentForms:ITEM_FORMS.map((jobs,job)=>jobs.map((slots,slot)=>slots.map((form,i)=>({id:`job${job}-slot${slot}-form${i}`,...form}))))};}
function balanceConfigPrerequisites(sk){return Array.isArray(sk?.prerequisites)?sk.prerequisites:(Number.isInteger(sk?.prerequisiteSkill)?[{skill:sk.prerequisiteSkill,level:sk.prerequisiteLevel}]:[]);}
function validateBalanceConfigCore(input){const data=JSON.parse(JSON.stringify(input));if(data&&Array.isArray(data.equipmentForms))normalizeEquipmentFormsArray(data.equipmentForms);if(!data||data.schema!==BALANCE_SCHEMA||!Array.isArray(data.classes)||data.classes.length!==CLASSES.length||!Array.isArray(data.equipmentForms)||data.equipmentForms.length!==ITEM_FORMS.length)throw Error('測試設定格式或版本不符');data.balance=normalizeRuntimeBalance(data.balance);const effects=new Set(['revive','damage','heal','shield','drain','applyStatus','polymorph','freeze','frost','summonMorphTrap','summonFreezeTrap','fear','tauntRage','summonAllies','resetBasic']),acts=new Set(['active','proc']),elements=new Set(Object.keys(ELEMENTS)),exclusiveKeys=new Set(['gearAtkPct','gearHpPct','gearDefPct','attackPct','crit','critDamage','pierce','defenseIgnore','lifesteal','evasion','elementBonus']),legacyNumeric=new Set(['atk','hp','def','mp','mpRegen','crit','critDamage','pierce','lifesteal','evasion','elementBonus']);const legacyProc=legacyProcRates(data.balanceSettings);data.classes.forEach((c,job)=>{if(!c||!Number.isFinite(c.hp)||c.hp<=0||!Number.isFinite(c.atk)||c.atk<=0||!Number.isFinite(c.def)||c.def<0||!Array.isArray(c.skills)||!c.skills.length)throw Error('職業資料無效：'+job);c.skills.forEach((sk,i)=>{if(sk&&!Number.isFinite(sk.powerPerLevel))sk.powerPerLevel=Number(data.balanceSettings?.skills?.core?.effectPerExtraLevel??.18);if(sk&&sk.powerPerLevel<0)throw Error(`技能每級倍率無效：${job}-${i}`);if(sk?.activation==='proc'){if(!Number.isFinite(sk.procBaseChance))sk.procBaseChance=legacyProc.base;if(!Number.isFinite(sk.procChancePerLevel))sk.procChancePerLevel=legacyProc.per;if(sk.procBaseChance<0||sk.procBaseChance>1||sk.procChancePerLevel<0||sk.procChancePerLevel>1)throw Error(`普攻觸發率設定無效：${job}-${i}`);}if(!sk||typeof sk.name!=='string'||!acts.has(sk.activation)||!Number.isInteger(sk.requiredLevel)||sk.requiredLevel<0||!Number.isFinite(sk.cooldown)||sk.cooldown<0||!Number.isFinite(sk.power)||sk.power<0||!effects.has(sk.effect)||!elements.has(sk.element)||!Number.isFinite(sk.maxTargets)||sk.maxTargets<1)throw Error(`技能資料無效：${job}-${i}`);});});
for(let job=0;job<data.classes.length;job++){
  const core=data.classes[job].skills,support=Array.isArray(data.supportSkills?.[job])?data.supportSkills[job]:(SUPPORT[job]||[]);
  const owners=[...core.map((sk,index)=>({type:'core',index,sk})),...support.map((sk,index)=>({type:'support',index,sk}))];
  const listFor=type=>type==='support'?support:core;
  for(const owner of owners){
    const reqs=balanceConfigPrerequisites(owner.sk);
    if(reqs.length>3)throw Error('前置技能最多三個：'+job+'-'+owner.type+'-'+owner.index);
    const seen=new Set();
    for(const req of reqs){
      const type=req?.type==='support'?'support':'core',list=listFor(type),key=type+':'+req?.skill;
      if(!req||!Number.isInteger(req.skill)||req.skill<0||req.skill>=list.length||(type===owner.type&&req.skill===owner.index)||seen.has(key))throw Error('前置技能設定無效：'+job+'-'+owner.type+'-'+owner.index);
      if(!Number.isInteger(req.level)||req.level<1)throw Error('前置技能等級無效：'+job+'-'+owner.type+'-'+owner.index);
      seen.add(key);
    }
  }
  const getNode=key=>{const parts=key.split(':'),type=parts[0],index=Number(parts[1]),list=listFor(type);return Number.isInteger(index)&&index>=0&&index<list.length?list[index]:null;};
  const visit=(key,path)=>{
    if(path.has(key))throw Error('技能前置形成循環：'+job+'-'+key);
    const node=getNode(key);if(!node)return;
    const nextPath=new Set(path);nextPath.add(key);
    for(const req of balanceConfigPrerequisites(node)){
      const type=req?.type==='support'?'support':'core',next=type+':'+req?.skill;
      if(getNode(next))visit(next,nextPath);
    }
  };
  for(const owner of owners)visit(owner.type+':'+owner.index,new Set());
}
data.equipmentForms.forEach((jobs,job)=>{if(!Array.isArray(jobs)||jobs.length!==4)throw Error('裝備部位資料無效：'+job);jobs.forEach((forms,slot)=>{if(!Array.isArray(forms))throw Error(`裝備類型不可為空：${job}-${slot}`);forms.forEach((f,i)=>{if(!f||typeof f.name!=='string')throw Error(`裝備資料無效：${job}-${slot}-${i}`);if(f.element!==undefined&&!elements.has(f.element))throw Error('裝備元素無效');if(f.wearableJobs!==undefined&&(!Array.isArray(f.wearableJobs)||!f.wearableJobs.length||f.wearableJobs.some(j=>!Number.isInteger(j)||j<0||j>=CLASSES.length)))throw Error(`裝備可穿戴職業無效：${job}-${slot}-${i}`);for(const [k,v] of Object.entries(f)){if(['id','name','element','wearableJobs','exclusive','fixedEffects','textStyleId'].includes(k))continue;if(k==='weaponType'){if(typeof v!=='string'||!/^[A-Za-z][A-Za-z0-9]{0,39}$/.test(v))throw Error(`裝備武器類型無效：${job}-${slot}-${i}`);continue;}if(k==='baseStat'){if(v!=='defense'||slot!==2)throw Error(`裝備基礎數值類型無效：${job}-${slot}-${i}`);continue;}if(!legacyNumeric.has(k)||!Number.isFinite(v))throw Error(`未知或無效裝備欄位：${job}-${slot}-${i}-${k}`);}if(f.exclusive!==undefined){if(!f.exclusive||typeof f.exclusive!=='object'||Array.isArray(f.exclusive))throw Error(`裝備專屬屬性無效：${job}-${slot}-${i}`);for(const [k,v] of Object.entries(f.exclusive))if(!exclusiveKeys.has(k)||!Number.isFinite(v)||v<-100||v>500)throw Error(`裝備專屬屬性無效：${job}-${slot}-${i}-${k}`);}});});});
 /* v0.215: a class group may leave a slot empty (armor is one shared template); every class still needs a template it can wear in each slot. */
 for(let job=0;job<CLASSES.length;job++)for(let slot=0;slot<4;slot++)if(!data.equipmentForms.slice(0,CLASSES.length).some((slots,group)=>(slots[slot]||[]).some(f=>(Array.isArray(f.wearableJobs)?f.wearableJobs:(slot===1?CLASSES.map((_,i)=>i):[group])).includes(job))))throw Error(`裝備類型不可為空：${job}-${slot}`);
 return data;}
function validateBalanceConfig(data){return validateBalanceConfigCore(data);}
function applyBalanceConfig(data,{persist=true}={}){data=validateBalanceConfig((globalThis.EmberwildClassRefs?.toRuntime??(x=>x))(JSON.parse(JSON.stringify(data))));GAME_BALANCE=cloneBalance(data.balance);data.classes.forEach((c,job)=>{const target=CLASSES[job];if(typeof c.id==='string'&&/^[a-z][a-z0-9-]{0,59}$/.test(c.id))target.id=c.id;for(const k of ['name','advanced','hp','atk','def','main'])if(c[k]!==undefined)target[k]=c[k];target.skills=c.skills.map(sk=>[sk.name,sk.activation,sk.requiredLevel,sk.cooldown,sk.power,sk.effect,{element:sk.element||'physical',commonEffectKeys:EmberwildSkillEffects.KEYS.filter(k=>sk[k]!==undefined),...Object.fromEntries(EmberwildSkillEffects.KEYS.filter(k=>sk[k]!==undefined).map(k=>[k,sk[k]])),target:sk.target??(sk.maxTargets>=99?'enemies':sk.effect==='heal'?'weakest':sk.effect==='shield'?'self':'enemy'),maxTargets:Math.max(1,Math.floor(sk.maxTargets)),requiresAdvanced:!!sk.requiresAdvanced,powerPerLevel:sk.powerPerLevel,prerequisites:balanceConfigPrerequisites(sk).slice(0,3).map(req=>({type:req?.type==='support'?'support':'core',skill:req.skill,level:req.level})),effects:[{kind:sk.effect}],...(sk.activation==='proc'?{procBaseChance:sk.procBaseChance,procChancePerLevel:sk.procChancePerLevel}:{})}]);});if(Array.isArray(data.supportSkills)&&data.supportSkills.length===SUPPORT.length)data.supportSkills.forEach((list,job)=>{if(Array.isArray(list))SUPPORT[job]=list.map(({id,...sk})=>({...sk,prerequisites:balanceConfigPrerequisites(sk).slice(0,3).map(req=>({type:req?.type==='support'?'support':'core',skill:req.skill,level:req.level}))}));});normalizeEquipmentFormsArray(data.equipmentForms);data.equipmentForms.forEach((jobs,job)=>jobs.forEach((forms,slot)=>{ITEM_FORMS[job][slot]=forms.map(form=>({...form}));}));normalizeEquipmentFormsArray(ITEM_FORMS);normalizeEquipmentFormWearability();normalizeEquippedWearability();syncAllHeroSkillArrays();if(persist)localStorage.setItem(BALANCE_KEY,JSON.stringify(data));if(state){for(const h of party?.members||[state])withHero(h,clampVitals);render();}}
function exportBalanceJSON(){const blob=new Blob([JSON.stringify(exportableBalance(),null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='emberwild-balance-test.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast('已匯出測試設定 JSON');}
async function importBalanceJSON(ev){const f=ev.target.files[0];ev.target.value='';if(!f)return false;try{if(f.size>4e6)throw Error('檔案過大');const data=JSON.parse(await f.text());if(applyBalanceConfig(data)===false){toast('測試設定未套用：隊伍正在探索或戰鬥中，請先停止後再匯入');return false;}toast('測試設定已套用；重新開啟仍會保留');return true;}catch(e){toast('測試設定匯入失敗：'+e.message);return false;}}
function resetBalanceJSON(){localStorage.removeItem(BALANCE_KEY);replaceArray(CLASSES,BASE_BALANCE_SNAPSHOT.classes);replaceArray(SUPPORT,BASE_BALANCE_SNAPSHOT.support);replaceArray(ITEM_FORMS,BASE_BALANCE_SNAPSHOT.itemForms);normalizeEquipmentFormWearability();normalizeEquippedWearability();syncAllHeroSkillArrays();if(state)render();toast('已恢復 HTML 內建預設設定');}
function showBalanceToolsAccess(){const modal=$('modal');modal.innerHTML=`<h2>測試設定 JSON</h2><p class="small">請輸入密碼後開啟測試設定工具。</p><label>密碼 <input id="balance-tools-password" type="password" inputmode="numeric" autocomplete="off" onkeydown="if(event.key==='Enter')unlockBalanceTools()"></label><div class="actions"><button class="primary" onclick="unlockBalanceTools()">確認</button><button onclick="closeModal()">取消</button></div>`;modal.showModal();setTimeout(()=>$('balance-tools-password')?.focus(),0);}
function unlockBalanceTools(){const input=$('balance-tools-password');if(!input||input.value!=='781206')return toast('密碼錯誤');$('modal').innerHTML=`<h2>測試設定 JSON</h2><p class="small">可匯出／匯入測試平衡設定，或恢復 HTML 內建預設值。</p><div class="actions"><button onclick="exportBalanceJSON()">匯出測試設定</button><label class="button">匯入測試設定<input type="file" accept=".json" onchange="importBalanceJSON(event)" hidden></label><button onclick="resetBalanceJSON()">恢復預設設定</button><button onclick="closeModal()">關閉</button></div>`;}


// Save validation compatibility for skills appended by a test configuration.
const update09LegacyValidateSave=solo.validateSave;
function dynamicValidateSave(input,options){return update09LegacyValidateSave(input,options);}
solo.validateSave=dynamicValidateSave;validateSave=dynamicValidateSave;



// Update 10: fixed-row chronological battle journal with incremental DOM updates.
const BATTLE_LOG_VISIBLE_ROWS=12;
let battleLogGeneration=0,battleLogSequence=0,battleReportPaused=false,battleLogFilter='all';
const BATTLE_LOG_FILTERS={all:'全部顯示',playerDamage:'玩家造成傷害',enemyDamage:'怪物造成傷害',exp:'獲得經驗',item:'獲得物品'};








logContent=function(){return `<div class="row battle-log-head"><h2>戰鬥紀錄</h2><span class="tag battle-log-round">戰鬥 ${partyClock.toFixed(1)} 秒</span></div><div class="battle-log-stream" role="log" aria-live="polite" aria-label="戰鬥紀錄">${battleLogRowsHTML()}</div>`;};
























































const stableBattleLogNote=note;
note=function(t,type='system'){if(battleReportPaused)return;stableBattleLogNote(t);const event={id:++battleLogSequence,text:String(t),type:Object.hasOwn(BATTLE_LOG_FILTERS,type)&&type!=='all'?type:'system'};logs[0]=event;appendBattleLogLine(event);};



const stableBattleLogResetSession=resetSession;
resetSession=function(){battleLogGeneration++;stableBattleLogResetSession();};














const stableBattleLogRender=render;
render=function(){
 const oldLive=$('liveLog'),canKeep=oldLive&&oldLive.dataset.logGeneration===String(battleLogGeneration);
 // Reattaching the same DOM preserves its rows, but the browser resets its
 // scroll offset while it is detached. Capture before the page is replaced.
 const position=canKeep?captureBattleLogScroll(oldLive):null;
 stableBattleLogRender();
 const fresh=$('liveLog');
 if(canKeep&&fresh){if(fresh!==oldLive)fresh.replaceWith(oldLive);syncBattleLogHeader(oldLive);restoreBattleLogScroll(position);}
 else if(fresh){markBattleLogGeneration(fresh);scrollBattleLogToBottom(fresh);}
};
const stableBattleLogRefreshGlobalJournal=refreshGlobalJournal;
refreshGlobalJournal=function(){
 const oldLive=$('liveLog'),canKeep=oldLive&&oldLive.dataset.logGeneration===String(battleLogGeneration);
 const position=canKeep?captureBattleLogScroll(oldLive):null;
 stableBattleLogRefreshGlobalJournal();
 const fresh=$('liveLog');
 // A caller that changes more of the page first can hold the scroll restore (it reads the layout) until its own writes are done.
 const settle=()=>{if(canKeep&&fresh){if(fresh!==oldLive)fresh.replaceWith(oldLive);syncBattleLogHeader(oldLive);restoreBattleLogScroll(position);}
 else if(fresh){markBattleLogGeneration(fresh);scrollBattleLogToBottom(fresh);}};
 if(Array.isArray(globalThis.__EMBERWILD_HELD_JOURNAL_SCROLL))globalThis.__EMBERWILD_HELD_JOURNAL_SCROLL.push(settle);else settle();
};


// Update 11: JSON-editable hand-written descriptions with mechanics shown separately.
// description is presentation text only; combat values continue to come from structured fields.












function ensureDescriptionMeta(){
 CLASSES.forEach((c,job)=>c.skills.forEach((sk,i)=>{if(!sk[6]||typeof sk[6]!=='object'||Array.isArray(sk[6]))sk[6]={};if(typeof sk[6].description!=='string')sk[6].description=CORE_SKILL_DEFAULT_DESCRIPTIONS[job]?.[i]||'';}));
 SUPPORT.forEach((list,job)=>list.forEach((sk,i)=>{if(typeof sk.description!=='string')sk.description=SUPPORT_SKILL_DEFAULT_DESCRIPTIONS[job]?.[i]||'';}));
 SHOP.forEach(item=>{if(typeof item.description!=='string')item.description=defaultShopDescription(item);item.desc=item.description;});
}
function defaultShopDescription(item){return globalThis.EmberwildInventoryIcons?.descriptionDefaults['item:'+item.id]??'';}
ensureDescriptionMeta();

function coreSkillFlavor(job,id){return coreSkillById(job,id)?.[6]?.description||'';}
function coreSkillTargetText(sk){const meta=sk?.[6]||{};if(sk?.[5]==='heal')return '生命比例最低的存活隊員';if(sk?.[5]==='shield')return '自己';if(meta.target==='enemies'||Number(meta.maxTargets)>=99)return '全部存活敵人';const n=Math.max(1,Math.floor(Number(meta.maxTargets)||1));return n===1?'1 名敵人':`隨機 ${n} 名敵人`;}
// Keep legacy callers useful, but return only the hand-written description.
skillDescription=function(id){return esc(coreSkillFlavor(state.job,id));};


const update11DefaultItemShape=SHOP.filter(item=>!EmberwildTimedBoosts.isItem(item)).map(item=>({id:item.id,type:item.type,element:item.element??null}));
function normalizeDescriptionBalance(input){const data=JSON.parse(JSON.stringify(input));if(Array.isArray(data.items))data.items=data.items.filter(item=>item?.id!=='mana'&&item?.type!=='mana').map(item=>item&&typeof item==='object'&&typeof item.description!=='string'?{...item,description:typeof item.desc==='string'?item.desc:defaultShopDescription(item)}:item);if(Array.isArray(data.classes))data.classes.forEach((c,job)=>{if(Array.isArray(c?.skills))c.skills.forEach((sk,i)=>{if(typeof sk.description!=='string')sk.description=coreRowFor(job,sk.id)?.[6]?.description||'';});});if(Array.isArray(data.supportSkills))data.supportSkills.forEach((list,job)=>{if(Array.isArray(list))list.forEach((sk,i)=>{if(typeof sk.description!=='string')sk.description=SUPPORT[job]?.[i]?.description||SUPPORT_SKILL_DEFAULT_DESCRIPTIONS[job]?.[i]||'';});});if(!Array.isArray(data.items))data.items=SHOP.map(item=>{const {desc,...rest}=item;return {...rest,description:item.description||desc||''};});return EmberwildHealingPotions.migrate(EmberwildTimedBoosts.migrateConfig(data));}
function validateDescriptionItems(items){
 if(!Array.isArray(items))throw Error('道具資料無效');
 // 治療藥水屬於可由平衡編輯器新增的動態品項。這段驗證會在後續
 // 治療藥水模組安裝前執行，因此啟動時就必須先接受並保留它們，
 // 否則自訂藥水的 balance JSON 會在讀取角色存檔前被當成無效設定清除。
 const boosts=items.filter(EmberwildTimedBoosts.isItem),fixed=items.filter(item=>item?.type!=='healPotion'&&!EmberwildTimedBoosts.isItem(item)),heals=items.filter(item=>item?.type==='healPotion');
 if(update11DefaultItemShape.some(base=>!fixed.some(item=>item.id===base.id)))throw Error('內建元素道具缺少定義');
 const expected=new Map(update11DefaultItemShape.map(x=>[x.id,x])),seen=new Set();
 for(const item of fixed){
  const base=expected.get(item?.id);
  if(!item||!(/^[A-Za-z0-9_-]{1,100}$/.test(item.id))||seen.has(item.id)||typeof item.name!=='string'||!item.name.trim()||typeof item.description!=='string'||(base?(item.type!==base.type||(item.element??null)!==base.element):(!['imbue','ward','elementTonic'].includes(item.type)||!Object.hasOwn(ELEMENTS,item.element)||item.element==='physical'))||!Number.isFinite(item.cost)||item.cost<0||!Number.isInteger(item.duration??0)||(item.duration??0)<0)throw Error('道具資料無效：'+(item?.id||'未知'));
  seen.add(item.id);
  if(EmberwildTimedBoosts.isElementalItem(item))EmberwildTimedBoosts.validateElementalItem(item);
 }
 for(const item of boosts){EmberwildTimedBoosts.validateItem(item);if(seen.has(item.id))throw Error('道具 ID 重複：'+item.id);seen.add(item.id);}
 for(const item of heals){
  if(!item||typeof item.id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(item.id)||seen.has(item.id)||typeof item.name!=='string'||!item.name.trim()||typeof item.description!=='string')throw Error('治療藥水基本資料無效：'+(item?.id||'未知'));
  seen.add(item.id);
  if(item.element!==undefined&&item.element!==null&&item.element!=='')throw Error('治療藥水不可設定元素：'+item.id);
  if(!Number.isFinite(item.cost)||item.cost<0||EmberwildHealingPotions.issues(item).length>0||!Number.isInteger(item.cooldown)||item.cooldown<0||item.cooldown>99||!Number.isInteger(item.duration??0)||(item.duration??0)!==0)throw Error('治療藥水數值無效：'+item.id);
  if(item.sellPrice!==undefined&&(!Number.isFinite(item.sellPrice)||item.sellPrice<0))throw Error('治療藥水賣價無效：'+item.id);
 }
 return items;
}
const update11ExportableBalance=exportableBalance;
exportableBalance=function(){ensureDescriptionMeta();const data=update11ExportableBalance();data.notes=[...(data.notes||[]),'description 為完全手寫的顯示文字，不參與技能或道具效果計算。','技能的倍率、目標數、冷卻、觸發率等「詳細」文字由結構化參數自動產生，不要把這些數值重複寫進 description。','items 為商店消耗道具；description 可自由改寫，實際效果仍依 type / element / duration 等欄位與既有機制執行。'];data.classes.forEach((c,job)=>c.skills.forEach(sk=>sk.description=coreRowFor(job,sk.id)?.[6]?.description||''));data.supportSkills=SUPPORT.map((list,job)=>list.map((sk,i)=>({id:`job${job}-support${i}`,...sk,description:sk.description||''})));data.items=SHOP.map(item=>{const {desc,...rest}=item;return {...rest,description:item.description||desc||''};});return data;};
const update11ApplyBalanceConfig=applyBalanceConfig;
applyBalanceConfig=function(input,{persist=true}={}){const data=normalizeDescriptionBalance(input);validateDescriptionItems(data.items);update11ApplyBalanceConfig(data,{persist:false});data.classes.forEach((c,job)=>c.skills.forEach((source,i)=>{const sk=CLASSES[job]?.skills?.[i];if(!sk)return;if(!sk[6]||typeof sk[6]!=='object'||Array.isArray(sk[6]))sk[6]={};sk[6].description=source.description||'';}));SUPPORT.forEach((list,job)=>list.forEach((sk,i)=>{sk.description=data.supportSkills?.[job]?.[i]?.description||'';}));replaceArray(SHOP,data.items.map(item=>{const copy={...item};copy.desc=copy.description||'';return copy;}));if(persist)localStorage.setItem(BALANCE_KEY,JSON.stringify(data));if(state)render();};
const UPDATE11_DEFAULT_BALANCE=JSON.parse(JSON.stringify(exportableBalance()));
resetBalanceJSON=function(){localStorage.removeItem(BALANCE_KEY);applyBalanceConfig(UPDATE11_DEFAULT_BALANCE,{persist:false});toast('已恢復 HTML 內建預設設定');};
unlockBalanceTools=function(){const input=$('balance-tools-password');if(!input||input.value!=='781206')return toast('密碼錯誤');$('modal').innerHTML=`<h2>測試設定 JSON</h2><p class="small">可匯出／匯入完整測試設定。<b>balance</b> 會實際改變全域戰鬥與詞條參數，<b>_reference</b> 是中文代碼對照且不參與計算。技能與商店道具的 description 是完全手寫說明。</p><div class="actions"><button onclick="exportBalanceJSON()">匯出測試設定</button><label class="button">匯入測試設定<input type="file" accept=".json" onchange="importBalanceJSON(event)" hidden></label><button onclick="resetBalanceJSON()">恢復預設設定</button><button onclick="closeModal()">關閉</button></div>`;};
// Final shop renderer: hand-written description and generated mechanics are separate.
shopView=function(){ensureMarket();const h=pageHero('shop');return heading('SUPPLIES / 全隊共用','商店')+pageSelector('shop')+`<section class="panel shared-shop-info"><b>道具使用對象：${esc(characterName(h))} · ${h.gold} 金幣</b>${uiHelp('補給說明','購買扣除帳號金幣，使用效果只施加到選取角色。附魔、抗性、增幅各保留一種；同類覆蓋，不同類可並存。附魔藥水依角色參戰的戰鬥秒數扣時；抗性與屬性增幅藥水依現實時間計時。')}<div class="actions">${ownerControls(`<button onclick="buyPotion()" ${h.gold<GS('quests.potion.buyCost',75)?'disabled':''}>治療藥水 +${Math.round(GS('quests.potion.buyQuantity',5))}／${Math.round(GS('quests.potion.buyCost',75))} 金幣</button><button onclick="potion()" ${h.potions<1?'disabled':''}>使用治療藥水（共用 ${h.potions}）</button>`,memberKey(h))}</div><p class="supply-countdown" data-job="${memberKey(h)}">${supplyStatus(h)||'目前無消耗品效果'}</p></section><div class="actions market-refresh"><span>素材商品 · 第 ${party.market.serial} 批</span><button onclick="refreshMarket()">刷新商店 · ${MARKET_REFRESH_COST} 金幣</button></div><div class="shared-shop-grid">${marketCards()}${SHOP.map(item=>`<article class="card"><h3>${esc(item.name)}</h3><p class="item-flavor"><b>說明：</b>${esc(item.description||item.desc||'')}</p><p class="item-detail small"><b>詳細：</b>${esc(supplyDetail(item))}</p><div class="row"><span>共用 ${h.consumables[item.id]||0} 瓶</span><span>${item.cost} 金幣</span></div><div class="actions">${ownerControls(`<button onclick="buySupply('${item.id}')" ${h.gold<item.cost?'disabled':''}>購買</button><button onclick="useSupply('${item.id}')" ${!h.consumables[item.id]?'disabled':''}>對${esc(characterName(h))}使用</button>`,memberKey(h))}</div></article>`).join('')}</div>`;};


// Update 12: gameplay values formerly fixed in HTML are now exported/imported under balanceSettings.

EmberwildProgression.applyDefaults(GAMEPLAY_SETTINGS_DEFAULTS);
GAMEPLAY_SETTINGS_DEFAULTS.maps={levelRanges:MAPS.map(m=>({min:m.min,max:m.max}))};

























let GAMEPLAY_SETTINGS=normalizeGameplaySettings();
globalThis.__EMBERWILD_GAMEPLAY_SETTINGS=GAMEPLAY_SETTINGS;
function applyGameplaySettingsSideEffects(){
  const g=GAMEPLAY_SETTINGS;
  BOARD_INTERVAL=Math.max(1000,g.quests.board.refreshMinutes*60000);
  MARKET_REFRESH_COST=Math.max(0,Math.round(g.quests.market.refreshCost));
  g.difficulty.modes.forEach((m,i)=>{if(!MODES[i])return;Object.assign(MODES[i],{hp:m.hp,atk:m.attack,def:m.defense,xp:m.reward,equip:[...m.equipmentChance],gem:[...m.gemChance],boss:m.bossGearChance,ore:m.ore,rare:m.legendaryGearChance});});
  g.maps.levelRanges.forEach((r,i)=>{if(MAPS[i]){MAPS[i].min=Math.max(1,Math.round(r.min));MAPS[i].max=Math.max(MAPS[i].min,Math.round(r.max));}});
  g.quests.side.forEach((q,i)=>{if(QUESTS[i])Object.assign(QUESTS[i],{n:Math.max(1,Math.round(q.required)),gold:Math.max(0,Math.round(q.gold)),ore:Math.max(0,Math.round(q.ore))});});
  for(const item of SHOP){if(item.type==='ward')item.desc='承受此屬性傷害減少 '+item.effectPercent+'%';if(item.type==='elementTonic')item.desc='此屬性傷害增加 '+item.effectPercent+'%';}
}
applyGameplaySettingsSideEffects();

const update12ExportableBalance=exportableBalance;
exportableBalance=function(){const data=update12ExportableBalance();data.balanceSettings=cloneGameplaySettings(GAMEPLAY_SETTINGS);data.notes=[...(data.notes||[]),'balanceSettings 為原先寫死在 HTML 的遊戲平衡數值；缺少欄位時使用 HTML 內建預設值。'];return data;};
const update12ApplyBalanceConfig=applyBalanceConfig;
applyBalanceConfig=function(input,{persist=true}={}){
  const copy=JSON.parse(JSON.stringify(input));const prevForms=globalThis.__EMBERWILD_VALIDATE_EQUIPMENT_FORMS;if(Array.isArray(copy.equipmentForms))globalThis.__EMBERWILD_VALIDATE_EQUIPMENT_FORMS=copy.equipmentForms;try{copy.balanceSettings=normalizeGameplaySettings(copy.balanceSettings);}finally{if(prevForms===undefined)delete globalThis.__EMBERWILD_VALIDATE_EQUIPMENT_FORMS;else globalThis.__EMBERWILD_VALIDATE_EQUIPMENT_FORMS=prevForms;}
  const result=update12ApplyBalanceConfig(copy,{persist:false});
  GAMEPLAY_SETTINGS=cloneGameplaySettings(copy.balanceSettings);globalThis.__EMBERWILD_GAMEPLAY_SETTINGS=GAMEPLAY_SETTINGS;applyGameplaySettingsSideEffects();
  if(persist)localStorage.setItem(BALANCE_KEY,JSON.stringify(exportableBalance()));
  if(state)render();return result;
};

/* Documents and the built-in tables from before v0.150 carry the old default skill levels; they convert once.
   A document already on character levels (balanceSettings.meta.characterLevelVersion) is left alone. */
const LEGACY_CORE_LEVELS=[1,4,7,11,15,20],LEGACY_CORE_LEVELS_NEXT=[1,3,5,7,15,20];
const LEGACY_SUPPORT_LEVELS=[1,7,15],LEGACY_SUPPORT_LEVELS_NEXT=[1,4,15];
function migrateLegacyRequiredLevelsDocument(doc){
  if(!doc||typeof doc!=='object'||doc.balanceSettings?.meta?.characterLevelVersion)return doc;
  for(const cls of doc.classes||[]){const list=cls?.skills||[];if(list.length>=6&&list.slice(0,6).every((sk,i)=>Number(sk?.requiredLevel)===LEGACY_CORE_LEVELS[i]))for(let i=0;i<6;i++)list[i].requiredLevel=LEGACY_CORE_LEVELS_NEXT[i];}
  for(const list of doc.supportSkills||[]){if(Array.isArray(list)&&list.length===3&&list.every((sk,i)=>Number(sk?.level)===LEGACY_SUPPORT_LEVELS[i]))for(let i=0;i<3;i++)list[i].level=LEGACY_SUPPORT_LEVELS_NEXT[i];}
  return doc;
}
function applyLegacyRequiredLevelBootstrap(){
  for(const cls of CLASSES){const list=cls.skills||[];if(list.length>=6&&list.slice(0,6).every((sk,i)=>Number(sk?.[2])===LEGACY_CORE_LEVELS[i]))for(let i=0;i<6;i++)list[i][2]=LEGACY_CORE_LEVELS_NEXT[i];}
  for(const list of SUPPORT){if(Array.isArray(list)&&list.length===3&&list.every((sk,i)=>Number(sk?.level)===LEGACY_SUPPORT_LEVELS[i]))for(let i=0;i<3;i++)list[i].level=LEGACY_SUPPORT_LEVELS_NEXT[i];}
}
applyLegacyRequiredLevelBootstrap();
const legacyLevelApplyBalanceBase=applyBalanceConfig;
applyBalanceConfig=function(input,options={}){const copy=migrateLegacyRequiredLevelsDocument(JSON.parse(JSON.stringify(input)));return legacyLevelApplyBalanceBase(copy,options);};

// Load persisted test balance before validating the player save.
// Late modules add metadata (for example equipment weaponType) that the early core
// validator does not know yet. Strip only those late metadata fields for the bootstrap
// pass; the original persisted balance is loaded again by the owning late module.
function prepareBalanceForBootstrap(input){
  const copy=JSON.parse(JSON.stringify(input));
  for(const slots of copy?.equipmentForms||[])for(const form of slots?.[0]||[])delete form.weaponType;
  // The reroll item is installed by a late equipment module, after this pass.
  if(Array.isArray(copy.items))copy.items=copy.items.filter(item=>item?.id!=='power_tier_reroll');
  return copy;
}
try{
  const savedBalance=balanceSourceText();
  // v0.264: an older stored document names the stat attackSpeedPct and holds combat.seconds.attackSpeed; convert both first.
  const migrateSpeedDoc=d=>{EmberwildActionSpeed.migrateDeep(d);const sec=d?.balanceSettings?.combat?.seconds;if(sec)EmberwildActionSpeed.migrateSecondsConfig(sec);return d;};
  if(savedBalance)applyBalanceConfig(prepareBalanceForBootstrap(migrateSpeedDoc(JSON.parse(savedBalance))),{persist:false});
}catch(e){console.warn('早期測試設定載入失敗，保留原資料並等待後續模組重試',e);}

try{
  const raw=localStorage.getItem(KEY);
  globalThis.__EMBERWILD_TEAM_BOOT_RAW=raw;
  globalThis.__EMBERWILD_BOOT_SAVE_RAW=raw;
  globalThis.__EMBERWILD_BOOT_SAVE_ERROR=null;
  // Published builds must wait until all late validators and skill modules are installed.
  // v0.264: gear, gem and token effects saved as attackSpeedPct (普攻速度) load as speedPct (速度).
  if(raw&&!globalThis.__EMBERWILD_BALANCE_SOURCE){loadParty(EmberwildActionSpeed.migrateDeep(JSON.parse(raw)));note('隊伍存檔已載入。');}
}catch(e){
  state=null;party=null;
  const message=String(e?.message||e);
  globalThis.__EMBERWILD_BOOT_SAVE_ERROR=message;
  const previewBuild=isPreviewBuild();
  if(previewBuild&&message.startsWith('裝備類型無效：')){
    globalThis.__EMBERWILD_DEFERRED_CUSTOM_FORM_SAVE=true;
    console.warn('存檔使用尚未載入的測試裝備類型，等待完整模組或測試 JSON 後重試',e);
  }else console.warn('存檔等待完整模組載入後重試：'+message);
}
render();window.emberwildBootComplete=true;timer=setInterval(()=>{if(!globalThis.__EMBERWILD_BALANCE_SOURCE||globalThis.__EMBERWILD_BALANCE_READY)tick();},50);setInterval(()=>{if(!globalThis.__EMBERWILD_BALANCE_SOURCE||globalThis.__EMBERWILD_BALANCE_READY)save();},5000);window.addEventListener('beforeunload',()=>{if(!globalThis.__EMBERWILD_BALANCE_SOURCE||globalThis.__EMBERWILD_BALANCE_READY)save();});

/* Unified equipment quality: equipment itself has no rarity; quality comes from highest affix rank. */
// v0.306 display tier: the colour and the rarity shown for a piece of gear come from its highest affix rarity
// (普通 white, 精良 green, 稀有 blue, 傳說 gold); gear without an affix is grey ('none', 無詞綴). Tokens keep their rarity.
// gearQualityRank stays the economy rank (sell price, salvage), which also counts BOSS gear as 稀有 or better.
function gearAffixTier(g){if(!g)return -1;if(globalThis.EmberwildTokens?.isToken?.(g))return Math.max(0,Math.min(3,Number(g.rar)||0));return Array.isArray(g.affix)&&g.affix.some(Boolean)?Math.max(...g.affix.filter(Boolean).map(a=>Math.max(0,Math.min(3,Number(a.rank)||0)))):-1;}
function gearTierKey(g){const t=gearAffixTier(g);return t<0?'none':String(t);}
function gearTierName(g){const t=gearAffixTier(g);return t<0?'無詞綴':AFFIX_RANK[t];}
function gearQualityRank(g){return Array.isArray(g.affix)&&g.affix.length?Math.max(...g.affix.map(a=>Math.max(0,Math.min(3,Number(a.rank)||0)))):0;}
// 傳說詞綴：強化 +10 以上為彩色，強化滿級（未達 +10）為金色。
equipmentNameClass=function(g){const rank=gearAffixTier(g),plus=g.plus||0;return rank===3&&plus>=10?'effect-rainbow':rank===3&&plus>=RULES.enhanceMax?'effect-quality-3 effect-max-gold':'effect-quality-'+gearTierKey(g);};
equipmentNameHTML=function(g){const rank=gearQualityRank(g);return `<span class="enhanced-name ${equipmentNameClass(g)}" title="附加能力：${gearTierName(g)}；強化 +${g.plus||0}">${esc(equipmentDisplayName(g))}</span>`;};

// Legacy rar is retained only for save compatibility. It no longer changes equipment power or presentation.

{
const previousFilters=filters||{};
const normalizedSlot=['all','0','1','2','3'].includes(String(previousFilters.slot))?String(previousFilters.slot):'all';
const normalizedJob=['all','0','1','2','3'].includes(String(previousFilters.job))?String(previousFilters.job):'all';
const normalizedEffectRank=['all','0','1','2','3'].includes(String(previousFilters.effectRank))?String(previousFilters.effectRank):'all';
const normalizedHideEquipped=previousFilters.hideEquipped===true;
filters={slot:normalizedSlot,job:normalizedJob,boss:'all',effectRank:normalizedEffectRank,hideEquipped:normalizedHideEquipped};
}
filteredGear=function(){const members=party?.members?.length?party.members:[state],equippedIds=filters.hideEquipped?new Set(members.flatMap(h=>Array.isArray(h.equipped)?h.equipped.filter(Boolean):[])):null;return state.bag.filter(g=>(typeof isPartnerEnlisted!=='function'||!gearWearer(g.id)||isPartnerEnlisted(gearWearer(g.id)))&&(filters.slot==='all'||g.slot===Number(filters.slot))&&(filters.job==='all'||gearWearableJobs(g).includes(Number(filters.job)))&&(filters.boss==='all'||(filters.boss==='boss')===(g.boss!==undefined))&&(filters.effectRank==='all'||gearQualityRank(g)===Number(filters.effectRank))&&(!equippedIds||!equippedIds.has(g.id))).sort((a,b)=>Number(!!gearWearer(b.id))-Number(!!gearWearer(a.id))||gearQualityRank(b)-gearQualityRank(a));};
gearFilters=function(){return `<div class="filters"><label>部位<select onchange="setFilter('slot',this.value)">${[['all','全部部位'],[0,'武器'],[1,'護甲'],[2,'副手'],[3,'飾品']].map(([v,n])=>`<option value="${v}" ${String(v)===String(filters.slot)?'selected':''}>${n}</option>`).join('')}</select></label><label>職業<select onchange="setFilter('job',this.value)">${[['all','全部職業'],...CLASSES.map((c,i)=>[i,c.name])].map(([v,n])=>`<option value="${v}" ${String(v)===String(filters.job)?'selected':''}>${n}</option>`).join('')}</select></label><label>BOSS裝<select onchange="setFilter('boss',this.value)">${[['all','全部'],['normal','非 BOSS 裝'],['boss','BOSS 專屬裝']].map(([v,n])=>`<option value="${v}" ${String(v)===String(filters.boss)?'selected':''}>${n}</option>`).join('')}</select></label><label>最高詞條<select onchange="setFilter('effectRank',this.value)">${[['all','全部'],...AFFIX_RANK.map((n,i)=>[i,n])].map(([v,n])=>`<option value="${v}" ${String(v)===String(filters.effectRank)?'selected':''}>${n}</option>`).join('')}</select></label></div>`;};

function qualityTag(g){return `${gearTierName(g)}${g.boss!==undefined?' · BOSS 專屬':''}`;}


forgeEquipmentOptions=function(selectedId){const worn=[],spare=[];for(const g of state.bag)(gearWearer(g.id)?worn:spare).push(g);worn.sort((a,b)=>gearWearer(a.id).job-gearWearer(b.id).job||a.slot-b.slot);const option=g=>{const wearer=gearWearer(g.id);return `<option value="${g.id}" ${g.id===selectedId?'selected':''}>${wearer?'【'+esc(characterName(wearer))+'穿戴】':'【'+gearWearableJobsText(g)+'】'} ${esc(equipmentDisplayName(g))} · ${AFFIX_RANK[gearQualityRank(g)]}${g.boss!==undefined?' · BOSS':''}</option>`;};return (worn.length?`<optgroup label="全隊已穿戴（${worn.length}）">${worn.map(option).join('')}</optgroup>`:'')+(spare.length?`<optgroup label="未穿戴（${spare.length}）">${spare.map(option).join('')}</optgroup>`:'');};

// Normalize old saves in memory: legacy equipment rarity no longer has gameplay meaning.
if(state?.bag)state.bag.forEach(g=>g.rar=0);
