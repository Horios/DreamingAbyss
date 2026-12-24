/* Seconds presentation reads the shared scheduler; animation never advances it. */
(()=>{
 'use strict';
 const C=DreamingAbyssSecondsCombat,S=__EMBERWILD_SKILLS,NUMBER_FORMAT=new Intl.NumberFormat('zh-TW'),fmt=n=>NUMBER_FORMAT.format(Number(Math.max(0,n||0).toFixed(1)));
 // Enemies use the summary's key, so an enemy without an id gets the same fallback id in both views.
 const id=x=>Object.hasOwn(x,'job')?heroKey(x):globalThis.EmberwildBattleSummary?.key?.(x)??x.id;
 const t=s=>s?.timing||C.source.skillSystem.definitions.find(x=>x.id===s?.id)?.timing;
 const baseCoreDetail=coreSkillDetail,baseSupportDetail=supportSkillDetail;
 const hero=x=>!!x&&Object.hasOwn(x,'job');
 const title=x=>hero(x)?characterName(x):combatEnemyName(x);
 function view(x){try{return C.timeline?.actor(id(x));}catch{return null;}}
 // Full redraws between scheduler events must use the same presentation time as sync(), or bars jump back for a frame.
 function viewElapsed(){const e=C.timeline;if(!e||!party)return 0;try{return Math.max(0,viewTime()-e.now/1e6);}catch{return 0;}}
 // v0.264: the next action a unit will take when its action bar runs out. The timeline's own decision rule answers
 // (DreamingAbyssSecondsCombat.previewNextAction), looked up again on every sync, so a hit, a death, a status change or a
 // skill coming off cooldown during the bar changes the label at once, and the action taken matches what was shown.
 function nextActionLabel(unitId,at){
  const p=C.previewNextAction?.(unitId,at);if(!p)return '待命';
  if(p.type==='rest')return '休息';
  if(p.type==='potion')return '喝藥';
  if(p.type==='idle')return '待命';
  if(p.type==='basic')return '普攻';
  const name=S.byId(p.skillId)?.name||C.source.skillSystem.definitions.find(x=>x.id===p.skillId)?.name||'技能';
  return p.type==='cast'?'施放中 · '+name:name;
 }
 function charge(x,s=null){
  const v=view(x),a=s?v?.skills.find(a=>a.id===s.id):null,remaining=Math.max(0,(s?(a?.readyInSeconds||0):(v?.actionReadyInSeconds||0))-viewElapsed()),total=s?(a?.cooldownSeconds||t(s)?.cooldownSeconds||1):(v?.actionTotalSeconds||v?.intervalSeconds||C.config().actionReferenceSeconds),reserve=hero(x)&&!heroes().includes(x);
  const next=!s&&!reserve?nextActionLabel(id(x),viewTime()):'';
  // A horizontal charge row: the bar fills as the action becomes ready. The action bar row names the next action.
  return `<div class="seconds-charge ${s?'seconds-charge-skill':'seconds-charge-action'}${reserve?' is-reserve':''}" data-seconds-actor="${esc(id(x))}" data-seconds-skill="${esc(s?.id||'action')}" data-duration="${total}" title="${esc(s?.name||'行動間隔讀條')}"><span class="seconds-charge-name">${s?esc(s.name):'<b class="seconds-next-action" data-next-action="'+esc(id(x))+'">'+esc(next||'—')+'</b>'}</span><small class="seconds-charge-time">${reserve?'候補':remaining>0?fmt(remaining)+'s':'就緒'}</small><span class="seconds-charge-track" aria-hidden="true"><span class="seconds-charge-fill" style="transform:scaleX(${Math.max(0,Math.min(1,1-remaining/Math.max(.000001,total)))})"></span></span></div>`;
 }
 function portrait(x){const isHero=hero(x),artKey=isHero?EmberwildAvatars.resolvedId(x):[String(x.name||x.monsterId||'怪物').replace(/^菁英[・·．\s]*/,''),x.monsterId,x.kind,x.mat,x.element,x.icon,x.race,globalThis.EmberwildAvatars?.style].join('|');const art=isHero?EmberwildAvatars.control(x).replace(/^<(?:button|span)[^>]*>/,'<span class="battle-avatar-art" data-avatar-id="'+esc(artKey)+'">').replace(/<\/(?:button|span)>$/,'</span>'):EmberwildBattleSummary.artwork(x);return `<button type="button" class="battle-enemy-icon ${isHero?'battle-ally-icon':''}" data-art-key="${esc(artKey)}" ${isHero?'data-hero-id':'data-enemy-id'}="${esc(id(x))}" onclick="event.stopPropagation();EmberwildBattleSummary.showUnit('${esc(id(x))}','${isHero?'ally':'enemy'}')" aria-label="${esc(title(x))}，查看完整戰鬥資訊"><span class="enemy-icon-art">${art}</span><small></small><span class="enemy-icon-event"></span><span class="enemy-icon-elite" aria-hidden="true">${__EMBERWILD_SKILL_ICONS.svgFor('lucide:gem',[],{size:12})}</span></button>`;}
 const preferenceKey=environmentStorageKey('emberwild-seconds-ui-v1');
 // v0.063: the hide-cooldown button is gone, so the cooldown page is always available; an older hidden preference is ignored.
 const showCooldowns=true;
 const svg=name=>__EMBERWILD_SKILL_ICONS.svgFor('lucide:'+name,[],{size:18});
 const baseControls=explorationControlButtons;explorationControlButtons=function(...args){return baseControls(...args).replace(/(<button[^>]*>)([^<]+)/g,(_m,tag,text)=>tag+svg(text.includes('停止')?'square':text.includes('暫停')?'pause':'play')+text);};
 const baseLog=logContent;logContent=function(){return baseLog().replace(/(<span class="tag battle-log-round">)回合 [^<]*/,(_m,tag)=>tag+'戰鬥 '+fmt(partyClock)+' 秒');};
 function duration(value){if(value===null)return '永久';const n=Math.ceil(Math.max(0,value||0));return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,'0')).join(':');}
 // Each battle card is a stack of three faces; remember the face per unit across redraws.
 const FACE_NAMES=['生命與魔力','冷卻','生效狀態'],faces=new Map();
 // defaultFace is the page chosen with the battlefield buttons; cards without their own choice (new enemies included) use it.
 let defaultFace=0;
 function currentFace(unitId){const f=faces.has(unitId)?faces.get(unitId):defaultFace;return f===1&&!showCooldowns?0:f;}
 function showFace(n,f){n.dataset.face=String(f);n.setAttribute('aria-label',(n.getAttribute('aria-label')||'').replace(/，[^，]+，點擊切換卡片$/,'，'+FACE_NAMES[f]+'，點擊切換卡片'));n.querySelectorAll('.seconds-face-dots>i').forEach((d,k)=>d.classList.toggle('on',k===f));}
 function faceButtons(){for(const b of document.querySelectorAll('[data-seconds-face-all]')){const f=+b.dataset.secondsFaceAll,cards=[...document.querySelectorAll('.seconds-stack[data-combat-id]')];const on=String(cards.length>0&&cards.every(n=>n.dataset.face===String(f)));if(b.getAttribute('aria-pressed')!==on)b.setAttribute('aria-pressed',on);b.disabled=f===1&&!showCooldowns;}}
 // One click turns every card on the field to the same page.
 function showAll(f){f=Number(f);if(![0,1,2].includes(f)||f===1&&!showCooldowns)return false;defaultFace=f;faces.clear();for(const n of document.querySelectorAll('.seconds-stack[data-combat-id]'))showFace(n,f);faceButtons();return true;}
 function faceBar(){const units=[...foes,...heroes()].map(x=>currentFace(id(x)));return `<div class="seconds-face-switch" role="group" aria-label="切換全部卡片">${FACE_NAMES.map((name,f)=>`<button type="button" data-seconds-face-all="${f}" aria-pressed="${units.length>0&&units.every(v=>v===f)}" ${f===1&&!showCooldowns?'disabled':''} onclick="EmberwildSecondsUI.showAll(${f})">${['主要','冷卻','狀態'][f]}</button>`).join('')}</div>`;}
 function cycle(unitId){let f=currentFace(unitId);do{f=(f+1)%3;}while(f===1&&!showCooldowns);faces.set(unitId,f);for(const n of document.querySelectorAll('.seconds-stack[data-combat-id]'))if(n.dataset.combatId===unitId)showFace(n,f);faceButtons();return f;}
 function applyPreference(){document.body.classList.toggle('seconds-cooldowns-hidden',!showCooldowns);for(const n of document.querySelectorAll('[data-seconds-toggle]')){n.setAttribute('aria-pressed',String(showCooldowns));n.innerHTML=svg('timer')+(showCooldowns?'隱藏冷卻條':'顯示冷卻條');}}
 function statusGlyph(name,size=14){
  const icons=globalThis.__EMBERWILD_SKILL_ICONS;
  return icons?.hasIcon?.('lucide:'+name)?icons.svgFor('lucide:'+name,[],{size}):'';
 }
 function statusSignature(groups){
  return groups.map(g=>g.key+':'+g.items.length+':'+(g.actions??'')+':'+(g.seconds??'')+(g.key==='shield'&&g.items[0]?':'+g.items[0].detail:'')).join('|');
 }
 function statusIconHTML(unitId,side,unitLabel,groups,{compact=true}={}){
  if(!groups.length)return '<span class="seconds-state-empty">'+(compact?'無狀態':'無持續狀態')+'</span>';
  return groups.map(g=>{
   const count=g.items.length;
   const countLabel=count>1?'（'+count+' 項）':'';
   const turnLabel=Number.isFinite(g.actions)?'，剩 '+g.actions+' 次行動':Number.isFinite(g.seconds)?'，剩 '+g.seconds+' 秒':'';
   const aria=unitLabel+' · '+g.title+countLabel+turnLabel+'，點擊查看詳情';
   const glyph=statusGlyph(g.icon,compact?14:15);
   if(compact){
    return `<button type="button" class="unit-status-icon tone-${esc(g.tone)}" data-status-key="${esc(g.key)}" title="${esc(g.title+countLabel+turnLabel+' · 點擊查看詳情')}" aria-label="${esc(aria)}" onclick="event.stopPropagation();EmberwildBattleSummary.showStatus('${esc(unitId)}','${esc(side)}','${esc(g.key)}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.stopPropagation();}"><span class="unit-status-glyph" aria-hidden="true">${glyph}</span>${Number.isFinite(g.actions)?`<span class="unit-status-turns is-actions" aria-hidden="true">${g.actions}</span>`:Number.isFinite(g.seconds)?`<span class="unit-status-turns is-seconds" aria-hidden="true">${g.seconds}</span>`:''}${count>1?`<span class="unit-status-count" aria-hidden="true">${count}</span>`:''}</button>`;
   }
   return `<button type="button" class="unit-status-icon is-labeled tone-${esc(g.tone)}" data-status-key="${esc(g.key)}" aria-label="${esc(aria)}" onclick="event.stopPropagation();EmberwildBattleSummary.showStatus('${esc(unitId)}','${esc(side)}','${esc(g.key)}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.stopPropagation();}"><span class="unit-status-glyph" aria-hidden="true">${glyph}</span><span class="unit-status-name">${esc(g.title)}${count>1?' ×'+count:''}${turnLabel.replace('，',' · ')}</span></button>`;
  }).join('');
 }
 function statusBadges(x,compact=false){
  const unitId=id(x),side=hero(x)?'ally':'enemy',groups=EmberwildBattleSummary.statusGroups?.(unitId,side)||[];
  return statusIconHTML(unitId,side,title(x),groups,{compact});
 }
 function syncStatusStrips(){
  // A card shows its statuses twice (icon strip and status face); both use one lookup.
  const found=new Map(),groupsOf=(unitId,side)=>{const k=side+'|'+unitId;if(!found.has(k))found.set(k,EmberwildBattleSummary.statusGroups?.(unitId,side)||[]);return found.get(k);};
  for(const strip of document.querySelectorAll('[data-status-strip],[data-status-face]')){
   const compact=strip.hasAttribute('data-status-strip'),unitId=compact?strip.dataset.statusStrip:strip.dataset.statusFace,side=strip.dataset.statusSide||'enemy';
   const groups=groupsOf(unitId,side),sig=statusSignature(groups);
   if(strip.dataset.statusSig===sig)continue;
   strip.dataset.statusSig=sig;
   strip.innerHTML=statusIconHTML(unitId,side,strip.dataset.statusLabel||'',groups,{compact});
  }
 }
 // Card and battlefield colors come from the balance editor (js/ui/visual-colors.js); values are validated #RRGGBB.
 const cardColor=(x,h)=>{const V=globalThis.EmberwildVisualColors;return V?(h?V.cls(x.job):V.monster(x)):'#3f6a56';};
 const fieldColor=()=>globalThis.EmberwildVisualColors?.battlefield(party.map)||'#34483a';
 const FIELD_BACKGROUNDS=Object.freeze({
  'map-nameless-forest':{normal:'map0',boss:'map0-boss'},
  'map-outer-wilds':{normal:'map1',boss:'map1-boss'}
 });
 function fieldBackground(){
  const mapIdx=party?.map??0;
  const mapId=typeof worldMapConfig==='function'?worldMapConfig(mapIdx)?.id:null;
  const art=FIELD_BACKGROUNDS[mapId];
  if(!art)return null;
  const bossActive=!!(party?.bossChallenge?.active&&party.bossChallenge.mapIndex===mapIdx)||foes.some(e=>e.kind==='boss');
  const bossPreview=!running&&!foes.length&&globalThis.selectedExplorationCategory?.()==='boss'&&(globalThis.selectedExplorationMap?.()??mapIdx)===mapIdx;
  const boss=bossActive||bossPreview;
  const key=boss?art.boss:art.normal;
  return {key,url:`data/art/backgrounds/${key}.webp`,boss};
 }
 function displayHp(x,elapsed=viewElapsed()){
  if(!x)return null;
  const h=hero(x),max=Math.max(1,h?stats(x).hp:(Number(x.maxhp)||1));
  let raw=Math.max(0,Number(x.hp)||0);
  if(h&&elapsed>0){
   if(x.hp>0)raw+=(globalThis.__EMBERWILD_GEAR_REGEN_RATE?.(x)||0)*elapsed;
  }
  raw=Math.min(max,raw);
  const maxInt=Math.ceil(max);
  const shown=raw<=0?0:raw>=max-1e-6?maxInt:Math.min(Math.max(0,maxInt-1),Math.max(1,Math.ceil(raw)));
  return {hp:raw,max,shown,pct:Math.max(0,Math.min(100,raw/max*100))};
 }
 function displayMpById(actorId,elapsed=viewElapsed(),fallbackMp=null){
  const e=C.timeline;let v=null,a=null;
  if(e){try{v=e.actor(actorId);a=e.find(actorId);}catch{}}
  const maxMp=Math.max(1,v?.maxMp||C.config().mana.maxMp);
  const base=v?.mp??fallbackMp??maxMp;
  const raw=Math.max(0,Math.min(maxMp,a&&a.alive?base+elapsed*a.definition.mpRegenPerSecond:base));
  const shown=raw<=0?0:raw>=maxMp-1e-6?maxMp:Math.min(Math.max(0,maxMp-0.1),Math.floor(raw*10)/10);
  return {mp:raw,maxMp,shown,pct:Math.max(0,Math.min(100,raw/maxMp*100))};
 }
 function displayMp(x,elapsed=viewElapsed()){return displayMpById(id(x),elapsed,x?.mp);}
 function card(x,{main=false}={}){
  const h=hero(x),mp=view(x),hpInfo=displayHp(x),mpInfo=displayMp(x);
  const definitions=h?[...x.active.filter(id=>id!==null).map(id=>S.byId(id)),...x.supportSlots.filter(id=>id!==null).map(id=>S.byId(id))].filter(s=>s&&!s.disabled&&['active','support'].includes(s.type)&&S.learned(x,s)):(mp?.skills||[]).map(a=>S.byId(a.id)).filter(Boolean);
  const kind=h?(x.hp<=0?'倒下':(CLASSES[x.job]?.name||'')+(!heroes().includes(x)?' · 候補':'')):x.kind==='elite'?'菁英':x.kind==='boss'?'BOSS':'普通',showMp=h||mp?.skills.length;
  const face=currentFace(id(x)),label=esc(title(x)),side=h?'ally':'enemy',groups=EmberwildBattleSummary.statusGroups?.(id(x),side)||[],sig=esc(statusSignature(groups));
  return `<article class="unit seconds-unit seconds-stack ${h&&Number.isInteger(x.job)?'seconds-job-'+x.job:''} ${main?'seconds-protagonist':''} ${x.hp<=0?'fallen':''} ${h&&!heroes().includes(x)?'seconds-reserve':''}" style="--vs-card:${cardColor(x,h)}" data-combat-id="${esc(id(x))}" data-face="${face}" role="button" tabindex="0" aria-label="${label}，${FACE_NAMES[face]}，點擊切換卡片" onclick="EmberwildSecondsUI.cycle('${esc(id(x))}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();EmberwildSecondsUI.cycle('${esc(id(x))}');}"><div class="seconds-face seconds-face-main" data-face-index="0"><div class="unit-title"><b>${esc(title(x))}</b><span>${esc(kind)}</span></div><div class="seconds-cast-slot"><span class="seconds-cast-label" data-cast-actor="${esc(id(x))}"></span></div>${portrait(x)}<div class="unit-numbers"><span>HP <b>${hpInfo.shown} / ${Math.ceil(hpInfo.max)}</b></span><span>護盾 <b>${Math.round(x.shield||0)}</b></span></div>${battleHealthMeter(hpInfo.hp,hpInfo.max,battleShieldValue(x))}${showMp?`<div class="seconds-mp" data-mp-actor="${esc(id(x))}"><small>MP ${Math.floor(mpInfo.shown)} / ${Math.floor(mpInfo.maxMp)}</small><i class="seconds-mp-track" aria-hidden="true"><span style="width:${mpInfo.pct}%"></span></i></div>`:''}${x.hp>0?charge(x):''}<div class="unit-status-strip" data-status-strip="${esc(id(x))}" data-status-side="${side}" data-status-label="${label}" data-status-sig="${sig}" role="group" aria-label="${label}目前狀態">${statusIconHTML(id(x),side,title(x),groups,{compact:true})}</div></div><div class="seconds-face seconds-face-charges" data-face-index="1"><div class="seconds-face-title"><b>${label}</b><span>冷卻</span></div><div class="seconds-charge-list">${charge(x)}${[...new Map(definitions.map(s=>[s.id,s])).values()].map(s=>charge(x,s)).join('')}</div></div><div class="seconds-face seconds-face-states" data-face-index="2"><div class="seconds-face-title"><b>${label}</b><span>生效中</span></div><div class="unit-effects seconds-states" data-status-face="${esc(id(x))}" data-status-side="${side}" data-status-label="${label}" data-status-sig="${sig}">${statusIconHTML(id(x),side,title(x),groups,{compact:false})}</div></div><span class="seconds-face-dots" aria-hidden="true">${[0,1,2].map(n=>`<i class="${n===face?'on':''}${n===1&&!showCooldowns?' off':''}"></i>`).join('')}</span></article>`;
 }
 // v0.313 召喚物卡：與人物卡同尺寸，所有召喚物共用。有血條與行動條。
 // v0.313.01 行動條接上戰鬥秒數：從召喚當下起依行動基準秒數讀條，暫停探索時跟著停；冰凍陷阱讀滿時不行動，重新讀條。
 // 之後會行動的召喚物只要在 SUMMON_KINDS 補上資料並接上行動計時即可。
 const SUMMON_KINDS={
  summonFreezeTrap:{art:'data/art/skills/sk_frost_trap.webp',status:{key:'freeze',title:'冰凍',icon:'snowflake',tone:'freeze'},
   items:x=>{const T=globalThis.EmberwildControlText,slow=x.meta?.slowPct??.30;return [
    {name:'觸發條件',detail:T?T.freezeTrap(x.maxhp):'每次受擊觸發。',time:'剩餘生命 '+x.hp+' / '+x.maxhp},
    {name:'結霜',detail:T?T.frost(slow):'速度降低。',time:'持續至遭遇結束或轉為冰凍'},
    {name:'冰凍',detail:T?T.freeze():'無法行動。',time:'依控制秒數'},
    {name:'誘敵',detail:'此單位受到攻擊機率增加 100%。',time:'持續至陷阱消失'}];}},
  summonMorphTrap:{art:'data/art/skills/sk_polymorph_trap.webp',status:{key:'morph',title:'變形',icon:'rabbit',tone:'control'},
   items:x=>[{name:'觸發條件',detail:'被擊破時，使最後一次攻擊它的敵人變形並獲得護盾；變形期間無法行動。',time:'剩餘生命 '+x.hp+' / '+x.maxhp},{name:'誘敵',detail:'此單位受到攻擊機率增加 100%。',time:'持續至陷阱消失'}]}
 };
 function liveSummons(){return (globalThis.EmberwildControlState?.summons||[]).filter(x=>x&&x.hp>0);}
 function summonSignature(){return liveSummons().map(x=>x.id+':'+x.hp+'/'+x.maxhp).join('|');}
 function summonCard(x){
  const k=SUMMON_KINDS[x.kind]||{status:{key:'summon',title:'召喚',icon:'sparkles',tone:'special-buff'},items:()=>[]};
  const max=Math.max(1,Number(x.maxhp)||1),hp=Math.max(0,Number(x.hp)||0),st=k.status,label=esc(x.name);
  const art=k.art?`<img class="monster-img" src="${esc(k.art)}" alt="" decoding="async" draggable="false">`:'';
  return `<article class="unit seconds-unit seconds-stack seconds-summon" data-summon-id="${esc(x.id)}" data-face="0" aria-label="${label}，召喚物"><div class="seconds-face seconds-face-main" data-face-index="0"><div class="unit-title"><b>${label}</b><span>召喚物</span></div><div class="seconds-cast-slot"><span class="seconds-cast-label"></span></div><span class="battle-enemy-icon battle-summon-icon"><span class="enemy-icon-art">${art}</span></span><div class="unit-numbers"><span>HP <b>${hp} / ${max}</b></span><span>護盾 <b>0</b></span></div>${battleHealthMeter(hp,max,0)}<div class="seconds-charge seconds-charge-action is-idle" data-summon-charge="${esc(x.id)}" data-summon-start="${Number(x.summonedAt)||0}" title="召喚物行動條依戰鬥秒數讀條；冰凍陷阱讀滿時不行動"><span class="seconds-charge-name"><b class="seconds-next-action">待命</b></span><small class="seconds-charge-time">—</small><span class="seconds-charge-track" aria-hidden="true"><span class="seconds-charge-fill" style="transform:scaleX(0)"></span></span></div><div class="unit-status-strip" role="group" aria-label="${label}目前狀態"><button type="button" class="unit-status-icon tone-${esc(st.tone)}" data-status-key="${esc(st.key)}" title="${esc(st.title)} · 點擊查看詳情" aria-label="${label} · ${esc(st.title)}，點擊查看詳情" onclick="event.stopPropagation();EmberwildSecondsUI.showSummonStatus('${esc(x.id)}')">${statusGlyph(st.icon,14)}</button></div></div></article>`;
 }
 function summonInterval(){try{return Math.max(.1,Number(C.config?.().actionReferenceSeconds)||1);}catch{return 1;}}
 function paintSummonCharges(now){
  const total=summonInterval();
  for(const node of document.querySelectorAll('[data-summon-charge]')){
   const elapsed=Math.max(0,now-(Number(node.dataset.summonStart)||0)),remaining=total-(elapsed%total);
   node.dataset.chargeReadyAt=String(now+remaining);node.dataset.chargeTotal=String(total);paintChargeBar(node,now);
   setText(node.querySelector('.seconds-charge-time'),fmt(remaining)+'s');
  }
 }
 function summonsHTML(){return liveSummons().map(summonCard).join('');}
 function showSummonStatus(summonId){
  const x=liveSummons().find(v=>v.id===summonId);if(!x)return false;
  const k=SUMMON_KINDS[x.kind];if(!k)return false;const st=k.status,modal=$('modal');
  modal.classList.remove('battle-unit-dialog');modal.classList.add('battle-status-dialog');
  modal.innerHTML=`<div class="battle-status-detail"><div class="battle-status-detail-head"><span class="battle-status-detail-icon tone-${esc(st.tone)}" aria-hidden="true">${statusGlyph(st.icon,20)}</span><div><h2>${esc(st.title)}</h2><p class="small">${esc(x.name)} · 我方召喚物</p></div><button type="button" class="dialog-close" onclick="closeModal()">關閉</button></div><div class="battle-status-detail-list">${k.items(x).map(e=>`<article class="battle-status-detail-item" data-polarity="buff"><div class="battle-status-detail-row"><b>${esc(e.name)}</b><span>說明</span></div><p>${esc(e.detail)}</p><small>${esc(e.time||'')}</small></article>`).join('')}</div></div>`;
  if(!modal.open)modal.showModal();return true;
 }
 function fieldBody(){
  const all=heroes(),leader=playerHero(),members=party.members.filter(h=>all.includes(h)),others=members.filter(h=>h!==leader),left=Math.floor(others.length/2),ordered=members.includes(leader)?[...others.slice(0,left),leader,...others.slice(left)]:others,alive=foes.filter(e=>e.hp>0).length;
  const bg=fieldBackground();
  const fieldClasses='squad-field seconds-battlefield'+(bg?' has-field-art'+(bg.boss?' is-boss-field':''):'');
  const fieldAttr=bg?` data-field-bg="${esc(bg.key)}"`:'';
  // Display only: the protagonist sits in the middle of the row. Turn order, effects and
  // party.members keep the protagonist first.
  return `<div class="${fieldClasses}"${fieldAttr} style="--vs-field:${fieldColor()}"><section class="seconds-side seconds-side-enemy" aria-label="敵方陣列"><header class="seconds-side-head"><span class="seconds-side-title">敵方陣列</span><span>${foes.length?'存活 '+alive+' / '+foes.length:'尚無遭遇'}</span></header><div id="battleEnemyIcons" class="squad-enemies seconds-enemies" aria-label="敵方戰場">${foes.length?foes.map(x=>card(x)).join(''):'<p class="empty">開始探索後將出現敵人。</p>'}</div></section><div class="seconds-divider" aria-hidden="true"></div><section class="seconds-side seconds-side-ally" aria-label="我方隊伍"><header class="seconds-side-head"><span class="seconds-side-title">我方隊伍</span></header><div id="battleAllyIcons" data-summon-sig="${esc(summonSignature())}" class="squad-allies seconds-allies" aria-label="主角與夥伴戰場">${ordered.map(h=>card(h,{main:h===leader})).join('')}${summonsHTML()}</div></section><div class="seconds-field-foot"><p class="seconds-side-note" data-seconds-phase>${running?(C.phase==='recovery'?'脫戰恢復 · 達標後繼續探索':'自動戰鬥中'):'探索已暫停'}</p>${faceBar()}</div></div>`;
 }
 function field(){return EmberwildBattleConfiguration.combat(fieldBody);}
 function replaceField(html){
  const start=html.indexOf('<div class="squad-field">');if(start<0)return html;
  const tags=/<\/?div\b[^>]*>/g;tags.lastIndex=start;let depth=0,match;
  while((match=tags.exec(html))){depth+=match[0].startsWith('</')?-1:1;if(!depth)return html.slice(0,start)+field()+html.slice(tags.lastIndex);}
  return html;
 }
 initiativeView=()=>'';
 EmberwildSteps.wrap('battleView','seconds-battle',base=>function(){
  let html=replaceField(base());
  html=html.replace(/<p class="small combat-rule">[\s\S]*?<\/p>/,'<p class="small combat-rule">各單位依秒數獨立行動；角色自動依條件與優先級施放技能。普攻與技能獨立計時；技能依裝備順序施放並消耗 MP。</p>');
  const category=globalThis.selectedExplorationCategory?.()||'explore';
  const r=C.thresholds();
  const recoveryHealerRows=heroes().map(member=>{
    const skills=typeof globalThis.equippedRecoveryHealSkills==='function'?globalThis.equippedRecoveryHealSkills(member):[];
    if(!skills.length)return '';
    const mk=memberKey(member);
    return `<label class="seconds-recovery-healer-row" data-recovery-healer="${esc(mk)}"><input type="checkbox" ${member.recoveryHealing===true?'checked':''} onchange="setHeroRecoveryHealing(${keyArg(member)},this.checked)"><span>${esc(characterName(member))}</span><span class="tag">${esc(skills.map(sk=>sk.name).join('、'))}</span></label>`;
  }).filter(Boolean).join('');
  const recoveryHealersBlock=`<div class="seconds-recovery-healers" data-recovery-healers><b>戰鬥外治療技能（加速脫戰恢復）</b>${recoveryHealerRows||'<small>目前上陣隊伍沒有配置可於戰鬥外施放的治療技能。</small>'}${recoveryHealerRows?'<small>啟用後，勝利進入脫戰恢復時會自動施放治療技能（消耗 MP），縮短等待回血時間。</small>':''}</div>`;
  // Threshold inputs mark an out-of-range value while typing, then clamp it on change and say what was used.
  globalThis.flagPercentInput=el=>{const v=Number(el.value),min=Number(el.min),max=Number(el.max),bad=el.value!==''&&(!Number.isFinite(v)||v<min||v>max);el.toggleAttribute('aria-invalid',bad);el.classList.toggle('input-out-of-range',bad);el.title=bad?'可輸入範圍 '+min+'–'+max:'';};
  globalThis.clampPercentInput=el=>{const min=Number(el.min),max=Number(el.max),raw=Number(el.value),v=Math.min(max,Math.max(min,Math.round(Number.isFinite(raw)?raw:min)));if(String(v)!==el.value){el.value=v;toast('可輸入範圍為 '+min+'–'+max+'，已改為 '+v);}el.removeAttribute('aria-invalid');el.classList.remove('input-out-of-range');el.title='';return v;};
  const control=`<details class="seconds-recovery-settings" open><summary>尋怪門檻</summary><div><label>隊伍最低 HP <input aria-label="下一場最低 HP" type="number" min="0" max="100" step="1" value="${Math.round(r.minimumHpRatio*100)}" oninput="flagPercentInput(this)" onchange="setRecoveryThresholds(clampPercentInput(this)/100,DreamingAbyssSecondsCombat.thresholds().minimumMpRatio)">%</label><label>隊伍最低 MP <input aria-label="下一場最低 MP" type="number" min="0" max="100" step="1" value="${Math.round(r.minimumMpRatio*100)}" oninput="flagPercentInput(this)" onchange="setRecoveryThresholds(DreamingAbyssSecondsCombat.thresholds().minimumHpRatio,clampPercentInput(this)/100)">%</label><label class="seconds-rest-while-waiting"><input type="checkbox" ${r.restWhileWaiting===true?'checked':''} onchange="setRestWhileWaiting(this.checked)"> 等待隊友時繼續休息</label><small>勾選後，自己已達尋怪門檻但 HP／MP 未滿、且隊友還沒達標時，會繼續休息而不是待命。</small><small>一般探索勝利後，角色依行動條行動：HP 低於戰鬥外喝藥門檻時連續喝藥，之後休息（每次恢復 HP／MP 各 5%），全隊達到尋怪門檻才出發。冷卻與狀態持續計時；特殊關卡依入場規則。</small>${recoveryHealersBlock}<button type="button" onclick="openHealingSettings()">${svg('flask-conical')} 自動藥水</button></div></details><p class="small seconds-mode-note">每場遭遇 3～5 隻敵人（3 隻最常見）· BOSS／任務關卡依關卡規則生成敵人</p>`;
  html=html.includes('<div class="exploration-categories"')?html.replace('<div class="exploration-categories"',control+'<div class="exploration-categories"'):html.replace('<div class="control-grid">','<div class="control-grid">'+control);
  const h=playerHero(),lp=h&&globalThis.EmberwildStages?.characterLevelProgress?.(h),mp=h?__EMBERWILD_CHARACTER_LEVEL.levelProgress(characterXp(h)):null,lv=lp?.level??(mp?.level??1),xp=lp?lp.pct:(mp?(mp.next?Math.min(100,mp.current/mp.next*100):100):0);
  const controls=explorationControlButtons().replace(/(<button[^>]*onclick="stopTeamExploration\(\)"[^>]*>(?:<svg[\s\S]*?<\/svg>)?)停止/,'$1重置');
  const toolbar=`<section class="seconds-adventure-toolbar seconds-battle-header" aria-label="冒險狀態與快捷操作"><div class="seconds-battle-title"><h2>${esc(MAPS[party.map]?.name||'荒野')}</h2><div class="seconds-battle-xp" title="${lp&&!lp.capped?`人物等級經驗 ${lp.current.toLocaleString()} / ${lp.next.toLocaleString()}`:'人物等級已達上限'}"><b>${esc(characterName(h))} · 人物等級 Lv.${lv}</b><progress aria-label="人物等級經驗" value="${xp}" max="100"></progress><span class="seconds-party-gold" data-party-gold>金幣 ${(party.members[0].gold||0).toLocaleString()}</span></div></div><div class="seconds-toolbar-actions">${controls}<button type="button" data-adventure-config onclick="openAdventureConfig()">${svg('sliders-horizontal')}冒險配置</button>${globalThis.journalToolbarButtonHTML?.(svg('book-open'))||''}</div></section>`;
  html=html.replace(/第 (\d+(?:\.\d+)?) (?:回合|秒)/g,(_m,n)=>'戰鬥 '+fmt(+n)+' 秒');
  // v0.063: 探索與挑戰 (destinations, recovery, hunting mode, boosts, difficulty) lives in the 冒險配置 dialog.
  const cut=takeSection(html,'<section class="panel battle-map-column expedition-control-card">');
  // v0.068: destination type and map sit under the toolbar (一般地圖／任務地圖／BOSS地圖／地圖選單); the dialog keeps the
  // quest stage, details and other settings, and no pause or stop buttons (the toolbar has them).
  // v0.185: the 冒險配置 dialog keeps only the encounter recovery thresholds (索敵標準), auto potions and the party's potion
  // supply. Timed boosts (consumable items) stay here too. Destination and difficulty are on the battle page; combat statistics have
  // their own page.
  const head=(cut.section.match(/<div class="control-head">[\s\S]*?<\/div>/)||[''])[0].replace('<h2>探索與挑戰</h2>','<h2>藥水與索敵標準</h2>');
  configHTML=cut.section?`<section class="panel battle-map-column expedition-control-card">${head}${control}${globalThis.explorationCompactSupply?.()||''}${typeof timedBoostManagement==='function'?timedBoostManagement():''}</section>`:'';
  return toolbar+destinationBar()+cut.rest;
 });
 let configHTML='',configShown='';
 // v0.346: daily hunting bonus and the next starter milestone (js/world/drop-pacing.js); hidden when neither applies.
 function dropPacingLine(){const html=globalThis.dropPacingStatusHTML?.()||'';return `<div class="drop-pacing-status" data-drop-pacing${html?'':' hidden'}>${html}</div>`;}
 function destinationBar(){
  const category=globalThis.selectedExplorationCategory?.()||'explore',map=globalThis.selectedExplorationMap?.()??party.map,choices=globalThis.explorationMapChoices?.(category==='boss'?'boss':'explore')||[],locked=category==='quest';
  // v0.120: phones hide the 地圖 suffix so the three types and the map list share one row.
  // v0.182: 任務地圖 is removed from this bar (its entry will move to the quest page); BOSS地圖 shows the BOSS meter.
  const buttons=[['explore','一般'],['boss','BOSS']].map(([id,name])=>`<button type="button" data-destination-category="${id}" aria-pressed="${category===id}" aria-label="${name}地圖" class="${category===id?'primary':''}" onclick="setExplorationCategory('${id}')">${name}<span class="destination-suffix">地圖</span></button>`).join('');
  return `<section class="seconds-destination-bar" aria-label="探索目的地"><div class="seconds-destination-types" role="group" aria-label="關卡分類">${buttons}</div><button type="button" class="destination-bestiary" title="查看這張地圖的怪物與掉落" onclick="showRegionBestiary(${map})">圖鑑</button><select aria-label="探索地圖" ${locked?'disabled title="任務地圖依任務關卡決定，請在冒險配置選擇關卡"':''} onchange="selectExplorationMap(Number(this.value))">${choices.map(c=>`<option value="${c.index}" ${c.index===map?'selected':''}>${esc(c.name)} · 推薦 Lv.${c.recommendedGearLevel}${c.unlocked?'':' · 未解鎖'}</option>`).join('')}</select>${difficultyPanel()}${category==='explore'?dropPacingLine():''}</section>`+(()=>{const result=globalThis.expeditionChallengeResult;return result?`<div class="exploration-result seconds-challenge-result" role="status">${esc(result.name)} · ${result.success?'挑戰成功':'挑戰失敗'}${result.key?`<button onclick="openStory('${esc(result.key.split('/')[0])}')">查看任務</button>`:''}</div>`:'';})()+((running||globalThis.EmberwildOffline?.busy)&&map!==party.map&&category==='explore'?'<p class="small seconds-pending-note">選擇其他目的地僅供準備，停止後再開始才會切換。</p>':'')+(category==='boss'?`<section class="panel seconds-boss-meter" aria-label="BOSS 進度">${globalThis.explorationBossBlock?.(map)||''}</section>`:'');
 }
 // v0.185: map difficulty with what it changes (monster stats, rewards and drop rates) and the buttons to change it.
 const pct=v=>{const n=(Number(v)||0)*100;return (n>=10?Math.round(n):n>=1?Math.round(n*10)/10:Math.round(n*100)/100)+'%';};
 const times=v=>'×'+Math.round((Number(v)||0)*100)/100;
 function difficultyPanel(){
  // v0.308 只開放一種難度時不顯示難度選擇。
  if(!Array.isArray(MODES)||!MODES.length||DIFFICULTY_OPEN.length<2)return '';
  const mode=party.difficulty||0,m=MODES[mode]||MODES[0],g=GAMEPLAY_SETTINGS.difficulty?.modes?.[mode]||{},eq=m.equip||[],gem=m.gem||[];
  const buttons=MODES.map((x,i)=>`<button type="button" data-difficulty="${i}" aria-pressed="${i===mode}" class="${i===mode?'primary':''}" onclick="setMapDifficulty(${i})" ${DIFFICULTY_OPEN.includes(i)?'':'disabled title="暫未開放"'}>${esc(x.name)}${DIFFICULTY_OPEN.includes(i)?'':'（暫未開放）'}</button>`).join('');
  // One item at the end of the destination bar; its panel opens over the page so the battlefield keeps its height.
  return `<details class="seconds-pop seconds-difficulty" aria-label="地圖難度"><summary><span class="pop-long">難度：</span>${esc(m.name)}</summary><div class="seconds-pop-body">`+
   `<div class="seconds-difficulty-modes" role="group" aria-label="切換難度">${buttons}</div>`+
   `<p class="seconds-difficulty-line" data-difficulty-monsters><span>怪物</span>生命 ${times(m.hp)} · 攻擊 ${times(m.atk)} · 防禦 ${times(m.def)}</p>`+
   `<p class="seconds-difficulty-line" data-difficulty-drops><span>掉落</span>金幣 ${times(g.goldMultiplier??1)} · 素材 ${times(m.ore)} · 裝備 一般 ${pct(eq[0])}／菁英 ${pct(eq[1])}／首領 ${pct(eq[2])} · 寶石 一般 ${pct(gem[0])}／菁英 ${pct(gem[1])}／首領 ${pct(gem[2])} · BOSS 專屬 ${pct(m.boss)} · 傳說 ${pct(m.rare)}</p>`+
   `<p class="small">切換難度會停止探索並放棄目前遭遇。怪物與掉落一覽在「任務 → 怪物圖鑑」。</p></div></details>`;
 }
 globalThis.setMapDifficulty=function(i){
  i=Number(i);if(!DIFFICULTY_OPEN.includes(i)||i===(party.difficulty||0))return false;
  if((running||foes?.some?.(e=>e.hp>0))&&!askConfirm('切換難度會停止探索並放棄目前遭遇。確定切換為「'+MODES[i].name+'」？',()=>setMapDifficulty(i),{title:'切換難度',ok:'確認切換'}))return false;
  changeDifficulty(i);return (party.difficulty||0)===i;
 };
 function takeSection(html,open){
  const start=html.indexOf(open);if(start<0)return {section:'',rest:html};
  const tags=/<\/?section\b[^>]*>/g;tags.lastIndex=start;let depth=0,m;
  while((m=tags.exec(html))){depth+=m[0].startsWith('</')?-1:1;if(!depth)return {section:html.slice(start,tags.lastIndex),rest:html.slice(0,start)+html.slice(tags.lastIndex)};}
  return {section:'',rest:html};
 }
 const configOpen=()=>$('modal').open&&$('modal').dataset.view==='adventure-config';
 function configView(){return `<div class="utility-dialog-controls"><button type="button" onclick="closeModal()">關閉</button></div><section class="adventure-config-dialog" aria-label="冒險配置"><h1>冒險配置</h1>${configHTML||'<p>目前無法調整冒險配置。</p>'}</section>`;}
 // Redraws keep which sections the player expanded and where the dialog was scrolled.
 function refreshConfig(){if(!configOpen())return;const html=configView();if(html===configShown)return;const modal=$('modal'),key=d=>d.id||d.querySelector(':scope>summary')?.textContent.trim()||'',open=new Map([...modal.querySelectorAll('details')].map(d=>[key(d),d.open])),top=modal.scrollTop;modal.innerHTML=html;configShown=html;for(const d of modal.querySelectorAll('details'))if(open.has(key(d)))d.open=open.get(key(d));modal.scrollTop=top;}
 globalThis.openAdventureConfig=function(){
  if(!party||!state||globalThis.isEmberwildTitleOpen?.())return false;
  if(tab!=='battle')setTab('battle');else render();
  const modal=$('modal');modal.dataset.view='adventure-config';modal.classList.add('utility-dialog');modal.setAttribute('aria-label','冒險配置');configShown='';
  if(!modal.open)modal.showModal();refreshConfig();return true;
 };
 globalThis.isAdventureConfigOpen=configOpen;
 // The dialog's content as of the last battle view render.
 globalThis.adventureConfigHTML=()=>configHTML;
 const afterConfig=globalThis.__EMBERWILD_AFTER_RENDER;// Refresh first so later hooks (team locks, reminders) also reach the dialog's controls.
 // Desktop: the destination row fills the blank space beside the 荒野探索／戰鬥統計 tabs, right under the toolbar.
 function placeDestinationBar(){const bar=document.querySelector('#app .seconds-destination-bar'),tabs=document.querySelector('#app main .game-subtabs');if(!bar||!tabs)return;if(innerWidth>900){if(bar.parentElement!==tabs)tabs.append(bar);bar.classList.add('in-subtabs');}}
 globalThis.__EMBERWILD_AFTER_RENDER=function(...args){refreshConfig();placeDestinationBar();afterConfig?.(...args);};
 const closeConfig=closeModal;closeModal=function(...args){const modal=$('modal');if(modal.dataset.view==='adventure-config')delete modal.dataset.view;configShown='';return closeConfig(...args);};
 // Starting an exploration or challenge closes the dialog so combat resumes right away.
 $('modal').addEventListener('click',event=>{if($('modal').dataset.view==='adventure-config'&&event.target.closest?.('.exploration-primary-actions button'))closeModal();});
 function viewTime(){
  const e=C.timeline;if(!e||!party)return partyClock;
  const next=C.nextSimulationAt,remaining=Math.max(0,next-e.now/1e6);
  const wall=running&&!$('modal').open&&!document.hidden?Date.now():(party.offlineExploration?.lastAt||Date.now());
  const base=nextActionAt-remaining*1000/battleRate;
  return e.now/1e6+Math.min(remaining,Math.max(0,(wall-base)*battleRate/1000));
 }
 const setText=(n,text)=>{if(n&&n.textContent!==text)n.textContent=text;};
 function paintChargeBar(node,now){
  const total=Math.max(.000001,Number(node.dataset.chargeTotal)||0),remaining=Math.max(0,(Number(node.dataset.chargeReadyAt)||0)-now),fill=node.querySelector('.seconds-charge-fill');
  if(!fill)return;const transform='scaleX('+Math.max(0,Math.min(1,1-remaining/total))+')';if(fill.style.transform!==transform)fill.style.transform=transform;
 }
 // Charge bars follow the display refresh rate; the tick only runs every 50ms, which made the bars step at 20fps.
 function paintChargeBars(){
  requestAnimationFrame(paintChargeBars);
  if(!showCooldowns||tab!=='battle'||!party||document.hidden||!C.timeline||globalThis.EmberwildOffline?.busy||globalThis.__EMBERWILD_OFFLINE_SILENT)return;
  let now;try{now=viewTime();}catch{return;}for(const node of document.querySelectorAll('[data-seconds-actor][data-charge-ready-at]'))paintChargeBar(node,now);paintSummonCharges(now);
 }
 if(typeof requestAnimationFrame==='function')requestAnimationFrame(paintChargeBars);
 function sync(){
  for(const n of document.querySelectorAll('[data-party-gold]'))if(party){const text='金幣 '+(party.members[0].gold||0).toLocaleString();if(n.textContent!==text)n.textContent=text;}
  if(tab!=='battle'||!party||document.hidden||EmberwildOffline.busy||globalThis.__EMBERWILD_OFFLINE_SILENT)return;
  faceButtons();
  const e=C.timeline;if(!e)return;const now=viewTime(),elapsed=Math.max(0,now-e.now/1e6);
  for(const node of showCooldowns?document.querySelectorAll('[data-seconds-actor]'):[]){
   let v;try{v=e.actor(node.dataset.secondsActor);}catch{continue;}
   const s=node.dataset.secondsSkill==='action'?null:v.skills.find(s=>s.id===node.dataset.secondsSkill),remaining=Math.max(0,(s?s.readyInSeconds:v.actionReadyInSeconds)-elapsed),total=s?s.cooldownSeconds:v.actionTotalSeconds,resource=s&&v.mp<s.mpCost*(e.find(v.id).mpCostMultiplier||0);
   if(!s){const label=node.querySelector('[data-next-action]');if(label&&!node.classList.contains('is-reserve')){const text=nextActionLabel(v.id,now);if(label.textContent!==text)label.textContent=text;}}
   // transform keeps the per-frame bar update off layout; text is written only when it changes.
   // The bar's end point is stored here; paintChargeBars() moves it every animation frame between these 50ms syncs.
   node.dataset.chargeReadyAt=String(now+remaining);node.dataset.chargeTotal=String(total);
   paintChargeBar(node,now);
   setText(node.querySelector('.seconds-charge-time'),remaining>0?fmt(remaining)+'s':resource?'MP不足':v.casting?'待命':'就緒');
   node.classList.toggle('is-ready',remaining<=0&&!resource);node.classList.toggle('needs-mp',!!resource);
  }
  if(C.phase==='recovery'||heroes().some(h=>h.hp>0&&(globalThis.__EMBERWILD_GEAR_REGEN_RATE?.(h)||0)>0)){
   for(const node of document.querySelectorAll('#battleAllyIcons .seconds-unit')){
    const x=party.members.find(h=>heroKey(h)===node.dataset.combatId);if(!x)continue;
    if(C.phase!=='recovery'&&!(x.hp>0&&(globalThis.__EMBERWILD_GEAR_REGEN_RATE?.(x)||0)>0))continue;
    const hpInfo=displayHp(x,elapsed);
    setText(node.querySelector('.unit-numbers>span:first-child b'),hpInfo.shown+' / '+Math.ceil(hpInfo.max));
    const bar=node.querySelector('.battle-health-bar');
    const fill=bar?.querySelector('.battle-health-fill');if(fill)fill.style.width=hpInfo.pct+'%';
    if(bar){const shield=Math.max(0,Number(battleShieldValue(x))||0);const label='生命 '+hpInfo.shown+' / '+Math.ceil(hpInfo.max)+(shield>0?'，護盾 '+Math.ceil(shield):'');if(bar.getAttribute('aria-label')!==label)bar.setAttribute('aria-label',label);}
   }
  }
  for(const node of document.querySelectorAll('[data-mp-actor]')){const mpInfo=displayMpById(node.dataset.mpActor,elapsed);if(!mpInfo)continue;const fill=node.querySelector('span');if(fill)fill.style.width=mpInfo.pct+'%';setText(node.querySelector('small'),'MP '+Math.floor(mpInfo.shown)+' / '+Math.floor(mpInfo.maxMp));}
  for(const node of document.querySelectorAll('[data-enemy-timer],[data-cast-actor]')){let v;try{v=e.actor(node.dataset.enemyTimer||node.dataset.castActor);}catch{continue;}const cast=v.casting;if(node.dataset.castActor)node.closest('.seconds-unit')?.classList.toggle('seconds-casting',!!cast);setText(node,cast?'施放 '+(S.byId(cast.skillId)?.name||'技能')+' · '+fmt(Math.max(0,cast.remainingSeconds-elapsed))+'s':node.dataset.enemyTimer?'行動充能 '+fmt(Math.max(0,v.actionReadyInSeconds-elapsed))+'s':'');}
  syncStatusStrips();
  paintSummonCharges(now);
  const allyRow=$('battleAllyIcons');
  if(allyRow){const sig=summonSignature();if((allyRow.dataset.summonSig??'')!==sig){allyRow.dataset.summonSig=sig;for(const n of allyRow.querySelectorAll(':scope>.seconds-summon'))n.remove();allyRow.insertAdjacentHTML('beforeend',summonsHTML());}}
  const fieldNode=document.querySelector('#app .seconds-battlefield');
  if(fieldNode){
   const bg=fieldBackground();
   fieldNode.classList.toggle('has-field-art',!!bg);
   fieldNode.classList.toggle('is-boss-field',!!bg?.boss);
   if(bg){if(fieldNode.getAttribute('data-field-bg')!==bg.key)fieldNode.setAttribute('data-field-bg',bg.key);}
   else fieldNode.removeAttribute('data-field-bg');
  }
  for(const n of document.querySelectorAll('[data-seconds-phase]'))setText(n,running?(C.phase==='recovery'?'脫戰恢復 · 達標後繼續探索':'自動戰鬥中'):'探索已暫停');
 }
 const baseGuide=guideView;guideView=function(){return baseGuide().replace(/每次遭遇結束（勝利或全隊戰敗）後，全隊含候補回滿生命。/g,'一般探索勝利後保留生命、魔力與可跨戰鬥的效果，脫戰恢復至設定的隊伍門檻再繼續；下一場的技能冷卻重新初始化。全隊戰敗及特殊關卡依原有恢復規則。').replace(/<p>主動技能只受冷卻時間限制；[\s\S]*?<\/p>/,'<p>行動讀條結束時，從冷卻完成、MP 足夠且符合條件的主動技能中選一個施放（救援技能優先，其次冷卻較長者）；沒有可用技能時普攻。每次讀條只做一個動作。被動與觸發技能不占行動。</p>').replace(/1倍速每回合至少 \d+(?:\.\d+)? 秒。普攻每回合一次；[\s\S]*?不搶佔普攻。/,'每個單位依自己的行動間隔讀條行動，技能冷卻在背景獨立倒數；詠唱與動作時間會延長該次讀條。冷卻、增減益與持續傷害依戰鬥秒數推進。').replace(/單體或群怪|群怪 · 3～6 隻/g,'單怪 1 隻／群怪 3～5 隻')
  
  ;};
 battleBuffRows=function(){const rows=[...heroes().map(h=>[h,'ally']),...foes.map(e=>[e,'enemy'])].flatMap(([x,side])=>(EmberwildBattleSummary.inspect(id(x),side)?.statuses||[]).map(s=>'<tr><td>'+esc(title(x))+'</td><td>'+esc(s.name)+'</td><td>'+esc(s.detail)+'</td><td>'+esc(s.time||(s.remaining===null?'永久':fmt(s.remaining)+' 秒'))+'</td><td>'+esc(s.clock||'戰鬥秒數')+'</td></tr>'));return rows.join('');};
 const baseTick=tick;tick=function(...args){const out=baseTick(...args);sync();return out;};
 // v0.074: active and support skills show both timers; the initial cooldown applies at the start of every encounter.
 function cooldownText(s,reuse){const first=EmberwildSecondsSchema.initialCooldownSeconds(s.timing?s:{...s,timing:t(s)});return `初始冷卻 ${fmt(first)} 秒 · 再使用冷卻 ${fmt(reuse)} 秒`;}
 function detail(s,h=state){
  if(!s)return '';const d=t(s);if(!d)return s.description||'';if(!h)return `${s.description||s.name} · ${cooldownText(s,d.cooldownSeconds)} · MP ${fmt(d.mpCost)}`;
  const sources=(s.sources||[]).map(r=>({class:'職業',quest:'任務',equipment:'裝備',companion:'夥伴',starter:'初始'})[r.type]||r.type).filter((v,i,a)=>a.indexOf(v)===i).join('／'),live=view(h)?.skills.find(x=>x.id===s.id),multiplier=view(h)?C.timeline.find(id(h)).mpCostMultiplier:C.resourceProfile(h).cost,mp=d.mpCost*multiplier;
  if(s.type==='passive'){const e=s.eventPassive,base=e?.event==='kill'?`擊殺後以 ${fmt(e.power*100)}% 攻擊追擊生命最低的敵人；最多追加 ${e.maxAttacks} 次，每次原始行動最多一條追擊鏈。`:e?.event==='enemyDeath'?`敵人死亡時，自身主動技能冷卻縮減 ${C.cooldownReductionText('enemyDeath',e.reduction).replace('−','')}；內部冷卻 ${fmt(e.cooldown*C.config().actionReferenceSeconds)} 秒。`:s.description||s.name;return `${base} · 常駐被動，不占行動${sources?' · 來源：'+sources:''}`;}
  if(h&&!hero(h)){const shared=sharedSkillById(s.id),chance=shared?.meta?.procBaseChance??GS('skills.proc.baseChance',.22);return `${s.description||s.name} · ${s.type==='proc'?'普攻觸發率 '+fmt(chance*100)+'%，不占行動':'主動技能，冷卻獨立倒數，行動讀條結束時施放'}${s.power>0?' · 倍率 '+fmt(s.power*100)+'%':''} · 最多 ${s.maxTargets||1} 個目標 · ${cooldownText(s,live?.cooldownSeconds??d.cooldownSeconds)} · MP ${fmt(mp)}${d.castSeconds?' · 施法 '+fmt(d.castSeconds)+' 秒':''} · 來源：怪物技能配置`;}
  const a=EmberwildSkillSystem.adapterFor(s,h?.job),cd=live?.cooldownSeconds??(s.type==='support'?supportSkillCooldown(h,a.index):s.type==='proc'?d.cooldownSeconds:skillCooldown(s.id,h)),status=s.statusId?C.source.statusDefinitions.find(x=>x.id===s.statusId):null;
  const system=s.systemEffect&&a.kind==='core'?EmberwildSkillSystem.systemEffectText(s,['poison','blind'].includes(s.systemEffect)?skillPower(s.id,h):s.power):'';
  let description=system?`${actionTurnElementLabel(s.element||'physical')} · ${system} · 需求人物等級 Lv.${Math.max(1,Number(s.requiredLevel)||1)}`:a.kind==='support'?baseSupportDetail(h?.job??a.job,a.index,h):a.kind==='core'?baseCoreDetail(h?.job??a.job,s.id,h):s.description||s.name;
  if(!system)description=String(description).replace(/轉為冰凍 (\d+) 回合/,(_,n)=>'轉為冰凍 '+fmt(n*C.config().actionReferenceSeconds)+' 秒').replace(/\s*·\s*冷卻 \d+(?:\.\d+)?(?: 個自身| 戰鬥)? 回合/g,'').replace(/持續 \d+(?:\.\d+)?(?: 戰鬥)? 回合/g,'持續 '+(status?.timing.durationSeconds===null?'永久':fmt(status?.timing.durationSeconds??d.durationSeconds)+' 秒')).replace(/每(?:個自身)?回合/g,'每 '+fmt(status?.timing.triggerIntervalSeconds??d.tickIntervalSeconds)+' 秒').replace(/下回合行動提前/g,'下次行動提前').replace(/回合/g,'秒');
  return `${description}${sources?' · 來源：'+sources:''} · ${s.type==='proc'?'觸發技能，不占行動':'主動技能，冷卻獨立倒數，行動讀條結束時施放'} · ${s.type==='proc'?(cd?'觸發冷卻 '+fmt(cd)+' 秒（每場重置為就緒）':'觸發冷卻 無'):cooldownText(s,cd)} · MP ${fmt(mp)}${d.castSeconds?' · 施法 '+fmt(d.castSeconds)+' 秒':''}${status?.timing.durationSeconds===null?' · 永久':''}`;
 }
 coreSkillDetail=function(job,id,h=state){return detail(S.byId(id),h);};
 supportSkillDetail=function(job,index,h=state){return detail(S.byId(skillIdAt(job,'support',index)),h);};
 __EMBERWILD_STATUS_TEST_API.remainingTurns=inst=>inst.definition.permanent?Infinity:Math.max(0,inst.expiresClock-partyClock);
 const inspect=EmberwildBattleSummary.inspect;
 EmberwildBattleSummary.inspect=function(...args){return EmberwildBattleConfiguration.combat(()=>{const d=inspect(...args);if(!d)return d;const x=party.members.find(h=>heroKey(h)===d.id)||foes.find(e=>e.id===d.id),v=x?view(x):null;d.mp=v?.mp??x?.mp??0;d.maxMp=v?.maxMp??C.config().mana.maxMp;
  for(const s of d.skills){const def=S.byId(s.id),t=def?.timing,live=v?.skills.find(x=>x.id===s.id);s.remaining=live?.readyInSeconds??s.remaining;s.cooldown=live?.cooldownSeconds??t?.cooldownSeconds??0;s.detail=def?detail(def,x||(d.side==='enemy'?{id:d.id,lv:d.level,kind:'normal'}:state)):s.detail;}
  if(hero(x))for(const s of S.system().definitions.filter(s=>s.type==='passive'&&S.learned(x,s)))if(!d.skills.some(x=>x.id===s.id))d.skills.push({id:s.id,name:s.name,type:'passive',configured:S.passiveEnabled(x,s.id),remaining:0,cooldown:0,detail:detail(s,x)});
  return d;});
 };
 // The full-data dialog repeats the card's portrait; cooldown bars stay on the card only.
 function unitArt(unitId){const x=party?.members.find(h=>heroKey(h)===unitId||String(memberKey(h))===String(unitId))||foes.find(e=>e.id===unitId);if(!x)return '';return hero(x)?EmberwildAvatars.control(x).replace(/^<(?:button|span)[^>]*>/,'<span>').replace(/<\/(?:button|span)>$/,'</span>'):EmberwildBattleSummary.artwork(x);}
 const show=EmberwildBattleSummary.showUnit;EmberwildBattleSummary.showUnit=function(...args){const out=show(...args),d=EmberwildBattleSummary.inspect(...args);if(d){const modal=$('modal');modal.innerHTML=modal.innerHTML.replace(/個自身回合|戰鬥回合|回合/g,'秒').replace(/(<p class="battle-unit-vitals"><b>[^<]*<\/b>)/,'$1<span>魔力 '+fmt(d.mp)+' / '+fmt(d.maxMp)+' MP</span>').replace(/<div class="dialog-head">[\s\S]*?<\/div>/,head=>head+'<div class="battle-unit-portrait" aria-hidden="true">'+unitArt(args[0])+'</div>').replace(/冷卻依該單位自身秒計算/,'冷卻依戰鬥秒數計算');}return out;};
 globalThis.EmberwildSecondsUI={sync,syncStatusStrips,displayHp,displayMp,fieldBackground,showSummonStatus,detail,field,viewTime,duration,cycle,showAll,faceButtons,face:currentFace,get showCooldowns(){return showCooldowns;}};
 applyPreference();
 // v0.081: the 生效效果 panel is removed from the battle page; status icons open click-to-inspect details.
 if(typeof battleBuffPanel==='function')battleBuffPanel=function(){return '';};
 const summarySyncBase=EmberwildBattleSummary.sync;
 EmberwildBattleSummary.sync=function(...args){const out=summarySyncBase.apply(this,args);syncStatusStrips();return out;};
 globalThis.__EMBERWILD_STATE_TIP={show(){},hide(){}};
})();
