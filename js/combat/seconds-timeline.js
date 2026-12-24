/* Scheduling kernel. No game globals, wall clock, random source, damage
   formulas, rewards or balance defaults. Time in public data is seconds; internal time is integer
   microseconds to make chunked/foreground/offline runs deterministic. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.EmberwildSecondsTimeline=api;
})(globalThis,function(){
  'use strict';
  const SCALE=1000000,VERSION=4;
  // Every actor has one action interval bar. When it runs out the actor performs exactly one action — an
  // emergency skill whose condition holds, else the ready active skill with the longest cooldown, else a basic
  // attack — and the bar restarts. Skill cooldowns count down independently in the background.
  // Heroes and companions (definitions with speedPct) use the shared speed rule (action-speed.js);
  // monsters (definitions with speed) keep base × referenceSpeed ÷ speed. Each actor has its own minimum interval.
  // The browser and the editor load action-speed.js first; Node loads it next to this file (.cjs where the folder is ESM).
  const AS=()=>{if(globalThis.EmberwildActionSpeed)return globalThis.EmberwildActionSpeed;if(typeof require==='function')for(const f of ['./action-speed.js','./action-speed.cjs']){try{const m=require(f);if(m&&m.intervalMicros)return m;if(globalThis.EmberwildActionSpeed)return globalThis.EmberwildActionSpeed;}catch{}}return fail('action speed module missing');};
  const copy=x=>JSON.parse(JSON.stringify(x,(_key,value)=>{
    if(typeof value==='number'&&!Number.isFinite(value))fail('non-finite JSON value');
    return value;
  }));
  const fail=message=>{throw new Error('Seconds timeline: '+message);};
  function number(n,label,min=0){
    if(typeof n!=='number'||!Number.isFinite(n)||n<min)fail(label+' invalid');
    return n;
  }
  function time(n,label='time'){
    const v=Math.round(number(n,label)*SCALE);
    if(!Number.isSafeInteger(v))fail(label+' out of range');
    return v;
  }
  const seconds=n=>n/SCALE;
  function positiveTime(n,label){const t=time(n,label);if(t<1)fail(label+' must be positive');return t;}
  function id(value,label){if(typeof value!=='string'||!value.length)fail(label+' invalid');return value;}
  function safeAdd(a,b){const result=a+b;if(!Number.isSafeInteger(result))fail('time overflow');return result;}
  function skillDefinition(s){
    id(s.id,'skill id');
    if(!['active','trigger'].includes(s.type))fail('skill type invalid');
    time(s.cooldownSeconds,'cooldownSeconds');number(s.mpCost,'mpCost');
    if(s.type==='active'){
      time(s.castSeconds,'castSeconds');time(s.actionCostSeconds,'actionCostSeconds');
      if(!Number.isSafeInteger(s.priority))fail('priority invalid');
    }
    if(s.emergency!==undefined&&typeof s.emergency!=='boolean')fail('emergency invalid');
    if(s.initialReadyInSeconds!==undefined)time(s.initialReadyInSeconds,'initialReadyInSeconds');
    return copy(s);
  }
  // Snapshots and definitions written before v0.264 carry attackSpeedPct and the old attackSpeed config.
  function migrateDefinition(d){if(d&&Object.hasOwn(d,'attackSpeedPct')){if(d.speedPct===undefined)d.speedPct=d.attackSpeedPct;delete d.attackSpeedPct;}return d;}
  function migrateConfig(c){c=copy(c||{});if(c.attackSpeed){c.speed??={minimumBonusPct:c.attackSpeed.minimumBonusPct??-90};delete c.attackSpeed;}return c;}
  class Timeline{
    constructor(config,actors=[],handlers={}){
      this.config=migrateConfig(config);positiveTime(this.config.minimumActionIntervalSeconds,'minimumActionIntervalSeconds');
      number(this.config.referenceSpeed,'referenceSpeed',Number.MIN_VALUE);
      if(this.config.speed!==undefined)AS().validate(this.config.speed);
      this.handlers=handlers;this.now=0;this.serial=0;this.actors=[];this.statuses=[];
      this.executing=false;this.triggering=new Set();
      for(const actor of actors)this.addActor(actor);
    }
    player(a){return a.definition.speedPct!==undefined;}
    minInterval(a){return a.definition.minIntervalSeconds??(this.player(a)?AS().DEFAULT_MIN_INTERVAL:this.config.minimumActionIntervalSeconds);}
    interval(a){
      if(this.player(a))return AS().intervalMicros(a.definition.baseIntervalSeconds,a.speedPct,this.minInterval(a),this.config.speed);
      const raw=Math.round(a.definition.baseIntervalSeconds*this.config.referenceSpeed/a.speed*SCALE);if(!Number.isFinite(raw))fail('actor interval invalid');
      return Math.max(AS().minimumIntervalMicros(this.minInterval(a)),raw);
    }
    // The bar restarts from now at the current interval. A cast or action cost is a fixed lock (barLockAt): the bar
    // never ends before it, whatever the speed does.
    startBar(a,lock=0){const interval=this.interval(a);a.barLockAt=safeAdd(this.now,lock);a.barTotal=Math.max(1,interval,lock);a.barAt=safeAdd(this.now,a.barTotal);}
    // A speed change keeps the completed fraction of the running bar: remaining × new interval ÷ old interval.
    rescaleBar(a,oldInterval){
      const ratio=this.interval(a)/oldInterval;
      a.barAt=Math.max(a.barLockAt||0,safeAdd(this.now,Math.max(0,Math.round((a.barAt-this.now)*ratio))));
      a.barTotal=Math.max(1,Math.round(a.barTotal*ratio),a.barAt-this.now);
    }
    addActor(definition){
      if(this.executing)fail('cannot change roster inside event callback');
      const d=migrateDefinition(copy(definition));id(d.id,'actor id');
      if(this.actors.some(a=>a.definition.id===d.id))fail('duplicate actor id');
      positiveTime(d.baseIntervalSeconds,'baseIntervalSeconds');
      if(d.minIntervalSeconds!==undefined)positiveTime(d.minIntervalSeconds,'minIntervalSeconds');
      if(d.speedPct!==undefined){AS().checkPct(d.speedPct);if(d.speed!==undefined)fail('player actor cannot carry speed');}else number(d.speed,'speed',Number.MIN_VALUE);
      number(d.maxMp,'maxMp');number(d.mp,'mp');number(d.mpRegenPerSecond,'mpRegenPerSecond');
      if(d.mp>d.maxMp)fail('MP exceeds maximum');
      if(!Array.isArray(d.skills))fail('skills missing');
      d.skills=d.skills.map(skillDefinition);for(const s of d.skills)if(s.type==='active')s.cooldownSeconds=Math.max(s.cooldownSeconds,this.config.minimumActionIntervalSeconds);
      if(new Set(d.skills.map(s=>s.id)).size!==d.skills.length)fail('duplicate skill id');
      const a={definition:d,speed:d.speed,speedPct:d.speedPct,alive:true,mp:d.mp,mpAt:this.now,mpCostMultiplier:1,barAt:0,barTotal:1,barLockAt:0,casting:null,ready:Object.create(null),retryAt:Object.create(null),readyArchive:Object.create(null)};
      this.startBar(a);
      for(const s of d.skills)a.ready[s.id]=safeAdd(this.now,time(s.initialReadyInSeconds??0));
      this.actors.push(a);return this.actor(d.id);
    }
    // Each encounter starts every listed actor's timers afresh: a full action bar and each skill's initial
    // cooldown; nothing carries over from the previous encounter's cooldowns.
    resetEncounter(actorIds){
      if(this.executing)fail('cannot reset inside event callback');
      for(const actorId of actorIds){
        const a=this.find(actorId);a.casting=null;this.startBar(a);
        a.retryAt=Object.create(null);a.readyArchive=Object.create(null);for(const s of a.definition.skills)a.ready[s.id]=safeAdd(this.now,time(s.initialReadyInSeconds??0));
      }
    }
    has(actorId){return this.actors.some(a=>a.definition.id===actorId);}
    find(actorId){return this.actors.find(a=>a.definition.id===actorId)||fail('unknown actor '+actorId);}
    syncActors(definitions){
      if(this.executing)fail('cannot change roster inside event callback');
      const checked=new Timeline(this.config,definitions),old=new Map(this.actors.map(a=>[a.definition.id,a]));
      this.actors=checked.actors.map(fresh=>{
        const a=old.get(fresh.definition.id);if(!a){fresh.mpAt=this.now;this.startBar(fresh);for(const s of fresh.definition.skills)fresh.ready[s.id]=safeAdd(this.now,time(s.initialReadyInSeconds??0));return fresh;}
        this.settleMana(a);const oldInterval=this.interval(a);a.definition=fresh.definition;a.speed=fresh.speed;a.speedPct=fresh.speedPct;a.mp=Math.min(a.mp,a.definition.maxMp);
        this.rescaleBar(a,oldInterval);
        const allReady={...a.readyArchive,...a.ready},ready=Object.create(null);for(const s of a.definition.skills)ready[s.id]=allReady[s.id]??safeAdd(this.now,time(s.initialReadyInSeconds??0));a.readyArchive=Object.fromEntries(Object.entries(allReady).filter(([id,at])=>!Object.hasOwn(ready,id)&&at>this.now));a.ready=ready;a.retryAt=Object.fromEntries(Object.entries(a.retryAt||{}).filter(([id])=>Object.hasOwn(ready,id)));
        if(a.casting&&!a.definition.skills.some(s=>s.id===a.casting.skillId))a.casting=null;
        return a;
      });
      const ids=new Set(definitions.map(a=>a.id));this.statuses=this.statuses.filter(s=>ids.has(s.actorId));
    }
    actor(actorId){
      const a=this.find(actorId);
      return {id:actorId,alive:a.alive,speed:a.speed,speedPct:a.speedPct,mp:this.mana(a,this.now),maxMp:a.definition.maxMp,
        intervalSeconds:seconds(this.interval(a)),minIntervalSeconds:this.minInterval(a),actionReadyInSeconds:seconds(this.pausedBar(a)?.barLeft??Math.max(0,a.barAt-this.now)),actionTotalSeconds:seconds(a.barTotal),
        casting:a.casting?{skillId:a.casting.skillId,remainingSeconds:seconds(Math.max(0,a.casting.at-this.now))}:null,
        skills:a.definition.skills.map(s=>({...copy(s),readyInSeconds:seconds(Math.max(0,a.ready[s.id]-this.now))}))};
    }
    mana(a,at){return a.alive?Math.min(a.definition.maxMp,a.mp+seconds(at-a.mpAt)*a.definition.mpRegenPerSecond):a.mp;}
    settleMana(a){a.mp=this.mana(a,this.now);a.mpAt=this.now;}
    setAlive(actorId,alive){
      if(typeof alive!=='boolean')fail('alive invalid');
      const a=this.find(actorId);this.settleMana(a);a.alive=alive;
      if(!alive)a.casting=null;
    }
    setMp(actorId,value){const a=this.find(actorId);number(value,'mp');if(value>a.definition.maxMp)fail('MP exceeds maximum');a.mp=value;a.mpAt=this.now;}
    setMaxMp(actorId,value){number(value,'maxMp',Number.MIN_VALUE);const a=this.find(actorId);this.settleMana(a);a.definition.maxMp=value;a.definition.mp=Math.min(a.definition.mp,value);a.mp=Math.min(a.mp,value);}
    setMpRegen(actorId,value){number(value,'mpRegenPerSecond');const a=this.find(actorId);this.settleMana(a);a.definition.mpRegenPerSecond=value;}
    setMpCostMultiplier(actorId,value){number(value,'mpCostMultiplier');this.find(actorId).mpCostMultiplier=value;}
    mpCost(a,s){return number(s.mpCost*a.mpCostMultiplier,'effective MP cost');}
    reduceCooldowns(actorId,secondsToReduce){
      const amount=time(secondsToReduce,'cooldown reduction'),a=this.find(actorId);
      for(const box of [a.ready,a.readyArchive])for(const key of Object.keys(box))box[key]=Math.max(this.now,box[key]-amount);
    }
    deferSkill(actorId,skillId,delaySeconds){const a=this.find(actorId);if(!Object.hasOwn(a.ready,skillId))fail('unknown skill');a.retryAt[skillId]=safeAdd(this.now,positiveTime(delaySeconds,'retry delay'));}
    setSpeed(actorId,value){
      number(value,'speed',Number.MIN_VALUE);const a=this.find(actorId);if(this.player(a))fail('player actors use setSpeedPct');
      const old=this.interval(a);a.speed=value;this.rescaleBar(a,old);
    }
    setSpeedPct(actorId,value){
      AS().checkPct(value);const a=this.find(actorId);if(!this.player(a))fail('monster actors use setSpeed');
      if(value===a.speedPct)return;
      const old=this.interval(a);a.speedPct=value;this.rescaleBar(a,old);
    }
    // 纏藤 / 束縛: the action bar starts over from now.
    resetBar(actorId){this.startBar(this.find(actorId));}
    context(){return {timeSeconds:seconds(this.now),timeline:this};}
    // A status with pausesBar (冰凍) freezes the action bar: the time left is kept while it lasts and resumes after it ends.
    pausedBar(a){return this.statuses.find(s=>s.actorId===a.definition.id&&s.pausesBar)||null;}
    resumeBar(s){
      if(!s?.pausesBar||this.statuses.some(x=>x!==s&&x.actorId===s.actorId&&x.pausesBar))return;
      const a=this.actors.find(x=>x.definition.id===s.actorId);if(!a)return;
      a.barAt=safeAdd(this.now,s.barLeft);a.barLockAt=Math.min(a.barAt,safeAdd(this.now,s.lockLeft));
    }
    controlled(a){return this.statuses.some(s=>s.actorId===a.definition.id&&s.preventsAction);}
    allowed(a,s,at){return !this.handlers.canUse||this.handlers.canUse(this.actor(a.definition.id),s,{...this.context(),timeSeconds:seconds(at)})!==false;}
    canStart(a){
      if(!a.alive||a.casting||this.controlled(a))return false;
      return !(this.handlers.canAct&&this.handlers.canAct(this.actor(a.definition.id),this.context())===false);
    }
    // The one decision rule, shared by the bar preview and the action itself (previewNextAction calls it with the
    // current time; execute calls it when the bar runs out). Returns the skill definition, or null for a basic attack.
    // 1. emergency skills (revive, conditional heals) whose condition holds; 2. other ready active skills, longest
    // cooldown first, loadout order on ties; 3. basic attack. Skills on cooldown, short of MP or whose condition fails
    // are skipped, never cast into nothing.
    decide(a,at=this.now){
      const usable=[];
      for(const [order,s] of a.definition.skills.entries()){
        if(s.type!=='active')continue;
        const cost=this.mpCost(a,s);
        if(cost>a.definition.maxMp||a.ready[s.id]>at||(a.retryAt[s.id]||0)>at||this.mana(a,at)<cost)continue;
        if(this.allowed(a,s,at))usable.push({s,order});
      }
      usable.sort((x,y)=>Number(!!y.s.emergency)-Number(!!x.s.emergency)||y.s.cooldownSeconds-x.s.cooldownSeconds||x.order-y.order);
      return usable[0]?.s||null;
    }
    // atSeconds (optional) lets a display between scheduler events look ahead: cooldown and MP readiness are taken at that
    // time, clamped to [now, bar end], so a skill that comes off cooldown during the bar shows up as soon as it is ready.
    previewNextAction(actorId,atSeconds){
      const a=this.find(actorId);if(!a.alive)return null;
      if(a.casting)return {type:'cast',skillId:a.casting.skillId};
      const at=atSeconds===undefined?this.now:Math.min(Math.max(this.now,a.barAt),Math.max(this.now,Math.round(number(atSeconds,'preview time')*SCALE)));
      const s=this.decide(a,at);return s?{type:'skill',skillId:s.id}:{type:'basic',skillId:null};
    }
    validateStatus(input){
      const s=copy(input);id(s.id,'status id');this.find(s.actorId);
      if(this.statuses.some(x=>x.id===s.id))fail('duplicate status id');
      if(s.durationSeconds!==null)positiveTime(s.durationSeconds,'durationSeconds');
      if(typeof s.preventsAction!=='boolean')fail('preventsAction missing');
      if(s.pausesBar!==undefined&&(typeof s.pausesBar!=='boolean'||s.pausesBar&&(!Number.isSafeInteger(s.barLeft??0)||!Number.isSafeInteger(s.lockLeft??0))))fail('pausesBar invalid');
      if(s.tickEverySeconds!==null)positiveTime(s.tickEverySeconds,'tickEverySeconds');
      if(s.tickPriority!==undefined&&(!Number.isSafeInteger(s.tickPriority)||s.tickPriority<0||s.tickPriority>99))fail('tickPriority invalid');
      return s;
    }
    addStatus(input){
      const s=this.validateStatus(input);
      s.until=s.durationSeconds===null?null:safeAdd(this.now,time(s.durationSeconds));
      s.next=s.tickEverySeconds===null?null:safeAdd(this.now,time(s.tickEverySeconds));
      if(s.pausesBar){
        const a=this.find(s.actorId),held=this.pausedBar(a);
        s.barLeft=held?held.barLeft:Math.max(0,a.barAt-this.now);s.lockLeft=held?held.lockLeft:Math.max(0,(a.barLockAt||0)-this.now);
      }
      this.statuses.push(s);if(s.preventsAction)this.interrupt(s.actorId);return copy(s);
    }
    removeStatus(statusId){const i=this.statuses.findIndex(s=>s.id===statusId);if(i>=0)this.resumeBar(this.statuses.splice(i,1)[0]);}
    interrupt(actorId){
      const a=this.find(actorId),cast=a.casting;if(!cast)return false;
      a.casting=null;this.emit('interrupt',{actorId,skillId:cast.skillId});return true;
    }
    // Trigger effects execute within their original event. They do not change
    // action/basic deadlines and cannot accidentally acquire an action cost.
    trigger(actorId,skillId){
      const a=this.find(actorId),s=a.definition.skills.find(s=>s.id===skillId&&s.type==='trigger');
      const key=JSON.stringify([actorId,skillId]);
      if(!s||!a.alive||this.triggering.has(key)||a.ready[s.id]>this.now||this.mana(a,this.now)<this.mpCost(a,s))return false;
      this.settleMana(a);a.mp-=this.mpCost(a,s);a.ready[s.id]=safeAdd(this.now,time(s.cooldownSeconds));
      this.triggering.add(key);
      try{this.emit('trigger',{actorId,skillId});return true;}finally{this.triggering.delete(key);}
    }
    emit(type,detail){
      const event={type,timeSeconds:seconds(this.now),serial:++this.serial,...detail};
      if(this.handlers.onEvent)this.handlers.onEvent(event,this);return event;
    }
    nextEvent(){
      const rows=[];
      for(const [order,s] of this.statuses.entries()){
        // Final periodic tick occurs before expiry, which occurs before actions.
        if(s.next!==null&&(s.until===null||s.next<=s.until))rows.push({at:s.next,priority:s.tickPriority??0,order,type:'statusTick',status:s});
        if(s.until!==null)rows.push({at:s.until,priority:100,order,type:'statusExpire',status:s});
      }
      for(const [order,a] of this.actors.entries()){
        if(!a.alive)continue;
        if(a.casting)rows.push({at:a.casting.at,priority:200,order,type:'castComplete',actor:a});
        else if(this.canStart(a))rows.push({at:Math.max(this.now,a.barAt),priority:300,order,type:'action',actor:a});
      }
      rows.sort((a,b)=>a.at-b.at||a.priority-b.priority||a.order-b.order);
      return rows[0]||null;
    }
    execute(event){
      this.now=event.at;const a=event.actor,s=event.status;
      if(s){
        if(event.type==='statusTick')s.next=safeAdd(this.now,time(s.tickEverySeconds));
        else this.removeStatus(s.id);
        this.emit(event.type,{actorId:s.actorId,statusId:s.id,payload:copy(s.payload??null)});return;
      }
      if(event.type==='castComplete'){
        const skillId=a.casting.skillId;a.casting=null;
        this.emit('castComplete',{actorId:a.definition.id,skillId});return;
      }
      const skill=this.decide(a,this.now);
      if(this.handlers.beforeAction&&this.handlers.beforeAction(this.actor(a.definition.id),skill,this.context())===false){
        this.startBar(a);this.emit('blocked',{actorId:a.definition.id,skillId:skill?.id??null});return;
      }
      if(skill){
        this.settleMana(a);a.mp=Math.max(0,a.mp-this.mpCost(a,skill));
        a.ready[skill.id]=safeAdd(this.now,time(skill.cooldownSeconds));delete a.retryAt[skill.id];
        const cast=time(skill.castSeconds);
        this.startBar(a,Math.max(time(skill.actionCostSeconds),cast));
        if(cast)a.casting={skillId:skill.id,at:safeAdd(this.now,cast)};
        this.emit(cast?'castStart':'skill',{actorId:a.definition.id,skillId:skill.id});
      }else{
        this.startBar(a);
        this.emit('basic',{actorId:a.definition.id});
      }
    }
    advanceTo(targetSeconds,{maxEvents=100000}={}){
      if(this.executing)fail('reentrant advance');
      const target=time(targetSeconds);if(target<this.now)fail('cannot reverse time');
      if(!Number.isSafeInteger(maxEvents)||maxEvents<1)fail('maxEvents invalid');
      this.executing=true;let events=0;
      try{
        let next=this.nextEvent();
        while(next&&next.at<=target&&events<maxEvents){this.execute(next);events++;next=this.nextEvent();}
        const complete=!next||next.at>target;
        if(complete)this.now=target;
        return {complete,timeSeconds:seconds(this.now),events,nextEventSeconds:next?seconds(next.at):null};
      }finally{this.executing=false;}
    }
    snapshot(){return copy({version:VERSION,config:this.config,now:this.now,serial:this.serial,actors:this.actors,statuses:this.statuses});}
    static restore(snapshot,handlers={}){
      const s=copy(snapshot);
      if(![1,2,3,VERSION].includes(s.version)||!Array.isArray(s.actors)||!Array.isArray(s.statuses)||!Number.isSafeInteger(s.now)||s.now<0||!Number.isSafeInteger(s.serial)||s.serial<0)fail('snapshot invalid');
      for(const a of s.actors){migrateDefinition(a?.definition);if(a&&Object.hasOwn(a,'attackSpeedPct')){a.speedPct??=a.attackSpeedPct;delete a.attackSpeedPct;}}
      const out=new Timeline(s.config,s.actors.map(a=>a.definition),handlers),ticks=(n,label)=>{if(!Number.isSafeInteger(n)||n<0)fail(label+' invalid');};
      for(const [i,a] of s.actors.entries()){
        const def=out.actors[i].definition;a.definition=def;
        if(def.speedPct!==undefined){a.speedPct??=def.speedPct;AS().checkPct(a.speedPct);}else number(a.speed,'speed',Number.MIN_VALUE);
        number(a.mp,'mp');if(a.mp>def.maxMp||typeof a.alive!=='boolean')fail('actor snapshot invalid');
        number(a.mpCostMultiplier,'mpCostMultiplier');
        // Versions 1–3 kept a separate basic attack deadline and an action lock; the bar runs to the later of the two.
        if(s.version<4){
          for(const k of ['actionAt','basicAt'])if(a[k]!==undefined)ticks(a[k],k);
          a.barAt=Math.max(a.basicAt??s.now,a.actionAt??s.now,a.actionFixedAt??s.now);a.barLockAt=Math.max(s.now,a.actionFixedAt??s.now);a.barTotal=Math.max(1,out.interval({...out.actors[i],speedPct:a.speedPct,speed:a.speed}),a.barAt-s.now);
          for(const k of ['actionAt','actionSpeedAt','actionFixedAt','basicAt','lastBasicAt'])delete a[k];
        }
        a.barLockAt??=0;for(const k of ['mpAt','barAt','barLockAt'])ticks(a[k],k);if(a.barLockAt>a.barAt)fail('action lock invalid');
        if(!Number.isSafeInteger(a.barTotal)||a.barTotal<1)fail('action bar invalid');
        if(a.mpAt>s.now||!a.ready||Array.isArray(a.ready))fail('actor clock invalid');
        if(Object.keys(a.ready).length!==def.skills.length)fail('cooldown keys invalid');
        for(const sk of def.skills)ticks(a.ready[sk.id],'cooldown');
        a.ready=Object.assign(Object.create(null),a.ready);a.readyArchive??={};if(!a.readyArchive||Array.isArray(a.readyArchive)||typeof a.readyArchive!=='object'||Object.keys(a.readyArchive).length>100000)fail('archived cooldowns invalid');for(const [key,at] of Object.entries(a.readyArchive)){id(key,'archived skill');if(Object.hasOwn(a.ready,key))fail('duplicate archived cooldown');ticks(at,'archived cooldown');}a.retryAt??={};for(const [id,at] of Object.entries(a.retryAt)){if(!Object.hasOwn(a.ready,id))fail('retry skill invalid');ticks(at,'retry clock');}
        if(a.casting){if(!a.alive||a.casting.at<s.now||!def.skills.some(sk=>sk.id===a.casting.skillId&&sk.type==='active'))fail('casting invalid');ticks(a.casting.at,'cast time');}
        out.actors[i]=a;
      }
      out.now=s.now;out.serial=s.serial;
      const ids=new Set();
      for(const status of s.statuses){
        if(ids.has(status.id))fail('duplicate status id');ids.add(status.id);
        // Reuse public validation without losing the original absolute deadline.
        out.validateStatus(status);
        for(const k of ['until','next'])if(status[k]!==null){ticks(status[k],k);if(status[k]<s.now)fail('expired status in snapshot');}
        if((status.until===null)!==(status.durationSeconds===null)||(status.next===null)!==(status.tickEverySeconds===null))fail('status deadline invalid');
        out.statuses.push(status);
      }
      return out;
    }
  }
  return {VERSION,Timeline,create:(config,actors,handlers)=>new Timeline(config,actors,handlers),restore:Timeline.restore};
});
