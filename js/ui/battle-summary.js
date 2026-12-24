/* Read-only combat presentation. HP and membership always come from combat units.
   Only previous visual samples, DOM nodes and a finished encounter's references
   are retained here; none of these values are saved or used by combat. */
(()=>{
 'use strict';
 let owner=null,terminal=null,previous=new Map(),flashes=new Map(),detailCollapsed=false;
 let retainedSummary=null,retainedField=null,openingAction=null,serial=0,resyncing=false;
 const fallbackIds=new WeakMap();
 const monsterArtwork=new Map(),usedArtwork=new Set();let artworkOwner=null;
 const iconPool=[...new Set(['ghost','paw-print','sprout','skull','bot','flame','bug','bird','cat','dog','fish','rabbit','rat','snail','turtle','worm','squirrel',...(globalThis.__EMBERWILD_LUCIDE?.names||[])])];
 const key=e=>{if(e.id!=null)return String(e.id);if(!fallbackIds.has(e))fallbackIds.set(e,'visual-'+(++serial));return fallbackIds.get(e);};
 const finite=n=>Number.isFinite(Number(n))?Number(n):0;
 const NUMBER_FORMAT=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:1}),fmt=n=>NUMBER_FORMAT.format(n);
 function clear(){terminal=null;retainedField=null;previous.clear();flashes.clear();owner=party;openingAction=lastActionOrder.at(-1)||null;globalThis.EmberwildBattleEffects?.clear({keepFrame:true});}
 function finish(result){
  // Keep the actual array, including its final HP, even if result cleanup clears
  // the global foes binding. This is O(1), including during offline simulation.
  terminal={owner:party,units:foes,name:currentExplorationName(),result};
  globalThis.__EMBERWILD_COMPANION_BATTLE_XP?.(result);
  globalThis.__EMBERWILD_LEVEL_BATTLE_NOTE?.();
 }
 function snapshot(){return globalThis.EmberwildBattleConfiguration?EmberwildBattleConfiguration.combat(snapshotCore):snapshotCore();}
 function snapshotCore(){
  if(owner!==party)clear();
  const ended=terminal?.owner===party&&(!foes.length||terminal.units===foes)?terminal:null;
  const source=party?(ended?.units||foes):[];
  const action=lastActionOrder.at(-1),actingId=(!ended||ended.result==='victory')&&running&&!$('modal')?.open&&action!==openingAction?action?.id:null;
  const allies=party?heroes().map(h=>({id:heroKey(h),unit:h,hp:h.hp,max:stats(h).hp,alive:h.hp>0,acting:h.hp>0&&heroKey(h)===actingId})):[];
  const units=source.map(e=>{
   // maxhp is also the cap used by enemy healing, lifesteal and individual bars.
   const max=Math.max(0,finite(e.maxhp)),hp=Math.min(max,Math.max(0,finite(e.hp)));
   return {id:key(e),unit:e,hp,max,alive:hp>0,acting:hp>0&&key(e)===actingId};
  });
  const hp=units.reduce((n,e)=>n+e.hp,0),max=units.reduce((n,e)=>n+e.max,0);
  let name=ended?.name||currentExplorationName();
  const boss=source.find(e=>e.kind==='boss');if(boss&&!name.includes(boss.name))name+=' · '+boss.name;
  return {units,allies,hp,max,percent:max?hp/max*100:0,alive:units.filter(e=>e.alive).length,total:units.length,
   result:ended?.result||null,name};
 }
 function summaryHTML(){return `<section id="battleSummary" class="battle-summary" aria-label="即時戰鬥摘要"><div class="battle-summary-heading"><b data-summary-name></b><span data-summary-state></span></div><div id="journalEnemyIcons" class="battle-enemy-icons journal-enemy-icons" aria-label="戰報怪物圖示"></div><div class="battle-summary-hp"><b>敵方總血量</b><span data-summary-hp></span></div><div class="battle-summary-meter" role="progressbar" aria-label="敵方剩餘生命值" aria-valuemin="0" aria-valuemax="100"><span></span></div><div class="battle-summary-foot"><span data-summary-count></span><span data-summary-percent></span></div></section>`;}
 const baseMonsterName=e=>{const name=String(e.name||e.monsterId||'怪物');return e.kind==='elite'?name.replace(/^菁英[・·．\s]*/,''):name;};
 const MONSTER_PAINTINGS=new Set(['moss-slime','forest-wolf','lost-treant','ancient-warden','desert-viper','road-bandit','sand-vulture','ruin-golem']);
 function artwork(e){
  if(artworkOwner!==party){monsterArtwork.clear();usedArtwork.clear();artworkOwner=party;}
  if(globalThis.EmberwildAvatars?.style==='artwork'){const id=String(e.monsterId||''),boss=e.kind==='boss';
   if(MONSTER_PAINTINGS.has(id)){const file=id+(e.kind==='elite'&&!boss&&id!=='ancient-warden'&&id!=='ruin-golem'?'-elite':'');return `<img class="monster-img" src="data/art/monsters/${file}.webp?v=20261214-v0321" alt="" decoding="async" draggable="false" referrerpolicy="no-referrer" onerror="if(!this.dataset.r){this.dataset.r='1';this.src=this.src.split('?')[0]+'?v=20261214-v0321&r='+Date.now();}">`;}}
  const name=baseMonsterName(e);if(monsterArtwork.has(name))return monsterArtwork.get(name);
  let html=enemyArt(e);
  // Cache visual assignments only. Different names never share the same SVG;
  // elite variants share their base monster's artwork and receive a badge.
  if(!html||usedArtwork.has(html)){
   const preferred={beast:'paw-print',plant:'sprout',undead:'skull',construct:'bot',demon:'flame',spirit:'ghost'}[e.race]||'ghost';
   for(const glyph of [preferred,...iconPool]){
    const icons=globalThis.__EMBERWILD_SKILL_ICONS;if(!icons?.hasIcon('lucide:'+glyph))continue;
    html=icons.svgFor('lucide:'+glyph,[],{size:32});if(!usedArtwork.has(html))break;html='';
   }
  }
  html=html||__EMBERWILD_SKILL_ICONS.svgFor('lucide:ghost',[],{size:32});monsterArtwork.set(name,html);usedArtwork.add(html);return html;
 }
 const put=(root,selector,value)=>{const n=root.querySelector(selector);if(n&&n.textContent!==value)n.textContent=value;};
 function sample(s,animate){
  let event='';const next=new Map(),now=Date.now();
  for(const row of s.units){
   const before=previous.get(row.id);let effect='',label='';
   if(animate&&!s.result){
    if(!before&&previous.size){effect='joined';label='援軍加入';}
    else if(before){
     if(!before.alive&&row.alive){effect='revived';label='復活';}
     else if(before.alive&&!row.alive){effect='dead';label='已擊敗';}
     else if(row.hp>before.hp){effect='healed';label='+'+fmt(row.hp-before.hp)+' HP';}
     else if(row.hp<before.hp){effect='hit';}
    }
   }
   if(effect){flashes.set(row.id,{effect,label,until:now+800});if(effect!=='hit')event=effect==='joined'?'援軍加入':effect==='revived'?'敵方復活':effect==='healed'?'敵方治療':event;}
   if(flashes.get(row.id)?.until<=now)flashes.delete(row.id);
   next.set(row.id,{hp:row.hp,alive:row.alive});
  }
  for(const id of flashes.keys())if(!next.has(id))flashes.delete(id);
  previous=next;
  return event||([...flashes.values()].some(x=>x.effect==='joined')?'援軍加入':[...flashes.values()].some(x=>x.effect==='revived')?'敵方復活':[...flashes.values()].some(x=>x.effect==='healed')?'敵方治療':'');
 }
 function updateRoster(root,s,ally=false){
  const rows=ally?s.allies:s.units,attribute=ally?'heroId':'enemyId';
  const integrated=root.classList.contains('squad-allies')||root.classList.contains('squad-enemies');
  const nodes=new Map([...root.querySelectorAll(integrated?'.unit:not(.seconds-summon) > .battle-enemy-icon, .unit:not(.seconds-summon) > .seconds-face-main > .battle-enemy-icon':':scope > .battle-enemy-icon')].map(n=>[n.dataset[attribute],n]));
  const names=new Map();for(const row of rows)names.set(row.unit.name,(names.get(row.unit.name)||0)+1);
  const indices=new Map();
  rows.forEach((row,index)=>{
   const e=row.unit,num=(indices.get(e.name)||0)+1;indices.set(e.name,num);
   const name=ally?characterName(e):e.name+(names.get(e.name)>1?num:'');
   let node=nodes.get(row.id);
   if(!node){node=document.createElement('button');node.type='button';node.onclick=event=>{event?.stopPropagation();globalThis.EmberwildBattleSummary.showUnit(row.id,ally?'ally':'enemy');};node.dataset[attribute]=row.id;node.className='battle-enemy-icon'+(ally?' battle-ally-icon':'');node.innerHTML='<span class="enemy-icon-art"></span><small></small><span class="enemy-icon-event"></span><span class="enemy-icon-elite" aria-hidden="true">'+__EMBERWILD_SKILL_ICONS.svgFor('lucide:gem',[],{size:12})+'</span>';}
   const artKey=ally?EmberwildAvatars.resolvedId(e):[baseMonsterName(e),e.monsterId,e.kind,e.mat,e.element,e.icon,e.race,globalThis.EmberwildAvatars?.style].join('|');
   if(node.dataset.artKey!==artKey){node.querySelector('.enemy-icon-art').innerHTML=ally?EmberwildAvatars.control(e).replace(/^<(?:button|span)[^>]*>/,'<span class="battle-avatar-art" data-avatar-id="'+EmberwildAvatars.resolvedId(e)+'">').replace(/<\/(?:button|span)>$/,'</span>'):artwork(e);node.dataset.artKey=artKey;}
   const flash=ally?null:flashes.get(row.id),state=row.alive?(row.acting?'目前行動':'存活'):ally?'倒下':'已擊敗';
   node.classList.toggle('is-dead',!row.alive);node.classList.toggle('is-acting',row.acting);node.classList.toggle('is-boss',!ally&&e.kind==='boss');
   node.classList.toggle('is-elite',!ally&&e.kind==='elite');
   node.dataset.effect=flash?.effect||'';
   node.title=name+' · '+state+(ally?'':' · '+fmt(row.hp)+' / '+fmt(row.max)+' HP');node.setAttribute('aria-label',name+' · 查看戰鬥詳細資訊');
   put(node,'small',!ally&&names.get(e.name)>1?String(num):'');put(node,'.enemy-icon-event',flash?.label||(!row.alive?state:''));
   if(integrated){
    const card=[...root.querySelectorAll(':scope > .unit')].find(n=>n.dataset.combatId===row.id);
    if(card){const slot=card.querySelector(':scope > .seconds-face-main')||card;if(node.parentNode!==slot){const own=slot.querySelector(':scope > .battle-enemy-icon');if(own&&own!==node)own.replaceWith(node);else slot.prepend(node);}card.classList.toggle('fallen',!row.alive);card.classList.toggle('is-current',row.acting);}
   }else if(root.children[index]!==node)root.insertBefore(node,root.children[index]||null);
   nodes.delete(row.id);
  });
  for(const node of nodes.values())node.remove();
 }
 function sync({animate=true}={}){
  if(globalThis.__EMBERWILD_OFFLINE_SILENT||document.hidden)return;
  const summary=document.getElementById('battleSummary'),roster=document.getElementById('battleEnemyIcons'),allies=document.getElementById('battleAllyIcons'),journalIcons=document.getElementById('journalEnemyIcons');
  if(!party||!summary?.isConnected&&!roster?.isConnected&&!allies?.isConnected)return;
  const s=globalThis.EmberwildBattleEffects?.present(snapshot())||snapshot(),event=sample(s,animate);
  if(tab==='battle'&&!globalThis.EmberwildBattleEffects?.holdingEncounter&&foes.length){
   const expected=[...s.allies,...s.units].map(r=>r.id).sort().join('|'),actual=[...document.querySelectorAll('.squad-field :is(.squad-allies,.squad-enemies) > .unit[data-combat-id]')].map(n=>n.dataset.combatId).sort().join('|');
   // The input guard may defer a page redraw until the current click/scroll
   // finishes. It already queues that redraw; recursively requesting it here
   // would keep observing the previous page and overflow the stack.
   // One redraw per mismatch: if the drawn units still differ afterwards, a second render would only repeat it.
   if(actual!==expected){if(!resyncing&&!globalThis.isEmberwildUIInteracting?.()){resyncing=true;try{render();}finally{resyncing=false;}}return;}
  }
  const status=s.result==='victory'?'戰鬥勝利':s.result==='wipe'?'戰鬥失敗':!s.total?(running?'搜尋敵人':'尚未探索'):!running?'戰鬥暫停':$('modal')?.open?'視窗暫停':event||'戰鬥中';
  if(summary){
   put(summary,'[data-summary-name]',s.name);summary.querySelector('[data-summary-name]').title=s.name;put(summary,'[data-summary-state]',status);
   put(summary,'[data-summary-hp]',fmt(s.hp)+' / '+fmt(s.max));
   put(summary,'[data-summary-count]','存活怪物：'+s.alive+' / '+s.total);
   put(summary,'[data-summary-percent]',s.percent.toFixed(1).replace(/\.0$/,'')+'%');
   const meter=summary.querySelector('[role="progressbar"]'),fill=meter.querySelector('span');
   const width=s.percent+'%';if(fill.style.width!==width)fill.style.width=width;
   meter.setAttribute('aria-valuenow',String(s.percent));meter.setAttribute('aria-valuetext',fmt(s.hp)+' / '+fmt(s.max)+' HP');
   summary.dataset.result=s.result||'';
   // v0.283: the report column folds as a whole (收合戰報); the button that hid only the log is gone.
   summary.closest('.global-battle-journal')?.classList.remove('journal-details-collapsed');
  }
  if(roster)updateRoster(roster,s);
  if(allies)updateRoster(allies,s,true);
  if(journalIcons)updateRoster(journalIcons,s);
  globalThis.EmberwildBattleEffects?.sync(s);
 }
 // The inspector reads the exact combat unit, never a catalogue-only replacement.
 const pct=n=>fmt(finite(n)*100)+'%';
 const controlLabels={polymorph:'變形',freeze:'冰凍',frost:'結霜',rage:'狂暴',fear:'恐懼',tauntRage:'嘲諷狂暴'};
 const effectLabels={attack:'攻擊提升',power:'技能威力提升',guard:'傷害減免',fracture:'防禦降低',weaken:'攻擊降低',damageAmp:'承受傷害增加',critical:'暴擊率提升',regen:'持續恢復最大生命',slow:'速度降低',skillSlow:'速度降低',speedPct:'速度提升',haste:'速度提升',followup:'追打',poison:'中毒',blind:'致盲'};
 const PURE_STAT_BUFF_EFFECTS=new Set(['attack','power','guard','critical','speedPct','haste']);
 const PURE_STAT_DEBUFF_EFFECTS=new Set(['weaken','fracture','damageAmp','slow','skillSlow']);
 const NON_STAT_PASSIVE_KEYS=new Set(['regenPerSecond','restHpPct','smallPotionHealPct','lowHpFullHeal','killBonusGoldChance','killBonusMaterialChance']);
 const NON_STAT_CUSTOM_MODS=new Set(['damageSpread','taunt','polymorph','freeze','frost','fear']);
 function isPureStatStatus(entry){
  if(entry.sourceType==='effect'){return PURE_STAT_BUFF_EFFECTS.has(entry.effectKind)||PURE_STAT_DEBUFF_EFFECTS.has(entry.effectKind);}
  if(entry.sourceType==='passive'){const list=entry.passiveEffects||[];return list.length>0&&list.every(ef=>!NON_STAT_PASSIVE_KEYS.has(ef.key));}
  if(entry.sourceType==='custom'){const def=entry.definition;return !!def&&!(def.triggers?.length)&&(def.modifiers?.length>0)&&def.modifiers.every(m=>!NON_STAT_CUSTOM_MODS.has(m.kind));}
  if(entry.sourceType==='supply'){return entry.boostKind!=='imbue';}
  if(entry.sourceType==='timedBoost'){return true;}
  return false;
 }
 function specialStatusMeta(entry){
  if(entry.sourceType==='control'){
   const map={polymorph:{icon:'rabbit',tone:'control'},freeze:{icon:'snowflake',tone:'freeze'},frost:{icon:'thermometer-snowflake',tone:'freeze'},fear:{icon:'ghost',tone:'control'},tauntRage:{icon:'megaphone',tone:'taunt'},rage:{icon:'flame',tone:'rage'}};
   const kind=entry.controlKind==='rage'&&entry.taunted?'tauntRage':entry.controlKind,m=map[kind]||{icon:'shield-alert',tone:'control'};
   return {key:'control:'+kind,icon:m.icon,tone:m.tone,title:entry.name};
  }
  if(entry.sourceType==='effect'){
   if(entry.effectKind==='regen')return {key:'effect:regen',icon:'heart-pulse',tone:'regen',title:entry.name||'持續恢復'};
   if(entry.effectKind==='skillTaunt')return {key:'effect:taunt',icon:'megaphone',tone:'taunt',title:entry.name||'嘲諷'};
   if(entry.effectKind==='followup')return {key:'effect:followup',icon:'flame',tone:'followup',title:entry.name||'追打'};
   if(entry.effectKind==='poison')return {key:'effect:poison',icon:'skull',tone:'special-debuff',title:entry.name||'中毒'};
   if(entry.effectKind==='blind')return {key:'effect:blind',icon:'eye-off',tone:'control',title:entry.name||'致盲'};
   return {key:'effect:'+entry.effectKind,icon:'sparkles',tone:entry.polarity==='debuff'?'special-debuff':'special-buff',title:entry.name};
  }
  if(entry.sourceType==='supply'&&entry.boostKind==='imbue'){
   return {key:'supply:imbue',icon:'zap',tone:'special-buff',title:entry.name||'元素附魔'};
  }
  if(entry.sourceType==='passive'){
   const hasRegen=(entry.passiveEffects||[]).some(ef=>ef.key==='regenPerSecond');
   const hasPickpocket=(entry.passiveEffects||[]).some(ef=>ef.key==='killBonusGoldChance'||ef.key==='killBonusMaterialChance');
   return {key:'passive:'+(entry.passiveId||entry.name),icon:hasRegen?'heart-pulse':hasPickpocket?'coins':'sparkles',tone:hasRegen?'regen':'special-buff',title:entry.name};
  }
  if(entry.sourceType==='custom'){
   const def=entry.definition,sid=entry.statusId||entry.name;
   if(sid==='pain-spread'||def?.modifiers?.some(m=>m.kind==='damageSpread'))return {key:'custom:'+sid,icon:'share-2',tone:'special-buff',title:entry.name};
   if(sid==='holy-prison-mark')return {key:'custom:'+sid,icon:'sun',tone:'special-debuff',title:entry.name};
   const hasDmg=def?.triggers?.some(tr=>tr.effect==='damage');
   const hasHeal=def?.triggers?.some(tr=>tr.effect==='heal');
   return {key:'custom:'+sid,icon:hasDmg?'flame':hasHeal?'heart-pulse':entry.polarity==='debuff'?'shield-alert':'sparkles',tone:entry.polarity==='debuff'?'special-debuff':'special-buff',title:entry.name};
  }
  return {key:'other:'+entry.name,icon:entry.polarity==='debuff'?'shield-alert':'sparkles',tone:entry.polarity==='debuff'?'special-debuff':'special-buff',title:entry.name};
 }
 // v0.354: the icons are checked 20 times a second for every unit, so this reads only the unit's statuses and shield.
 // Going through inspect() worked out every combat stat and skill text of the whole field for each icon row.
 function statusUnit(id,side){
  const read=()=>{
   const ally=side==='ally',ended=terminal?.owner===party&&(!foes.length||terminal.units===foes)?terminal:null;
   const unit=!party?null:ally?heroes().find(h=>heroKey(h)===String(id)):(ended?.units||foes).find(e=>key(e)===String(id));
   return unit&&finite(unit.hp)>0?{shield:Math.max(0,finite(unit.shield)),statuses:statusList({id:String(id),unit},ally)}:null;
  };
  return globalThis.EmberwildBattleConfiguration?EmberwildBattleConfiguration.combat(read):read();
 }
 function statusGroups(id,side){
  const d=statusUnit(id,side);if(!d)return [];
  const statBuffs=[],statDebuffs=[],specials=new Map();
  for(const entry of d.statuses||[]){
   if(isPureStatStatus(entry)){
    if(entry.polarity==='debuff')statDebuffs.push(entry);
    else statBuffs.push(entry);
    continue;
   }
   const meta=specialStatusMeta(entry);
   if(!specials.has(meta.key))specials.set(meta.key,{...meta,polarity:entry.polarity||'neutral',items:[]});
   specials.get(meta.key).items.push(entry);
  }
  const out=[];
  if(statBuffs.length)out.push({key:'stat-buff',icon:'arrow-up',tone:'stat-buff',title:'數值增益',polarity:'buff',items:statBuffs});
  if(statDebuffs.length)out.push({key:'stat-debuff',icon:'arrow-down',tone:'stat-debuff',title:'數值減益',polarity:'debuff',items:statDebuffs});
  if(d.shield>0){
   out.push({key:'shield',icon:'shield',tone:'shield',title:'護盾',polarity:'shield',items:[{
    name:'護盾',polarity:'shield',
    detail:'剩餘護盾 '+fmt(d.shield)+' 點 · 可抵擋所有來源傷害；新獲得護盾時保留較高值。',
    time:'持續至護盾耗盡或遭遇結束',remaining:null
   }]});
  }
  for(const g of specials.values()){const acts=g.items.map(e=>e.actions).filter(Number.isFinite);if(acts.length)g.actions=Math.max(0,Math.min(...acts));else{const secs=g.items.filter(e=>e.clockType!=='wall'&&Number.isFinite(e.remaining)).map(e=>e.remaining);if(secs.length)g.seconds=Math.max(1,Math.ceil(Math.min(...secs)));}out.push(g);}
  return out;
 }
 function formatStatusDuration(entry){
  if(entry.time)return entry.time;
  if(entry.remaining===null||entry.remaining===undefined)return '持續至解除／戰鬥結束';
  const sec=Math.max(0,Number(entry.remaining)||0);
  if(entry.clockType==='wall'){
   const n=Math.ceil(sec),h=Math.floor(n/3600),m=Math.floor(n/60)%60,s=n%60;
   return '剩餘 '+(h>0?String(h).padStart(2,'0')+':':'')+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
  }
  return '剩餘 '+fmt(sec)+' 秒';
 }
 function showStatus(id,side,groupKey){
  const d=globalThis.EmberwildBattleSummary.inspect(id,side);if(!d)return false;
  const groups=statusGroups(id,side),group=groups.find(g=>g.key===groupKey)||groups[0];if(!group)return false;
  const icons=globalThis.__EMBERWILD_SKILL_ICONS;
  const glyph=icons?.hasIcon?.('lucide:'+group.icon)?icons.svgFor('lucide:'+group.icon,[],{size:20}):'';
  const polarityText={buff:'增益',debuff:'減益',shield:'防護',neutral:'狀態'};
  const sideLabel=d.side==='ally'?'我方':'敵方';
  const countSuffix=group.items.length>1?'（'+group.items.length+' 項）':'';
  const modal=$('modal');
  modal.classList.remove('battle-unit-dialog');
  modal.classList.add('battle-status-dialog');
  modal.innerHTML=`<div class="battle-status-detail"><div class="battle-status-detail-head"><span class="battle-status-detail-icon tone-${esc(group.tone)}" aria-hidden="true">${glyph}</span><div><h2>${esc(group.title)}${countSuffix}</h2><p class="small">${esc(d.name)} · ${esc(sideLabel)}${d.kind?' · '+esc(d.kind):''}</p></div><button type="button" class="dialog-close" onclick="closeModal()">關閉</button></div><div class="battle-status-detail-list">${group.items.map(e=>`<article class="battle-status-detail-item" data-polarity="${esc(e.polarity||'neutral')}"><div class="battle-status-detail-row"><b>${esc(e.name)}</b><span>${esc(polarityText[e.polarity]||'狀態')}</span></div>${e.detail?`<p>${esc(e.detail)}</p>`:''}<small>${esc(formatStatusDuration(e))}${e.clock?' · '+esc(e.clock):''}${e.uses!=null?' · 剩餘 '+e.uses+' 次':''}${e.source?' · 來源：'+esc(e.source):''}</small></article>`).join('')}</div><p class="small">開啟詳情時戰鬥暫停。</p><div class="actions"><button type="button" onclick="EmberwildBattleSummary.showUnit('${esc(d.id)}','${esc(d.side)}')">查看完整單位資訊</button></div></div>`;
  if(!modal.open)modal.showModal();
  return true;
 }
 // The statuses shown on one unit. inspect() adds its stats and skill texts; the status icons need only this list.
 function statusList(row,ally){
  const u=row.unit,statuses=[];
  for(const h of heroes())for(const sk of globalThis.__EMBERWILD_COMPANION_TEST_API?.passivesFor(h)||[])if(ally?(sk.target==='self'&&h===u||sk.target==='allies'&&h.hp>0):sk.target==='enemies'&&h.hp>0&&u.hp>0){
   statuses.push({name:sk.name,polarity:sk.kind==='debuff'?'debuff':'buff',detail:(sk.effects||[]).map(EmberwildPassives.effectText).join(' · '),time:'常駐被動',source:characterName(h),sourceType:'passive',passiveId:sk.id,passiveEffects:sk.effects||[]});
  }
  for(const e of effects)if(e.target===row.id&&e.until>partyClock){
   const taunt=e.kind==='skillTaunt',source=party.members.find(h=>memberKey(h)===(e.sourceKey??e.source)),target=taunt?party.members.find(h=>String(memberKey(h))===String(e.value)):null;
   const valText=e.kind==='speedPct'||e.kind==='haste'?fmt(e.value)+'%'+(e.stacks>1?'（'+e.stacks+' 層）':''):pct(e.value);
   const detail=taunt?'優先攻擊 '+(target?characterName(target):String(e.value))
    :e.kind==='poison'?(e.maxHpPct>0?'每秒造成 '+fmt(e.maxHpPct*100)+'% 最大生命真實傷害'+(Number.isFinite(e.maxDamage)?'（上限 '+fmt(e.maxDamage)+' 點）':'')+'，不受防禦與減免影響':'每秒造成 '+fmt(e.flatDamage||e.value)+' 點真實傷害，不受防禦與減免影響')
    :e.kind==='blind'?'下次普通攻擊不造成傷害，生效後移除'
    :(effectLabels[e.kind]||e.kind)+' '+valText;
   statuses.push({name:e.name||effectLabels[e.kind]||e.kind,polarity:['weaken','fracture','damageAmp','skillTaunt','slow','skillSlow','followup','poison','blind'].includes(e.kind)?'debuff':'buff',detail,remaining:Number.isFinite(e.actionsLeft)?null:Math.max(0,e.until-partyClock),time:Number.isFinite(e.actionsLeft)?(e.kind==='blind'?'剩 '+e.actionsLeft+' 次普攻':'剩 '+e.actionsLeft+' 次行動'):null,actions:Number.isFinite(e.actionsLeft)?e.actionsLeft:undefined,source:source?characterName(source):(e.sourceName||''),sourceType:'effect',effectKind:e.kind});
  }
  for(const e of globalThis.EmberwildStatusCombatState?.pack().active||[])if(e.targetKey===row.id&&e.expiresClock>partyClock&&(e.remainingUses==null||e.remainingUses>0)){
   const api=globalThis.__EMBERWILD_STATUS_TEST_API;
   statuses.push({name:e.name,polarity:api.polarity(e.definition),detail:api.tooltip(e.definition),remaining:e.definition.permanent?null:api.remainingTurns(e),time:e.definition.permanent?'永久':null,uses:e.remainingUses,source:e.sourceName,sourceType:'custom',statusId:e.statusId,definition:e.definition});
  }
  if(!ally)for(const [kind,c] of Object.entries(globalThis.EmberwildControlState?.states?.[u.id]||{}))if(c&&(c.turns===undefined||c.turns>0)){
   const bits=[];if(c.shield!==undefined)bits.push('變形護盾 '+fmt(c.shield));if(c.slowPct!==undefined)bits.push('速度降低 '+pct(c.slowPct));if(c.damageReduction!==undefined)bits.push('傷害降低 '+pct(c.damageReduction));if(c.skipChance!==undefined)bits.push('無法行動機率 '+pct(c.skipChance));if(c.basicAttackBonus!==undefined)bits.push('普攻加成 '+pct(c.basicAttackBonus));
   const taunted=kind==='rage'&&Number.isInteger(c.tauntHeroJob),byActions=taunted||kind==='polymorph';
   const T=globalThis.EmberwildControlText,full=kind==='frost'&&T?T.frost(c.slowPct):kind==='freeze'&&T?T.freeze():'';
   statuses.push({name:taunted?controlLabels.tauntRage:controlLabels[kind]||kind,polarity:kind==='rage'?'buff':'debuff',detail:full||bits.join(' · '),remaining:byActions?null:Number.isFinite(c.secondsUntil)?Math.max(0,c.secondsUntil-partyClock):c.turns??null,time:byActions?'剩 '+c.turns+' 次行動':null,actions:byActions?c.turns:undefined,sourceType:'control',controlKind:kind,taunted});
  }
  if(ally)for(const kind of ['imbue','ward','elementTonic'])for(const b of (EmberwildTimedBoosts.ELEMENTAL_TYPES.includes(kind)?EmberwildTimedBoosts.buffRows(u[kind]):u[kind]?[u[kind]]:[])){
   if(EmberwildTimedBoosts.ELEMENTAL_TYPES.includes(kind)?!(b.enabled&&EmberwildTimedBoosts.remainingMs(b)>0):!(b.remainingTurns>0))continue;
   const d=supplyBuffDetails(b,kind);statuses.push({name:d.name,polarity:'buff',detail:d.detail,time:d.time,clock:d.clock,clockType:kind==='imbue'?'battle':'wall',remaining:kind==='imbue'?b.remainingTurns:EmberwildTimedBoosts.remainingMs(b)/1000,sourceType:'supply',boostKind:kind});
  }
  // Party-wide timed boosts apply to every active member; show their real remaining time.
  if(ally&&heroes().includes(u))for(const b of globalThis.EmberwildTimedBoosts?.active(party)||[])statuses.push({name:b.name,polarity:'buff',detail:(EmberwildTimedBoosts.LABELS[b.boostType]||b.boostType)+'＋'+b.bonusPercent+'% · 全隊',clock:'現實時間',clockType:'wall',remaining:EmberwildTimedBoosts.remainingMs(b)/1000,source:'全隊',sourceType:'timedBoost',boostKind:b.boostType});
  return statuses;
 }
 function inspect(id,side){
  const s=snapshot(),ally=side==='ally',rows=ally?s.allies:s.units,row=rows.find(x=>x.id===String(id));if(!row)return null;
  const u=row.unit,v=ally?battleStats(u):enemyBattleStats({...u}),skills=[],statuses=[];
  if(ally){
   const S=globalThis.__EMBERWILD_SKILLS;
   for(const sk of S.system().definitions){
    if(sk.type==='passive'||!S.learned(u,sk))continue;
    const a=EmberwildSkillSystem.adapterFor(sk,u.job),configured=(sk.type==='support'?u.supportSlots:sk.type==='proc'?u.procSlots:u.active)?.includes(sk.id),box=sk.type==='support'?supportCooldowns:actorCooldowns;
    skills.push({id:sk.id,name:sk.name,type:sk.type,configured,remaining:sk.type==='proc'?0:cooldownLeft(box,memberKey(u)+':'+sk.id),detail:withHero(u,()=>sk.description||(a.kind==='support'?supportSkillDetail(u.job,a.index,u):coreSkillDetail(u.job,sk.id,u))),cooldown:sk.type==='proc'?0:sk.type==='support'?supportSkillCooldown(u,a.index):skillCooldown(sk.id,u)});
   }
   for(const sk of globalThis.__EMBERWILD_COMPANION_TEST_API?.passivesFor(u)||[])skills.push({id:sk.id,name:sk.name,type:'passive',configured:true,remaining:0,cooldown:0,detail:[sk.description,...(sk.effects||[]).map(EmberwildPassives.effectText)].filter(Boolean).join(' · ')});
  }else{
   const assignment=GAMEPLAY_SETTINGS.monsters.catalog.find(m=>m.id===u.monsterId)?.skillAssignments||[],box=globalThis.EmberwildEnemyCombatState?.pack()?.[u.id]||{};
   for(const a of assignment){
    const sk=sharedSkillById(a.skillId);if(!sk)continue;
    const configured=sk.meta?.partnerId==null&&u.lv>=(sk.requiredLevel||0)+1&&sharedSkillScopeAllowsEnemy(sk.usageScope,u.kind);
    skills.push({id:sk.id,name:sk.name,type:sk.activation,configured,remaining:cooldownLeft(box,sk.id),cooldown:sk.cooldown,detail:sk.meta.description||`${ELEMENTS[sk.element]||sk.element}屬性 · 倍率 ${pct(sk.power)} · 最多 ${sk.maxTargets} 目標`});
   }
   const trait=globalThis.EmberwildMonsterTraits?.[u.monsterId];
   if(trait)skills.push({id:trait.id,name:trait.title,type:'passive',configured:true,remaining:0,cooldown:0,detail:trait.summary});
  }
  statuses.push(...statusList(row,ally));
  const controls=globalThis.EmberwildControlState?.states?.[u.id]||{},max=ally?v.hp:row.max,hp=Math.max(0,Math.min(max,finite(u.hp)));
  const same=rows.filter(x=>x.unit.name===u.name),name=ally?characterName(u):u.name+(same.length>1?same.indexOf(row)+1:'');
  return {id:row.id,side:ally?'ally':'enemy',name,level:u.lv,kind:ally?(u.companionId===undefined?'主角':'夥伴'):({normal:'普通怪物',elite:'菁英怪物',boss:'BOSS',final:'最終 BOSS'}[u.kind]||'怪物'),alive:hp>0,hp,max,shield:Math.max(0,finite(u.shield)),controlShield:Math.max(0,finite(controls.polymorph?.shield)),element:ally?weaponElement(u):u.element,race:ally?null:u.race,stats:{...v},skills,statuses};
 }
 function showUnit(id,side){
  const d=globalThis.EmberwildBattleSummary.inspect(id,side);if(!d)return false;
  // v0.196: allies show attack speed percent with the resulting interval and frequency; enemies keep their speed.
  const ally=d.side==='ally',statNames={atk:'攻擊力',def:'防禦力',...(ally?{}:{speed:'速度'}),crit:'暴擊率',critDamage:'暴擊傷害',pierce:'防禦穿透',defenseIgnore:'防禦無視',lifesteal:'生命竊取',evasion:'閃避率',elementBonus:'全屬性增傷',bossDamage:'BOSS 增傷'},ratios=new Set(['crit','critDamage','defenseIgnore','lifesteal','evasion','elementBonus','bossDamage']);
  const statRows=Object.entries(statNames).map(([k,n])=>[n,ratios.has(k)?pct(d.stats[k]):fmt(finite(d.stats[k]))]);
  if(ally){const h=party?.members.find(x=>heroKey(x)===d.id);if(h&&typeof heroSpeedSummary==='function'){const a=heroSpeedSummary(h);statRows.splice(2,0,['速度',EmberwildActionSpeed.formatPct(a.bonusPct)],['行動間隔',a.intervalSeconds.toFixed(3)+' 秒'],['行動頻率',a.actionsPerSecond.toFixed(3)+' 次／秒'],['最小行動間隔',a.minIntervalSeconds.toFixed(3)+' 秒']);}}
  for(const [k,label,names] of [['elementDamage','屬性增傷',ELEMENTS],['resist','屬性抗性',ELEMENTS],['raceDamage','種族增傷',RACES]])for(const [target,value] of Object.entries(d.stats[k]||{}))statRows.push([(names[target]||target)+' · '+label,pct(value)]);
  const labels={active:'主動',proc:'普攻觸發',support:'主動',passive:'被動'},polarity={buff:'增益',debuff:'減益',neutral:'狀態'};
  const modal=$('modal');modal.classList.remove('battle-status-dialog');modal.classList.add('battle-unit-dialog');
  modal.innerHTML=`<div class="battle-unit-inspector">${dialogHead(`${esc(d.name)} · 戰鬥詳細資訊`)}<p>${esc(d.kind)} · ${d.alive?'存活':'已倒下／擊敗'} · ${esc(ELEMENTS[d.element]||d.element||'無')}屬性${d.race?' · '+esc(RACES[d.race]||d.race):''}</p><p class="battle-unit-vitals"><b>生命 ${fmt(d.hp)} / ${fmt(d.max)}</b><span>護盾 ${fmt(d.shield)}</span>${d.controlShield?'<span>變形護盾 '+fmt(d.controlShield)+'</span>':''}</p><h3>目前戰鬥能力</h3><dl class="battle-unit-stat-grid">${statRows.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl><h3>持有技能與冷卻</h3><div class="battle-unit-skill-list">${d.skills.map(sk=>`<article><b>${esc(sk.name)}</b><span>${labels[sk.type]||esc(sk.type)} · ${!sk.configured?'未配置／不符合使用條件 · ':''}${sk.type==='proc'?'普攻時判定觸發':sk.type==='passive'?'持續生效':sk.remaining>0?'剩餘冷卻 '+sk.remaining+' 個自身回合':'就緒'}${sk.cooldown?' · 冷卻 '+sk.cooldown+' 回合':''}</span><p>${esc(sk.detail)}</p></article>`).join('')||'<p>未持有技能，使用普通攻擊。</p>'}</div><h3>目前增益與減益</h3><div class="battle-unit-status-list">${d.statuses.map(e=>`<article data-polarity="${esc(e.polarity)}"><b>${esc(e.name)} · ${polarity[e.polarity]||'狀態'}</b><p>${esc(e.detail)}</p><small>${esc(e.time|| (e.remaining===null?'持續至解除／戰鬥結束':'剩餘 '+fmt(e.remaining)+' 戰鬥回合'))}${e.clock?' · '+esc(e.clock):''}${e.uses!=null?' · 剩餘 '+e.uses+' 次':''}${e.source?' · 來源：'+esc(e.source):''}</small></article>`).join('')||'<p>目前無增益或減益。</p>'}</div><p class="small">開啟視窗時戰鬥暫停。冷卻依該單位自身回合計算，增減益依各自標示的時間計算。</p></div>`;
  if(!modal.open)modal.showModal();return true;
 }
 function toggleDetails(){return false;}/* v0.283: removed; the whole report column folds instead */
 globalThis.EmberwildBattleSummary={snapshot,sync,finish,toggleDetails,inspect,showUnit,statusGroups,showStatus,artwork,key};
 const journalBase=sharedBattleJournal;
 sharedBattleJournal=function(){const html=journalBase(),at=html.indexOf('<div class="journal-resizer"'),end=html.lastIndexOf('</section>');if(at>=0)return html.slice(0,at)+summaryHTML()+html.slice(at);return end>=0?html.slice(0,end)+summaryHTML()+html.slice(end):html;};
 EmberwildSteps.wrap('battleView','battle-summary',battleBase=>function(){
  const s=snapshot();
  let html=battleBase().replace('<section class="squad-enemies">','<section id="battleEnemyIcons" class="squad-enemies" aria-label="參戰怪物圖示">')
   .replace('<section class="squad-allies">','<section id="battleAllyIcons" class="squad-allies" aria-label="出戰隊員圖示">')
   .replace(/<button\b[^>]*class="character-avatar-control[^\"]*"[\s\S]*?<\/button>/g,'');
  if(s.result&&!foes.length)html=html.replace(/<p class="empty">尚無遭遇[\s\S]*?<\/p>/,
   `<p class="empty">${s.result==='victory'?'戰鬥勝利':'戰鬥失敗'}<br>本場怪物狀態保留至下一場遭遇。</p>`);
  return html;
 });
 const beginBase=beginBattleStatistics;
 beginBattleStatistics=function(...args){clear();return beginBase(...args);};
 const clearAround=base=>function(...args){clear();const out=base.apply(this,args);clear();return out;};
 for(const name of ['resetEncounter','resetSession'])globalThis[name]=clearAround(globalThis[name]);
 EmberwildSteps.wrap('loadParty','battle-summary',clearAround);
 // Moves the old cards' portraits and running effect nodes into a freshly built field.
 function adoptField(oldField,freshField){
  if(!freshField||!oldField)return;
  if(globalThis.EmberwildBattleEffects?.holdingEncounter||terminal?.owner===party&&!foes.length&&terminal.units.length){if(freshField!==oldField)freshField.replaceWith(oldField);return;}
  const cards=new Map([...oldField.querySelectorAll('.unit[data-combat-id]')].map(n=>[n.dataset.combatId,n]));
  for(const fresh of freshField.querySelectorAll('.unit[data-combat-id]')){
   const old=cards.get(fresh.dataset.combatId);if(!old||old===fresh)continue;
   // Keep the exact portrait and running effect nodes through full screen redraws.
   // Stacked cards hold the portrait inside their first face; flat cards hold it directly.
   const slots=':scope > .battle-enemy-icon, :scope > .seconds-face-main > .battle-enemy-icon',portrait=old.querySelector(slots);
   if(portrait){const replaced=fresh.querySelector(slots);if(replaced)replaced.replaceWith(portrait);else fresh.prepend(portrait);}
   for(const child of [...old.children])if(!child.matches('.battle-fx,.battle-number-layer'))child.remove();
   old.append(...fresh.children);
   // Copy the raw style attribute: it carries the card color (--vs-card). Re-serializing through
   // style.cssText can drop custom properties, which turns the card back to the fallback gray.
   for(const a of [...fresh.attributes])old.setAttribute(a.name,a.value);if(!fresh.hasAttribute('style'))old.removeAttribute('style');fresh.replaceWith(old);
  }
 }
 // v0.354: updates the drawn field in place when it still shows the same units. Replacing every card made the browser
 // work out the styles of the whole field again on each action, right while the damage numbers were moving.
 // The portraits and the running effects belong to the effect code and are left alone, as in adoptField().
 const EFFECT_NODES='.battle-fx,.battle-number-layer,.seconds-cast-pop',KEPT_NODES='.unit[data-combat-id] .battle-enemy-icon';
 const unitIds=field=>[...field.querySelectorAll('.unit')].map(n=>n.dataset.combatId||'summon:'+n.dataset.summonId).join('|');
 function patchNode(old,fresh){
  if(old.nodeType!==1){if(old.nodeValue!==fresh.nodeValue)old.nodeValue=fresh.nodeValue;return;}
  if(old.matches(KEPT_NODES))return;
  for(const a of [...fresh.attributes])if(old.getAttribute(a.name)!==a.value)old.setAttribute(a.name,a.value);
  for(const a of [...old.attributes])if(!a.name.startsWith('data-')&&!fresh.hasAttribute(a.name))old.removeAttribute(a.name);
  const now=[...old.childNodes].filter(n=>n.nodeType!==1||!n.matches(EFFECT_NODES)),next=[...fresh.childNodes];
  if(now.length===next.length&&now.every((n,i)=>n.nodeName===next[i].nodeName)){now.forEach((n,i)=>patchNode(n,next[i]));return;}
  const effectNodes=[...old.childNodes].filter(n=>!now.includes(n));old.replaceChildren(...next,...effectNodes);
 }
 function patchField(oldField,freshField){
  if(globalThis.EmberwildBattleEffects?.holdingEncounter||terminal?.owner===party&&!foes.length&&terminal.units.length)return true;
  if(unitIds(oldField)!==unitIds(freshField))return false;
  patchNode(oldField,freshField);return true;
 }
 // Splits the battle page into its field and everything else. The field markup ends at its matching </div>.
 function splitBattleView(html){
  const start=html.indexOf('<div class="squad-field');if(start<0)return null;
  const tags=/<\/?div\b[^>]*>/g;tags.lastIndex=start;let depth=0,match;
  while((match=tags.exec(html))){depth+=match[0].startsWith('</')?-1:1;if(!depth)return {field:html.slice(start,tags.lastIndex),rest:html.slice(0,start)+'\u0000'+html.slice(tags.lastIndex)};}
  return null;
 }
 // The battle page outside the field, as of the last full render or stage refresh.
 let stageRest=null;
 // The heading's battle clock changes with every action; it is compared without its time and written in place.
 const HEADING_CLOCK=/(<div class="heading">[\s\S]*?<span class="tag">)[^<]*<\/span>/;
 // v0.354: gold, experience and the hunting bonus change with every defeated monster, which used to redraw the whole app
 // on each kill. They are written in place too; a level up and everything else a reward changes still redraw the page,
 // at the latest when the encounter ends.
 const LIVE_PARTS=[[/<div class="seconds-battle-title">[\s\S]*?<\/span><\/div><\/div>/,'.seconds-battle-title'],[/<div class="player-exp-bar"[\s\S]*?<\/span><\/div>/,'.player-exp-bar']];
 const STAGE_PACING=/<div class="drop-pacing-status"[^>]*>[\s\S]*?<\/div>/,LEVEL=/人物等級 Lv\.\d+/;
 const liveParts=rest=>LIVE_PARTS.map(([part])=>rest.match(part)?.[0]||'');
 const stageStatic=rest=>LIVE_PARTS.reduce((html,[part])=>html.replace(part,m=>m.match(LEVEL)?.[0]||''),rest.replace(HEADING_CLOCK,'$1').replace(STAGE_PACING,''));
 let stageLive=[];
 const stageKey=()=>{try{const rest=tab==='battle'&&party?splitBattleView(battleView()).rest:null;stageLive=rest===null?[]:liveParts(rest);return rest===null?null:stageStatic(rest);}catch{return null;}};
 function patchLiveParts(parts){
  let changed=false;
  parts.forEach((html,i)=>{
   if(!html||html===stageLive[i])return;
   const node=document.querySelector('#app>.layout>main:not(.side-dock) '+LIVE_PARTS[i][1]);if(!node)return;
   const box=document.createElement('template');box.innerHTML=html;node.replaceWith(box.content);changed=true;
  });
  stageLive=parts;
  if(changed){globalThis.refreshDropPacingStatus?.();globalThis.refreshSideDock?.();}
 }
 EmberwildSteps.wrap('render','battle-summary',renderBase=>function(...args){
  if(globalThis.__EMBERWILD_OFFLINE_SILENT)return renderBase(...args);
  retainedSummary=document.getElementById('battleSummary')||retainedSummary;
  const oldField=document.querySelector('.squad-field')||retainedField;
  const out=renderBase(...args);
  for(const [id,old] of [['battleSummary',retainedSummary]]){
   const fresh=document.getElementById(id);if(fresh&&old&&fresh!==old)fresh.replaceWith(old);
  }
  adoptField(oldField,document.querySelector('.squad-field'));
  retainedField=document.querySelector('.squad-field')||retainedField;
  stageRest=document.querySelector('#app .squad-field')?stageKey():null;
  sync();return out;
 });
 // v0.296: an action that only changes the battlefield replaces the field and the journal instead of
 // redrawing the whole app. A full redraw took 50–90ms per action, which froze the damage numbers and
 // charge bars on every hit. Any change elsewhere on the battle page falls back to render().
 globalThis.refreshBattleStage=function(){
  if(globalThis.__EMBERWILD_OFFLINE_SILENT||tab!=='battle'||!party||stageRest===null||globalThis.isEmberwildUIInteracting?.())return false;
  const oldField=document.querySelector('#app .squad-field');if(!oldField)return false;
  let parts;try{parts=splitBattleView(battleView());}catch{return false;}
  if(parts){const clock=parts.rest.match(HEADING_CLOCK);parts.live=liveParts(parts.rest);parts.rest=stageStatic(parts.rest);parts.clock=clock?.[0]?.replace(/<[^>]+>/g,'')??null;}
  if(!parts||parts.rest!==stageRest)return false;
  const template=document.createElement('template');template.innerHTML=parts.field;
  const freshField=template.content.firstElementChild;if(!freshField)return false;
  // The journal reads its scroll position first, while the layout is still clean; reading it after the
  // field changed forced a full style recalculation on every action.
  const held=globalThis.__EMBERWILD_HELD_JOURNAL_SCROLL=[];
  try{refreshJournalOnly();}finally{globalThis.__EMBERWILD_HELD_JOURNAL_SCROLL=null;}
  if(parts.clock!==null){const tag=document.querySelector('#app .heading>.tag');if(tag&&tag.textContent!==parts.clock)tag.textContent=parts.clock;}
  patchLiveParts(parts.live);
  if(!patchField(oldField,freshField)){oldField.replaceWith(freshField);adoptField(oldField,freshField);}
  retainedField=document.querySelector('.squad-field')||retainedField;
  // One layout now serves the journal scroll restore and the effects' measurements together.
  for(const settle of held)settle();
  sync();
  return true;
 };
 const refreshBase=refreshGlobalJournal;
 let skipJournalSync=false;
 refreshGlobalJournal=function(...args){const out=refreshBase(...args);if(!skipJournalSync)sync();return out;};
 // The outermost journal refresh (later modules wrap it too), without the effect sync that runs once the field is in place.
 function refreshJournalOnly(){skipJournalSync=true;try{refreshGlobalJournal();}finally{skipJournalSync=false;}}
 const tickBase=tick;
 // The shared timeline publishes each visible event through render/journal.
 // Do not rescan all portraits on its idle 50ms scheduling checks.
 tick=function(...args){const out=tickBase(...args);if(!globalThis.EmberwildOffline)sync();return out;};
 if(party)render();
})();
