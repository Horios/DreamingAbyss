/* Read-only presentation of the existing live timeline. No timers schedule combat.
   Nested scopes checkpoint actual HP/shield/status writes exactly once, including
   heals and procs inside damage resolvers. Offline events never open a frame. */
(()=>{
 'use strict';
 const T=globalThis.EmberwildBattleEffectTemplates;
 const storageKey='emberwild-battle-effects',choices=['full','simple','off'];
 const BURST_WINDOW_MS=50,STAGGER_STEP_MS=140,STAGGER_MAX_MS=450;
 let preference='full',frame=null,pending=null,owner=null,encounter=null,encounterMap=null,encounterBoss=false,sequence=0,staged=null,held=null,generation=0;
 let burstStart=-Infinity,burstAt=-Infinity,burstIndex=0,burstLastSource=null;
 const timers=new Set(),numberNodes=new Map();
 const numberLimit=128,smallScreen=matchMedia('(max-width: 600px)');
 const priority=e=>e.lethal?5:e.critical?4:e.kind==='heal'?3:['damage','absorb','shield','text'].includes(e.kind)?2:1;
 const rateScale=()=>battleRate>1?1/Math.max(1,Number(battleRate)||1):1;
 const staggerOffset=index=>index<=0?0:Math.min(Math.round(STAGGER_MAX_MS*rateScale()),Math.round(index*STAGGER_STEP_MS*rateScale()));
 function effectWeight(ctx,type){if(ctx?.periodic||type==='dot'||type==='regen')return 'passive';if(ctx?.actionKind==='basic')return 'basic';return 'skill';}
 function actorGroup(actor,passive){if(!frame||passive||!actor)return 0;const k=String(actor);if(!frame.actors.has(k))frame.actors.set(k,frame.actors.size);return frame.actors.get(k);}
 // Bounded, ordered resolved values; particles may coalesce, numbers never merge.
 function number(kind,target,amount,extra={}){
  if(!frame||!target||frame.context.mode==='settlement')return;
  const periodic=!!(extra.periodic??frame.context.periodic)||kind==='dot';
  const weight=extra.weight||(periodic||(kind==='heal'&&frame.context.mode==='regen')?'passive':frame.context.actionKind==='basic'?'basic':'skill');
  const actor=extra.source||(frame.context.source?String(id(frame.context.source)):null);
  const group=extra.group??actorGroup(actor,weight==='passive');
  const event={kind,target:String(target),amount,critical:!!frame.context.critical,periodic,weight,group,...extra};
  if(frame.numbers.length>=numberLimit){let i=0;for(let n=1;n<frame.numbers.length;n++)if(priority(frame.numbers[n])<priority(frame.numbers[i]))i=n;if(priority(event)<priority(frame.numbers[i]))return;frame.numbers.splice(i,1);}
  frame.numbers.push(event);
 }
 function later(fn,ms){const gen=generation;const timer=setTimeout(()=>{timers.delete(timer);if(gen!==generation)return;fn();},ms);timers.add(timer);return timer;}
 const activeNodes=new Map(),markedNodes=new Set(),motion=matchMedia('(prefers-reduced-motion: reduce)');
 try{const saved=localStorage.getItem(storageKey);if(choices.includes(saved))preference=saved;}catch{}
 // v0.160: damage number size, kept for this browser like the effects mode. [ordinary, critical] maximum font size in px.
 const NUMBER_SIZES={large:[28,38],medium:[22,30],small:[16,22]},numberSizeKey=storageKey+'.numberSize';let numberSize='medium';
 try{const saved=localStorage.getItem(numberSizeKey);if(Object.hasOwn(NUMBER_SIZES,saved))numberSize=saved;}catch{}
 const id=u=>u?.job!==undefined?heroKey(u):u?.id;
 const visible=()=>!!party&&tab==='battle'&&!document.hidden&&!$('modal')?.open&&!globalThis.isEmberwildTitleOpen?.()&&!globalThis.EmberwildOffline?.busy&&!party.offlineExploration?.receipt;
 const mode=()=>preference==='full'&&(motion.matches||battleRate>2)?'simple':preference;
 const control=u=>globalThis.EmberwildControlState?.states?.[u.id]||{};
 function shields(u){const proxy=frame?.context?.shieldProxy;return Math.max(0,Number(u.shield)||0)+Math.max(0,Number(proxy?.target===u?proxy.unit.hp:control(u).polymorph?.shield)||0);}
 function statuses(){
  const rows=new Map(),add=(key,target,polarity,ref,kind)=>rows.set(key,{target,polarity,ref,kind});
  for(const e of effects)if(e.until>partyClock)add(e,e.target,['weaken','fracture','damageAmp','followup','skillTaunt','slow','skillSlow'].includes(e.kind)?'debuff':'buff',e);
  for(const e of globalThis.EmberwildStatusCombatState?.pack().active||[])if(e.expiresClock>partyClock&&(e.remainingUses===null||e.remainingUses>0)){
   add(e.id,e.targetKey,globalThis.__EMBERWILD_STATUS_TEST_API.polarity(e.definition),e);
  }
  for(const u of foes)for(const [kind,v] of Object.entries(control(u)))if(v&&(v.turns===undefined||v.turns>0))add(u.id+':'+kind,u.id,kind==='rage'?'buff':'debuff',v,kind);
  return rows;
 }
 function units(){return [...heroes(),...foes];}
 function sample(){return new Map(units().map(u=>[u,{hp:u.hp,shield:shields(u)}]));}
 function enqueue(type,target,extra={}){
  if(!frame||!target)return;
  const periodic=!!(extra.periodic??frame.context.periodic)||type==='dot'||type==='regen';
  const weight=extra.weight||effectWeight(frame.context,type);
  const source=extra.source!==undefined?extra.source:(frame.context.source?String(id(frame.context.source)):null);
  const actor=source||(type==='cast'?String(target):null);
  const group=extra.group??actorGroup(actor,weight==='passive');
  const key=String(target)+'|'+type+'|'+group;
  // Coalesce repeated multi-hit particles per unit/type/actor group, keeping the latest
  // occurrence in resolution order. Later AoE targets, distinct same-tick actors and shield breaks survive.
  frame.events.delete(key);
  if(frame.events.size>=256)frame.events.delete(frame.events.keys().next().value);
  frame.events.set(key,{type,target:String(target),critical:!!frame.context.critical,periodic,weight,group,source,category:eventCategory(type),...extra});
 }
 function attackMeta(ctx){
  if(T)return T.resolveAttack(ctx);
  const element=ctx.element;
  if(element&&element!=='physical')return {type:['fire','ice','lightning','thunder','wind','light','shadow'].includes(element)?(element==='thunder'?'lightning':element):'magic',template:'elemental',variant:'basic',element,job:ctx.job??null};
  return {type:ctx.ranged?'ranged':element==='physical'?'slash':'impact',template:ctx.ranged?'arrow':element==='physical'?'slash':'impact',variant:'basic',element:element||null,job:ctx.job??null};
 }
 function checkpoint(){
  if(!frame)return;
  const ctx=frame.context;
  const sourceJob=Number.isInteger(ctx.job)?ctx.job:Number.isInteger(ctx.source?.job)?ctx.source.job:null;
  const atk=attackMeta(ctx);
  for(const u of units()){
   const before=frame.vitals.get(u),after={hp:u.hp,shield:shields(u)};frame.vitals.set(u,after);if(!before||ctx.mode==='settlement')continue;
   const target=id(u);if(!target)continue;
   if(after.shield>before.shield){const w=effectWeight(ctx,'shield');enqueue('shield',target,{template:'shield',variant:ctx.actionKind==='skill'?'barrier':'basic',element:ctx.element||null,job:sourceJob,weight:w});number('shield',target,after.shield-before.shield,{weight:w});}
   if(after.shield<before.shield){
    const hit=ctx.mode==='damage',w=effectWeight(ctx,hit?'absorb':'dissolve');enqueue(hit?'absorb':'dissolve',target,hit?{attackTemplate:atk.template,attackElement:atk.element,attackJob:sourceJob,weight:w}:{weight:w});if(hit)number('absorb',target,before.shield-after.shield,{weight:w});
    if(hit&&after.shield<=0)enqueue('break',target,{weight:w});
   }
   if(after.hp<before.hp){
    const w=effectWeight(ctx,ctx.periodic?'dot':atk.type);
    number(ctx.periodic?'dot':'damage',target,before.hp-after.hp,{lethal:after.hp<=0,weight:w});
    enqueue(ctx.periodic?'dot':atk.type,target,ctx.periodic?{element:ctx.element||null,weight:'passive'}:{template:atk.template,variant:atk.variant,element:atk.element,job:atk.job,weight:w});
    if(!ctx.periodic)enqueue('hit',target,{weight:w});
   }else if(after.hp>before.hp){
    const kind=ctx.mode==='potion'?'potion':ctx.mode==='damage'||ctx.effect==='drain'?'drain':ctx.mode==='regen'?'regen':'heal';
    const passive=kind==='regen'||!!ctx.periodic,w=passive?'passive':ctx.actionKind==='basic'?'basic':'skill';
    number('heal',target,after.hp-before.hp,{critical:false,periodic:passive,weight:w});
    enqueue(kind,target,{template:'heal',variant:kind==='regen'?'regen':kind==='drain'?'drain':ctx.targetMode==='allies'?'aoe':'basic',element:ctx.element||null,job:sourceJob,weight:w,...(kind==='regen'?{label:'+'+Math.max(1,Math.round(after.hp-before.hp))+' HP'}:{})});
   }
   // A shield-only attack has an impact on the shield, never a red HP hit.

  }
  const next=statuses();
  for(const [key,row] of next)if(frame.statuses.get(key)?.ref!==row.ref&&row.polarity!=='neutral'){
   const unit=units().find(u=>String(id(u))===String(row.target));
   if(unit?.hp>0)enqueue(row.polarity,row.target,{element:ctx.element||null,job:sourceJob});
  }
  frame.statuses=next;
 }
 function scope(context,fn){
  if(!frame)return fn();
  checkpoint();const current=frame,old=current.context;if(context.mode==='settlement')current.terminalVitals=sample();current.context={...old,...context};
  try{return fn();}finally{if(frame===current){checkpoint();current.context=old;}}
 }
 // v0.094: HP written inside quiet() (per-second recovery regeneration) plays no effect. Only the HP baseline of the
 // open frame moves by the same amount; no checkpoint runs, so earlier pending changes and combat state are untouched.
 function quiet(fn){
  if(!frame)return fn();
  const before=new Map(units().map(u=>[u,u.hp]));
  try{return fn();}finally{if(frame)for(const [u,hp] of before){const row=frame.vitals.get(u);if(row&&u.hp!==hp)frame.vitals.set(u,{...row,hp:row.hp+(u.hp-hp)});}}
 }
 function begin(){
  pending=null;
  if(preference==='off'||!visible()){if(timers.size||staged||held||activeNodes.size||numberNodes.size)clear();frame=null;return;}
  owner=party;encounter=foes;encounterMap=party?.map??null;encounterBoss=!!party?.bossChallenge?.active;
  frame={events:new Map(),numbers:[],actors:new Map(),initial:sample(),vitals:sample(),statuses:statuses(),context:{mode:'regen'},at:performance.now(),owner:party,encounter:foes};
 }
 function end(){if(!frame)return;checkpoint();if(frame.events.size||frame.numbers.length)pending=frame;frame=null;}
 function result(type,target,source,details={}){
  if(!frame)return;
  if(type==='resolved'){
   const proxy=frame.context.shieldProxy;if(proxy?.unit===target)target=proxy.target;
   const before=frame.vitals.get(target);
   // Called at the existing resolver's HP write, before lifesteal, retaliation or recovery procs.
   const context=frame.context;frame.context={...context,critical:!!details.critical};checkpoint();frame.context=context;
   if(before?.hp>0&&target.hp===before.hp&&shields(target)===before.shield){number('text',id(target),null,{label:'0',critical:false});enqueue('zero',id(target),{category:'shield'});}
   return;
  }
  if(['evade','resist','miss','immune','block'].includes(type))number('text',id(target),null,{label:details.label||({evade:'閃避',resist:'抵抗',miss:'未命中',immune:'免疫',block:'格擋'}[type]),critical:false});
  const extra={...details,source:source?id(source):null};
  if(type==='evade'){const atk=attackMeta({...frame.context,source:source||frame.context.source,job:Number.isInteger(source?.job)?source.job:frame.context.job});extra.attackTemplate=atk.template;extra.attackElement=atk.element;extra.attackJob=atk.job;}
  enqueue(type,id(target),extra);
 }
 function cleanNode(node){const entries=activeNodes.get(node);if(entries)for(const row of entries.values()){clearTimeout(row.timer);timers.delete(row.timer);row.element.remove();}activeNodes.delete(node);}
 function clearNumbers(node){const entries=numberNodes.get(node);if(entries)for(const row of entries.values())row.remove();numberNodes.delete(node);node.querySelector(':scope > .battle-number-layer')?.remove();}
 function clear(options={}){
  const keepFrame=!!options?.keepFrame&&!!frame&&!frame.events.size&&!frame.numbers.length;
  generation++;
  for(const node of numberNodes.keys())clearNumbers(node);
  if(!keepFrame)frame=null;
  pending=null;staged=null;held=null;
  burstStart=-Infinity;burstAt=-Infinity;burstIndex=0;burstLastSource=null;
  for(const t of timers)clearTimeout(t);timers.clear();
  for(const node of activeNodes.keys())cleanNode(node);
  for(const node of markedNodes){node.querySelector(':scope > .battle-fx-status')?.remove();delete node.dataset.fxShield;}
  markedNodes.clear();
  if(!keepFrame){owner=null;encounter=null;encounterMap=null;encounterBoss=false;}
 }
 const palette=T?.CATEGORY_PALETTES||{damage:{color:'#ff796f',rgb:'255,121,111'},buff:{color:'#f4d58b',rgb:'244,213,139'},shield:{color:'#f2f5ff',rgb:'242,245,255'},recovery:{color:'#87efad',rgb:'135,239,173'},debuff:{color:'#c495f0',rgb:'196,149,240'}};
 function eventCategory(type){
  if(['shield','absorb','break','dissolve','shield-impact','evade','resist'].includes(type))return 'shield';
  if(['heal','regen','potion','drain'].includes(type))return 'recovery';
  if(['debuff','skip','polymorph','freeze','frost','fear','tauntRage'].includes(type))return 'debuff';
  return ['buff','rage','cast'].includes(type)?'buff':'damage';
 }
 function castCategory(sk){
  const effect=sk?.[5]||sk?.effect||sk?.kind,meta=sk?.[6]||sk?.meta||sk;
  if(['damage','drain'].includes(effect))return 'damage';
  if(['heal','regen','revive'].includes(effect))return 'recovery';
  if(effect==='shield')return 'shield';
  if(effect==='applyStatus'){const api=globalThis.__EMBERWILD_STATUS_TEST_API,def=api?.definitions?.find(d=>d.id===meta?.statusId);return api?.polarity(def)==='debuff'?'debuff':'buff';}
  return ['polymorph','freeze','frost','fear','tauntRage','slow','skillSlow','weaken','fracture','damageAmp','followup'].includes(effect)?'debuff':'buff';
 }
 function persistentArt(tag){
  if(T)return T.resolveVisual({type:tag,category:tag==='shield'?'shield':tag==='buff'||tag==='rage'?'buff':'debuff'}).svg;
  return '<circle cx="32" cy="32" r="23"/>';
 }
 function play(node,event,sourceNode){
  let entries=activeNodes.get(node);if(!entries){entries=new Map();activeNodes.set(node,entries);}
  const type=event.type,weight=event.weight||(event.periodic||type==='dot'||type==='regen'?'passive':'skill');
  const channel=type==='skip'?'control':type==='critical'?'critical':type==='dot'?'dot':type==='break'?'break':['heal','regen','potion','drain'].includes(type)?'recovery':['shield','absorb','break','dissolve','shield-impact'].includes(type)?'shield':type==='hit'?'hit':['buff','debuff'].includes(type)?type:type==='cast'?'cast':'action';
  // Two overlapping occurrences per channel survive; a third replaces only the oldest.
  const peers=[...entries].filter(([,row])=>row.channel===channel);
  if(peers.length>=2){const [key,old]=peers[0];clearTimeout(old.timer);timers.delete(old.timer);old.element.remove();entries.delete(key);}
  const eventKey=++sequence;
  const category=event.category||eventCategory(type);
  const visual=T?T.resolveVisual({...event,type,category}):{template:type,variant:'basic',element:event.element||null,job:event.job??null,...palette[category],svg:persistentArt(type),glyph:'fx-impact',motion:'fx-ring',projectile:'none'};
  const element=document.createElement('span');
  element.className='battle-fx battle-fx-'+type+' battle-fx-tpl-'+visual.template+(visual.variant&&visual.variant!=='basic'?' battle-fx-var-'+visual.variant:'')+(node.dataset.combatId?' battle-fx-health':'');
  element.dataset.fx=type;element.dataset.fxCategory=category;element.dataset.fxTemplate=visual.template;element.dataset.fxVariant=visual.variant||'basic';element.dataset.fxWeight=weight;
  if(visual.element)element.dataset.fxElement=visual.element;
  if(Number.isInteger(visual.job))element.dataset.fxJob=String(visual.job);
  element.dataset.event=event.eventId||'';element.dataset.critical=String(!!event.critical);if(event.label)element.dataset.skill=event.label;element.dataset.detail=mode();element.setAttribute('aria-hidden','true');
  const base=type==='cast'?(event.important?850:650):['buff','debuff'].includes(type)?750:['heal','regen','potion','drain','shield'].includes(type)?650:['slash','ranged','impact','hit','evade','resist','absorb','dot','critical'].includes(type)?500:600;
  const duration=Math.round(base*(battleRate===1?1.5:battleRate===2?.82:1));
  if(type==='hit'||type==='evade')node.style.setProperty('--fx-portrait-time',duration+'ms');
  element.style.setProperty('--fx-time',duration+'ms');
  element.style.setProperty('--fx-color',visual.color);element.style.setProperty('--fx-rgb',visual.rgb);
  element.style.setProperty('--fx-accent',visual.accent||visual.color);element.style.setProperty('--fx-accent-rgb',visual.accentRgb||visual.rgb);
  element.style.setProperty('--fx-direction',String(++sequence%2?-1:1));
  if(visual.glyph&&mode()==='full'&&weight!=='passive')element.style.setProperty('--fx-glyph',visual.glyph);
  element.innerHTML='<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+visual.svg+'</svg>';
  const label=weight==='passive'?'':(event.label||({critical:'暴擊',evade:'閃避',resist:'抵抗',skip:'無法行動',absorb:'格擋',heal:'治療',shield:'護盾',buff:'增益',debuff:'減益',dot:'持續傷害'}[type])||(event.critical?'暴擊':''));
  if(label){const text=document.createElement('b');text.textContent=label;element.append(text);}
  const hasProjectile=weight!=='passive'&&(visual.projectile&&visual.projectile!=='none'||['fire','ice','lightning','wind','light','shadow','magic','ranged'].includes(type));
  if(mode()==='full'&&sourceNode&&sourceNode!==node&&hasProjectile&&type!=='cast'&&type!=='attack'){
   const a=sourceNode.getBoundingClientRect(),b=node.getBoundingClientRect(),dx=a.x-b.x,dy=a.y-b.y,length=Math.hypot(dx,dy)||1;
   element.style.setProperty('--fx-from-x',Math.round(dx/length*24)+'px');element.style.setProperty('--fx-from-y',Math.round(dy/length*24)+'px');
   element.style.setProperty('--fx-angle',Math.round(Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI)+'deg');
   const trail=document.createElement('i');trail.className='battle-fx-projectile';trail.dataset.projectile=visual.projectile&&visual.projectile!=='none'?visual.projectile:'orb';element.append(trail);
  }
  node.append(element);
  const row={element,timer:null,channel},remove=()=>{if(entries.get(eventKey)!==row)return;clearTimeout(row.timer);timers.delete(row.timer);element.remove();entries.delete(eventKey);if(!entries.size)activeNodes.delete(node);};
  row.timer=later(remove,duration+80);entries.set(eventKey,row);element.addEventListener('animationend',e=>{if(e.target===element)remove();});
 }
 // One centered number surface per combat individual, sized against the whole card.
 function playNumber(node,event){
  const simple=mode()==='simple',limit=smallScreen.matches||simple?32:64,perTarget=simple?2:3;
  const weight=event.weight||(event.periodic||event.kind==='dot'?'passive':'skill');
  const all=[...numberNodes.values()].flatMap(rows=>[...rows.values()]),peers=[...(numberNodes.get(node)?.values()||[])];
  for(const candidates of [peers.length>=perTarget?peers:[],all.length>=limit?all:[]])if(candidates.length){
   const victim=candidates.reduce((a,b)=>priority(a.event)<=priority(b.event)?a:b);
   if(priority(event)<priority(victim.event))return;victim.remove();
  }
  let entries=numberNodes.get(node);if(!entries){entries=new Map();numberNodes.set(node,entries);}
  let layer=node.querySelector(':scope > .battle-number-layer');
  if(!layer){layer=document.createElement('span');layer.className='battle-number-layer';layer.setAttribute('aria-hidden','true');node.append(layer);}
  const used=new Set([...entries.values()].map(row=>row.slot)),slot=Array.from({length:perTarget},(_,i)=>i).find(i=>!used.has(i))??0;
  const key=++sequence,element=document.createElement('b'),lane=slot===0?0:slot===1?-1:1;
  element.className='battle-number';element.dataset.kind=event.kind;element.dataset.critical=String(event.critical);element.dataset.detail=simple?'simple':'full';element.dataset.target=event.target;element.dataset.weight=weight;
  if(event.amount!==null)element.dataset.amount=String(event.amount);
  const value=event.amount===null?'':event.amount.toLocaleString('en-US',{maximumFractionDigits:8});
  element.textContent=event.label||(['heal','shield'].includes(event.kind)?'+'+value:value);
  element.dataset.caption=event.kind==='absorb'?'吸收':event.kind==='shield'?'護盾':'';
  const duration=simple?620:weight==='passive'?760:event.critical?900:840;
  element.style.setProperty('--number-time',duration+'ms');element.style.setProperty('--number-lane',lane);
  // The number leaves the card upwards: it travels most of the card's height from the centre before it is gone.
  element.style.setProperty('--number-rise',Math.max(24,Math.round((node.offsetHeight||64)*(weight==='passive'?.65:.8)))+'px');
  layer.append(element);
  // Measure the rendered text and size it against the card. Ordinary numbers are about 30% smaller than a critical hit, which keeps the large size.
  element.style.fontSize='100px';
  const width=element.offsetWidth||100;
  const ratio=event.critical?.64:weight==='passive'?.31:event.kind==='dot'?.31:.39;
  // Include the card's reserved scrollbar gutter in its visible width.
  // v0.160: capped by the player's number size (Settings → 傷害數字大小), so wide desktop cards do not draw numbers several times the card text.
  const cap=NUMBER_SIZES[numberSize]||NUMBER_SIZES.medium,baseCap=event.critical?cap[1]:weight==='passive'?Math.round(cap[0]*.78):cap[0],size=Math.min(baseCap,100*node.offsetWidth*ratio/width);
  element.style.fontSize=size+'px';
  const renderedWidth=width*size/100,maxShift=Math.max(0,Math.floor((node.offsetWidth-renderedWidth)/2)-4),rawShift=slot===0?0:slot===1?-14:14;
  element.style.setProperty('--number-offset-x',Math.max(-maxShift,Math.min(maxShift,rawShift))+'px');
  // Keep large single digits inside short cards without narrowing their width.
  const height=size*.9,compression=Math.min(1,Math.max(1,layer.clientHeight-36)/height);
  element.style.setProperty('--number-compression',compression);
  element.style.setProperty('--number-lane-step',Math.max(0,Math.min(28,Math.floor((layer.clientHeight-height*compression)/2-8)))+'px');
  const row={event,slot,timer:null,remove:()=>{if(!entries.has(key))return;clearTimeout(row.timer);timers.delete(row.timer);element.remove();entries.delete(key);if(!entries.size){numberNodes.delete(node);layer.remove();}}};
  entries.set(key,row);row.timer=later(row.remove,duration+80);element.addEventListener('animationend',e=>{if(e.target===element)row.remove();});
 }
 function collectSurfaces(){
  const nodes=new Map();document.querySelectorAll('#battleAllyIcons .unit [data-hero-id],#battleEnemyIcons .unit [data-enemy-id]').forEach(node=>nodes.set(node.dataset.heroId||node.dataset.enemyId,node));
  const healthNodes=new Map();document.querySelectorAll('.squad-field .unit[data-combat-id]').forEach(node=>healthNodes.set(node.dataset.combatId,node));
  return {nodes,healthNodes};
 }
 function sync(s){
  const mapChanged=encounterMap!==null&&(party?.map??null)!==encounterMap;
  const bossChanged=encounter!==null&&!!party?.bossChallenge?.active!==encounterBoss;
  if(preference==='off'||!visible()||owner&&owner!==party||mapChanged||bossChanged||(staged&&staged.encounter!==foes&&!held)){clear();return;}
  for(const node of activeNodes.keys())if(!node.isConnected)cleanNode(node);
  for(const node of numberNodes.keys())if(!node.isConnected)clearNumbers(node);
  for(const node of markedNodes)if(!node.isConnected){node.querySelector(':scope > .battle-fx-status')?.remove();delete node.dataset.fxShield;markedNodes.delete(node);}
  const rows=[...s.allies,...s.units],byId=new Map(rows.map(row=>[String(row.id),row]));
  const {nodes,healthNodes}=collectSurfaces();
  const currentStatuses=statuses();
  // Persistent layers reflect authoritative state, not animation timeouts. The
  // portrait and HP card share the exact same labels and disappear on expiry,
  // shield exhaustion, control removal, death or encounter cleanup.
  const statusNames={shield:'護盾',buff:'增益',debuff:'減益',polymorph:'變形',freeze:'冰凍',frost:'結霜',rage:'狂暴',fear:'恐懼',tauntRage:'嘲諷'};
  for(const [key,portrait] of nodes){
   const row=byId.get(key),active=[...currentStatuses.values()].filter(x=>String(x.target)===key),tags=new Set(active.map(x=>x.polarity));
   const labels=row?.alive?[(row.shield??shields(row.unit))>0?'shield':null,tags.has('buff')?'buff':null,tags.has('debuff')?'debuff':null,...new Set(active.map(x=>x.kind).filter(Boolean))].filter(Boolean):[];
   for(const node of [portrait,healthNodes.get(key)].filter(Boolean)){
    let badge=node.querySelector(':scope > .battle-fx-status');
    if(labels.includes('shield'))node.dataset.fxShield='true';else delete node.dataset.fxShield;
    if(!labels.length){badge?.remove();markedNodes.delete(node);continue;}
    markedNodes.add(node);
    if(!badge){badge=document.createElement('span');badge.className='battle-fx-status';badge.setAttribute('role','img');node.append(badge);}
    badge.dataset.detail=mode();badge.setAttribute('aria-label',labels.map(tag=>statusNames[tag]||tag).join('、'));
    const existing=new Map([...badge.children].map(n=>[n.dataset.fxPersistent,n]));
    for(const tag of labels){
     let layer=existing.get(tag);existing.delete(tag);
     if(!layer){layer=document.createElement('i');layer.className='fx-status-'+tag;layer.dataset.fxPersistent=tag;layer.dataset.fxLayer=tag==='shield'?'protection':tag==='buff'?'enhancement':tag==='debuff'?'affliction':'control';layer.title=statusNames[tag]||tag;layer.innerHTML='<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+persistentArt(tag)+'</svg>';badge.append(layer);}
     const category=tag==='shield'?'shield':tag==='buff'||tag==='rage'?'buff':'debuff';layer.dataset.fxCategory=category;layer.style.setProperty('--fx-color',palette[category].color);layer.style.setProperty('--fx-rgb',palette[category].rgb);
    }
    for(const layer of existing.values())layer.remove();
   }
  }
  paintVitals(s);
  if(!staged||staged.played)return;
  const batch=staged;batch.played=true;
  const events=[...batch.events.values()];
  const groups=new Map();
  const ensureGroup=g=>{let row=groups.get(g);if(!row){row={group:g,events:[],numbers:[]};groups.set(g,row);}return row;};
  for(const ev of events)ensureGroup(ev.group||0).events.push(ev);
  for(const num of batch.numbers)ensureGroup(num.group||0).numbers.push(num);
  const ordered=[...groups.values()].sort((a,b)=>a.group-b.group);
  const batchGen=generation;
  const canRun=()=>batchGen===generation&&visible()&&(batch.encounter===foes||held?.encounter===batch.encounter);
  const runGroup=(gRow,groupEventId,isPrimary)=>{
   if(!canRun())return;
   const live=collectSurfaces();
   const playUnit=(key,event,sourceKey)=>{for(const surfaces of [live.nodes,live.healthNodes]){const node=surfaces.get(key);if(node)play(node,event,surfaces.get(sourceKey));}};
   const playEvent=event=>playUnit(event.target,event,event.source);
   const sources=new Set(gRow.events.filter(e=>e.type==='cast').map(e=>e.target));
   for(const event of gRow.events)if(event.weight!=='passive'&&!sources.has(event.source)&&live.nodes.has(event.source)&&event.source!==event.target&&(event.category==='damage'&&!['critical','dot'].includes(event.type)||['evade','absorb','shield-impact'].includes(event.type))){
    sources.add(event.source);playEvent({target:event.source,type:'attack',category:'damage',weight:event.weight||'skill',template:event.attackTemplate||event.template,variant:event.variant||'basic',element:event.attackElement||event.element,job:event.attackJob??event.job,eventId:groupEventId});
   }
   for(const event of gRow.events){event.eventId=groupEventId;if(event.type==='cast')playEvent(event);}
   let groupImpacted=false;
   const groupImpact=()=>{
    if(groupImpacted||!canRun())return;
    groupImpacted=true;
    const targetSurfaces=collectSurfaces();
    const fireUnit=(key,event,sourceKey)=>{for(const surfaces of [targetSurfaces.nodes,targetSurfaces.healthNodes]){const node=surfaces.get(key);if(node)play(node,event,surfaces.get(sourceKey));}};
    if(isPrimary&&!batch.impacted){batch.impacted=true;if(staged===batch)EmberwildBattleSummary.sync({animate:false});}
    for(const event of gRow.events)if(!['cast','zero'].includes(event.type)&&byId.has(event.target))fireUnit(event.target,event,event.source);
    for(const event of gRow.numbers){const node=targetSurfaces.healthNodes.get(event.target);if(node&&byId.has(event.target))playNumber(node,event);}
   };
   const hasCast=gRow.events.some(e=>e.type==='cast');
   const castDelay=hasCast?(battleRate===2?130:190):0;
   if(isPrimary)batch.commitImpact=groupImpact;
   if(castDelay)later(groupImpact,castDelay);else groupImpact();
  };
  ordered.forEach((gRow,idx)=>{
   const passiveOnly=gRow.events.every(e=>e.weight==='passive')&&gRow.numbers.every(n=>n.weight==='passive');
   const offset=passiveOnly&&idx===0?0:staggerOffset((batch.baseStagger||0)+idx);
   const groupEventId=batch.eventId+(gRow.group?'-'+gRow.group:'');
   const isPrimary=idx===0;
   if(offset>0)later(()=>runGroup(gRow,groupEventId,isPrimary),offset);
   else runGroup(gRow,groupEventId,isPrimary);
  });
 }
 // Presentation timestamps never feed the shared simulation clock or saves.
 function present(s){
  if(pending&&pending.owner===party){
   const next=pending;pending=null;
   const now=performance.now();
   const nextEvents=[...next.events.values()];
   const passiveOnly=nextEvents.every(e=>e.weight==='passive')&&next.numbers.every(n=>n.weight==='passive');
   const actorKeys=next.actors?[...next.actors.keys()]:[];
   const firstActor=actorKeys[0]||null,lastActor=actorKeys.at(-1)||firstActor;
   const elapsed=now-burstAt,windowElapsed=now-burstStart;
   const capMs=Math.round(STAGGER_MAX_MS*rateScale());
   let baseStagger=0;
   if(!passiveOnly){
    const inBurst=elapsed>=0&&elapsed<=BURST_WINDOW_MS&&windowElapsed<=capMs&&(elapsed>0||(firstActor&&burstLastSource&&firstActor!==burstLastSource));
    if(inBurst){burstIndex+=1;baseStagger=burstIndex;}else{burstStart=now;burstIndex=0;baseStagger=0;}
    burstAt=now;
    burstIndex+=Math.max(0,actorKeys.length-1);
    burstLastSource=lastActor||burstLastSource;
   }
   staged=next;
   staged.baseStagger=baseStagger;
   const primaryGroup=Math.min(0,...nextEvents.map(e=>e.group||0));
   const primaryHasCast=nextEvents.some(e=>(e.group||0)===primaryGroup&&e.type==='cast');
   staged.delay=baseStagger===0&&primaryHasCast?(battleRate===2?130:190):0;
   const groupCount=Math.max(1,new Set([...nextEvents.map(e=>e.group||0),...next.numbers.map(n=>n.group||0)]).size);
   staged.maxStagger=passiveOnly?0:staggerOffset(baseStagger+groupCount-1);
   staged.eventId=String(++sequence);staged.started=now;
   if(s.result&&staged.terminalVitals){const final=row=>{const v=staged.terminalVitals.get(row.unit);return v?{...row,hp:v.hp,shield:v.shield,alive:v.hp>0}:row;};s={...s,allies:s.allies.map(final),units:s.units.map(final)};}
   if(s.result){held={snapshot:s,until:staged.started+staged.delay+staged.maxStagger+(battleRate===2?700:850),encounter:staged.encounter};
    const hold=held;later(()=>{if(held!==hold)return;held=null;if(visible())render();},held.until-staged.started);
   }
  }
  if(held&&performance.now()<held.until)s=held.snapshot;
  if(staged&&!staged.impacted&&staged.delay){
   const project=row=>{const v=staged.initial.get(row.unit);return v?{...row,hp:v.hp,shield:v.shield,alive:v.hp>0}:row;};
   const units=s.units.map(project),allies=s.allies.map(project),hp=units.reduce((n,r)=>n+r.hp,0);
   return {...s,units,allies,hp,percent:s.max?hp/s.max*100:0,alive:units.filter(r=>r.alive).length,result:null};
  }
  return s;
 }
 function paintVitals(s){
  for(const row of [...s.allies,...s.units]){
   const card=[...document.querySelectorAll('.squad-field .unit[data-combat-id]')].find(n=>n.dataset.combatId===String(row.id));if(!card)continue;
   const before=staged&&!staged.impacted&&staged.delay?staged.initial.get(row.unit):null;
   const hp=before?.hp??row.hp??row.unit.hp,max=row.max??stats(row.unit).hp,shield=before?.shield??row.shield??shields(row.unit);
   const hpText=card.querySelector('.unit-numbers > span:first-child b');if(hpText)hpText.textContent=Math.ceil(hp)+' / '+Math.ceil(max);
   const bar=card.querySelector('.battle-health-bar');
   if(bar){
    const safeMax=Math.max(1,Number(max)||1),safeHp=Math.max(0,Math.min(safeMax,Number(hp)||0)),safeShield=Math.max(0,Number(shield)||0);
    const hpPct=Math.max(0,Math.min(100,safeHp/safeMax*100)),shieldPct=Math.max(0,Math.min(100,safeShield/safeMax*100));
    const hpFill=bar.querySelector('.battle-health-fill');
    if(hpFill){
     const label='生命 '+Math.ceil(safeHp)+' / '+Math.ceil(safeMax)+(safeShield>0?'，護盾 '+Math.ceil(safeShield):'');
     if(bar.getAttribute('aria-label')!==label)bar.setAttribute('aria-label',label);
     const hpWidth=hpPct+'%';if(hpFill.style.width!==hpWidth)hpFill.style.width=hpWidth;
     let shieldFill=bar.querySelector('.battle-shield-fill');
     if(shieldPct>0){
      if(!shieldFill){shieldFill=document.createElement('i');shieldFill.className='battle-shield-fill';bar.append(shieldFill);}
      const shieldWidth=shieldPct+'%';if(shieldFill.style.width!==shieldWidth)shieldFill.style.width=shieldWidth;
     }else if(shieldFill)shieldFill.remove();
    }else{const box=document.createElement('div');box.innerHTML=battleHealthMeter(hp,max,shield);if(bar.outerHTML!==box.firstChild.outerHTML)bar.replaceWith(box.firstChild);}
   }
   card.classList.toggle('fallen',hp<=0);
   const icon=card.querySelector('.battle-enemy-icon');icon?.classList.toggle('is-dead',hp<=0);
   const second=card.querySelector('.unit-numbers > span:nth-child(2) b');if(second)second.textContent=Math.round(shield);
   const title=card.querySelector('.unit-title > span');if(title){const kind=row.unit.job!==undefined?'出戰':row.unit.kind==='elite'?'菁英':['boss','final'].includes(row.unit.kind)?'首領':'普通';title.textContent=(hp<=0?(row.unit.job!==undefined?'倒下':'已擊敗'):kind);}
  }
 }

 function skillScope(h,kind,i){
  const def=globalThis.__EMBERWILD_SKILLS?.byPosition?.(h?.job,kind,i)||null;
  const raw=kind==='core'?CLASSES[h?.job]?.skills?.[i]:SUPPORT[h?.job]?.[i];
  const effect=def?.effect||def?.kind||(kind==='core'?raw?.[5]:raw?.kind)||'';
  const element=kind==='core'?coreSkillElement(h.job,i):(def?.element||raw?.element||null);
  const targetMode=def?.target||def?.meta?.target||(kind==='support'?raw?.target:'')||'';
  return {
   source:h,job:h?.job,actionKind:kind==='core'?'skill':'support',skill:def||raw,
   skillName:def?.name||(kind==='core'?raw?.[0]:raw?.name)||'',skillId:def?.id||'',targetMode,
   fxTemplate:def?.fxTemplate||def?.meta?.fxTemplate||null,
   mode:kind==='core'&&['damage','drain'].includes(effect)?'damage':'skill',
   element,effect,ranged:h?.job===2
  };
 }

 function wrap(name,context){const base=globalThis[name];if(typeof base!=='function')return;globalThis[name]=function(...args){if(!frame)return base.apply(this,args);return scope(context(...args),()=>base.apply(this,args));};}
 wrap('performHeroBasic',h=>({source:h,job:h?.job,actionKind:'basic',skill:null,skillName:'',skillId:'',fxTemplate:null,targetMode:'enemy',mode:'damage',element:weaponElement(h),ranged:h?.job===2}));
 wrap('performEnemyBasic',e=>({source:e,job:null,actionKind:'basic',skill:null,skillName:'',skillId:'',fxTemplate:null,mode:'damage',element:e?.element}));
 wrap('resolveHit',(e,amount,h,element,critical)=>({source:h,...(Number.isInteger(h?.job)?{job:h.job}:{}),mode:'damage',element,critical}));
 wrap('sharedEnemySkillDamage',(e,h,amount,element)=>({source:e,job:null,mode:'damage',element}));
 wrap('castPartySkill',(h,i)=>skillScope(h,'core',i));
 wrap('castEnemySharedSkill',(e,sk)=>({source:e,job:null,actionKind:'skill',skill:sk,skillName:sk?.name||'',skillId:sk?.id||'',targetMode:sk?.maxTargets>1?'enemies':'enemy',fxTemplate:sk?.fxTemplate||sk?.meta?.fxTemplate||null,mode:['damage','drain'].includes(sk?.effect)?'damage':'skill',element:sk?.element,effect:sk?.effect}));
 wrap('castSupport',(h,i)=>skillScope(h,'support',i));
 wrap('potion',()=>({source:state,mode:'potion',element:null}));
 wrap('refillParty',()=>({mode:'settlement'}));
 wrap('applyPureShield',()=>({mode:'shield'}));
 // Cast glows are derived only from successful casts, never attempted cooldowns.
 for(const name of ['castPartySkill','castEnemySharedSkill','castSupport']){const base=globalThis[name];globalThis[name]=function(...args){const out=base.apply(this,args);if(frame&&out!==false){const source=args[0],sk=name==='castPartySkill'?CLASSES[source.job]?.skills?.[args[1]]:name==='castSupport'?SUPPORT[source.job]?.[args[1]]:args[1];const ctx=name==='castPartySkill'?skillScope(source,'core',args[1]):name==='castSupport'?skillScope(source,'support',args[1]):{source,job:null,actionKind:'skill',skill:sk,skillName:sk?.name||'',effect:sk?.effect,element:sk?.element,targetMode:sk?.maxTargets>1?'enemies':'enemy',fxTemplate:sk?.fxTemplate||sk?.meta?.fxTemplate||null};const resolved=T?T.resolveSkillTemplate(ctx):null;enqueue('cast',id(source),{category:castCategory(sk),weight:'skill',label:ctx.skillName||sk?.name||sk?.[0]||'技能',template:resolved?.template||null,variant:resolved?.variant||'basic',element:resolved?.element||ctx.element||null,job:resolved?.job??ctx.job??null,important:name==='castPartySkill'&&source.job===1&&(sk?.[0]==='魔爆'||sk?.name==='魔爆')});}return out;};}
 for(const name of ['resetEncounter','resetSession','loadParty','stopTeamExploration','chooseMap','leaveBossChallenge','startBossChallenge','changeDifficulty']){const base=globalThis[name];if(typeof base==='function')globalThis[name]=function(...args){clear();return base.apply(this,args);};}
 // The seconds timeline spawns the next group and may cast an instant skill in the same step.
 // A frame that has not recorded anything yet belongs to the new encounter: rebind it and take
 // fresh pre-impact samples, or sync() treats its whole batch as a stale encounter and clears it.
 const spawnBase=spawnGroup;spawnGroup=function(...args){
  const out=spawnBase.apply(this,args);
  if(frame&&!frame.events.size&&!frame.numbers.length&&frame.encounter!==foes&&frame.owner===party){clear({keepFrame:true});frame.encounter=foes;encounter=foes;encounterMap=party?.map??null;encounterBoss=!!party?.bossChallenge?.active;frame.initial=sample();frame.vitals=sample();frame.statuses=statuses();}
  return out;
 };
 globalThis.EmberwildBattleEffects={begin,end,scope,quiet,result,sync,clear,present,templates:T,registerTemplate:(key,spec)=>T?.registerTemplate(key,spec)||null,listTemplates:()=>T?.listTemplates()||[],get holdingEncounter(){return !!held&&held.encounter!==foes&&performance.now()<held.until;},get capturing(){return !!frame;},get preference(){return preference;},get pendingEvents(){return pending?[...pending.events.values()].map(e=>({...e})):[];},get pendingNumbers(){return pending?pending.numbers.map(e=>({...e})):[];},get numberCount(){return [...numberNodes.values()].reduce((n,m)=>n+m.size,0);},get activeCount(){return [...activeNodes.values()].reduce((n,m)=>n+m.size,0);},get pendingTimerCount(){return timers.size;}};
 globalThis.setBattleEffects=function(value){if(!choices.includes(value))return false;preference=value;clear();try{localStorage.setItem(storageKey,value);}catch{toast('特效已套用，但瀏覽器無法保存設定。');}document.querySelectorAll('[data-battle-effects]').forEach(select=>select.value=value);EmberwildBattleSummary.sync({animate:false});return true;};
 globalThis.setBattleNumberSize=function(value){if(!Object.hasOwn(NUMBER_SIZES,value))return false;numberSize=value;try{localStorage.setItem(numberSizeKey,value);}catch{toast('數字大小已套用，但瀏覽器無法保存設定。');}document.querySelectorAll('[data-battle-number-size]').forEach(select=>select.value=value);return true;};
 globalThis.battleNumberSize=()=>numberSize;
 const numberSizeOptionsView=()=>'<section class="panel option-row"><div><h2>傷害數字大小</h2><p class="small">戰鬥卡片上跳出的傷害與治療數字；暴擊會比一般數字大一些。</p></div><select data-battle-number-size aria-label="傷害數字大小" onchange="setBattleNumberSize(this.value)">'+[['large','大'],['medium','中'],['small','小']].map(([value,label])=>'<option value="'+value+'" '+(numberSize===value?'selected':'')+'>'+label+'</option>').join('')+'</select></section>';
 globalThis.battleEffectsOptionsView=()=>'<section class="panel option-row"><div><h2>戰鬥特效</h2><p class="small">調整探索圖示與血條區塊動畫；保留目前行動者金框；減少動態效果時自動簡化。</p></div><select data-battle-effects aria-label="戰鬥特效" onchange="setBattleEffects(this.value)">'+choices.map((value,i)=>'<option value="'+value+'" '+(preference===value?'selected':'')+'>'+['完整','簡化','關閉'][i]+'</option>').join('')+'</select></section>'+numberSizeOptionsView();
 const modal=document.getElementById('modal');if(modal)new MutationObserver(()=>{if(modal.open)clear();}).observe(modal,{attributes:true,attributeFilter:['open']});
 addEventListener('visibilitychange',clear);addEventListener('pagehide',clear);
 addEventListener('storage',e=>{if(e.key===storageKey||e.key===null){preference=choices.includes(e.newValue)?e.newValue:'full';clear();}});
 addEventListener('storage',e=>{if(e.key===numberSizeKey||e.key===null)numberSize=Object.hasOwn(NUMBER_SIZES,e.newValue)?e.newValue:'medium';});
 // Navigation and paused exploration already render through this existing entry point.
 const renderBase=render;render=function(...args){if(!visible()||!running&&!frame&&!pending&&!held)clear();return renderBase.apply(this,args);};
})();
