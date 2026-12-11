/* v0.278: the enhancement window holds all four gear operations as tabs (強化 / 洗鍊 / 鑲嵌 / 萃取),
   shows only the numbers of the item in it, and picks the item through a second window (背包 / 裝備欄).
   It opens from the town's 強化工坊.
   v0.277: shared floating enhancement window (裝備強化).
   One window for every entry point (gear window, worn page, bag): pick a gear, see the star track for its +N,
   the stat increase of the next level, success / failure rates, the materials it uses, and enhance it.
   It only reads the existing rules (__EMBERWILD_ENHANCE, upgradeMaterials, canEnhance) and calls enhance(). */
(()=>{
  'use strict';
  const STAT_LABELS={atk:'攻擊',hp:'生命',def:'防禦'};
  let gearId=null,drag=null;
  const E=()=>globalThis.__EMBERWILD_ENHANCE;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const isToken=g=>globalThis.EmberwildTokens?.isToken(g)===true;
  const unlocked=()=>globalThis.EmberwildStages?EmberwildStages.isUnlocked('enhance'):true;
  function dialog(){
    let d=document.getElementById('enhance-window');
    if(!d){d=document.createElement('dialog');d.id='enhance-window';d.className='enhance-window';d.setAttribute('aria-label','裝備強化');document.body.appendChild(d);
      d.addEventListener('cancel',e=>{e.preventDefault();closeEnhanceWindow();});
      d.addEventListener('pointerdown',startDrag);}
    return d;
  }
  // The window floats: drag it by its title bars.
  function startDrag(e){
    if(!e.target.closest?.('.enhance-window-title')||e.target.closest('button'))return;
    const d=dialog(),b=d.getBoundingClientRect();drag={x:e.clientX-b.left,y:e.clientY-b.top};
    const move=ev=>{if(!drag)return;const w=d.offsetWidth,h=d.offsetHeight;d.style.left=Math.max(4,Math.min(innerWidth-w-4,ev.clientX-drag.x))+'px';d.style.top=Math.max(4,Math.min(innerHeight-h-4,ev.clientY-drag.y))+'px';d.style.margin='0';};
    const up=()=>{drag=null;removeEventListener('pointermove',move);removeEventListener('pointerup',up);};
    addEventListener('pointermove',move);addEventListener('pointerup',up);
  }
  function icon(g){const P=globalThis.__EMBERWILD_ITEM_PRESENTATION,id=globalThis.__EMBERWILD_GEAR_CATALOGUE_KEY?.(g)||(isToken(g)?{kind:'token',key:g.tokenId}:{kind:'equipment',key:''});try{return P&&id?P.icon(id.kind,id.key,g):'';}catch{return '';}}
  function statDelta(g){
    if(isToken(g)){const r=E().row((g.plus||0)+1),now=E().bonusAt(g.plus||0),next=r?.tokenBonus||0;return next>now?[['信物加成',`+${Math.round((next-now)*100)}%`]]:[];}
    const a=gearStatBreakdown(g).total,b=gearStatBreakdown({...g,plus:(g.plus||0)+1}).total;
    return Object.keys(STAT_LABELS).filter(k=>(b[k]||0)!==(a[k]||0)).map(k=>[STAT_LABELS[k],`${b[k]-a[k]>0?'+':''}${b[k]-a[k]}`]);
  }
  function failText(r){return r.fail==='destroy'?'失敗時裝備損毀':Number.isInteger(r.fail)?`失敗時降至 +${r.fail}`:'失敗不降級';}
  const OPS=[['enhance','裝備強化'],['reforge','單條洗鍊'],['socket','寶石鑲嵌'],['extract','信物萃取']];
  let op='enhance',pickTab='bag';
  const identified=g=>!!g&&!g.unidentified;
  const enhanceable=g=>identified(g)&&(isToken(g)||g.canEnhance!==false);
  // Which items each tab can work on.
  const fits={enhance:enhanceable,reforge:g=>identified(g)&&!isToken(g),socket:g=>identified(g)&&!isToken(g)&&g.skillSockets?.count>0,extract:g=>identified(g)&&(isToken(g)||!!g.skillId)};
  const fit=g=>(fits[op]||enhanceable)(g);
  function sideHTML(){
    return `<aside class="enhance-side"><div class="enhance-window-title">ENHANCE</div>
      <nav class="enhance-menu" aria-label="裝備改造">${OPS.map(([id,label])=>`<button type="button" class="${id===op?'is-active':''}" ${id===op?'aria-current="page"':''} onclick="enhanceWindowOpenDrawer('${id}')">${label}</button>`).join('')}</nav>
    </aside>`;
  }
  // Only the numbers of the item in the window, never the hero's totals.
  function gearStatsHTML(g){
    let rows;
    if(isToken(g))rows=[['信物加成',`+${Math.round((E().bonusAt(g.plus||0)||0)*100)}%`]];
    else{const t=gearStatBreakdown(g).total;rows=Object.keys(STAT_LABELS).filter(k=>t[k]).map(k=>[STAT_LABELS[k],typeof num==='function'?num(t[k]):t[k]]);
      for(const a of Array.isArray(g.affix)?g.affix:[]){if(!a)continue;let label='';try{label=typeof affixLabel==='function'?affixLabel(a,g):'';}catch{}if(label)rows.push(['附加',label]);}}
    return `<section class="enhance-box enhance-gear-stats"><h3>裝備屬性</h3>${rows.length?`<dl>${rows.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`:'<p class="small">沒有數值屬性</p>'}</section>`;
  }
  function enhanceBody(g){
    const max=E().max,plus=g.plus||0,target=plus+1,r=plus<max?E().row(target):null;
    let body;
    if(!unlocked())body=`<p class="enhance-note">${globalThis.EmberwildStages?.lockBadgeHTML?.('enhance',{compact:true})||'尚未解鎖裝備強化'}</p>`;
    else if(!r)body=`<p class="enhance-note gold">已達強化上限 +${max}</p>`;
    else{
      const delta=statDelta(g),ready=typeof canEnhance==='function'?canEnhance(g):false,rate=Math.round((r.rate??1)*10000)/100;
      body=`<section class="enhance-box"><h3>上升數值</h3>${delta.length?`<ul class="enhance-delta">${delta.map(([k,v])=>`<li><span>${k}</span><b>${v}</b></li>`).join('')}</ul>`:'<p class="small">數值無變化</p>'}</section>
        <section class="enhance-box"><h3>成功機率</h3><ul class="enhance-rate"><li><span>成功</span><b>${rate.toFixed(2)}%</b></li><li><span>失敗</span><b>${(100-rate).toFixed(2)}%</b></li></ul><p class="small">${failText(r)}</p></section>
        <section class="enhance-box"><h3>使用材料</h3><div class="enhance-cost">${typeof itemCostHTML==='function'?itemCostHTML(g):''}</div></section>
        <div class="enhance-go"><button type="button" class="primary" onclick="enhanceWindowEnhance()" ${ready?'':'disabled'}>強化</button>${ready?'':'<p class="small">材料不足</p>'}</div>`;
    }
    return `<div class="enhance-step"><span>★ +${plus}</span>${r?`<span class="enhance-arrow">›››</span><span>★ +${target}</span>`:''}</div>${body}`;
  }
  function opBody(g){
    if(op==='enhance')return enhanceBody(g);
    const html=globalThis.__EMBERWILD_GEAR_OPS?.[op]?.(g)||'';
    return `<section class="enhance-box enhance-op enhance-op-${op}">${html||'<p class="small">這件道具不能進行此操作。</p>'}</section>`;
  }
  function mainHTML(g){
    const title=OPS.find(x=>x[0]===op)?.[1]||'裝備強化';
    const head=`<div class="enhance-window-title"><span>${esc(title)}</span><button type="button" class="enhance-close" onclick="closeEnhanceWindow()" aria-label="關閉強化視窗">×</button></div>`;
    if(!g)return `<section class="enhance-main">${head}<div class="enhance-item"><button type="button" class="enhance-item-frame is-empty" onclick="enhanceWindowOpenPicker()" aria-label="選擇裝備">＋</button><div class="enhance-item-name">點擊放入裝備</div></div>${candidates().length?'':'<p class="enhance-note small">背包與裝備欄沒有可進行此操作的道具。</p>'}</section>`;
    const name=esc(equipmentDisplayName(g)),q=isToken(g)?Math.max(0,Math.min(3,Number(g.rar)||0)):(typeof gearQualityRank==='function'?gearQualityRank(g):0);
    const quality=isToken(g)?'夥伴信物':(typeof qualityTag==='function'?qualityTag(g):'');
    return `<section class="enhance-main">${head}
      <div class="enhance-item"><button type="button" class="enhance-item-frame item-quality-${q}" onclick="enhanceWindowOpenPicker()" aria-label="更換裝備" title="點擊更換裝備">${icon(g)}</button><div class="enhance-item-name">${name}</div></div>
      <div class="enhance-quality effect-quality-${q}">${esc(quality)}</div>
      ${gearStatsHTML(g)}
      ${opBody(g)}</section>`;
  }
  function draw(){
    const d=dialog();let g=gearId?findGear(gearId):null;
    if(g&&!fit(g)){g=null;gearId=null;}
    const html=`<div class="enhance-window-body">${sideHTML()}${mainHTML(g)}</div>`;
    if(d.dataset.html!==html){d.innerHTML=html;d.dataset.html=html;}
    return true;
  }
  function wornList(){const h=typeof playerHero==='function'?playerHero():null;return h?(h.equipped||[]).map(id=>findGear(id)).filter(Boolean):[];}
  function candidates(){const seen=new Set();return [...wornList(),...(state?.bag||[])].filter(g=>fit(g)&&!seen.has(g.id)&&seen.add(g.id));}
  // The item picker: a second window with the bag and the worn slots.
  function picker(){
    let d=document.getElementById('enhance-picker');
    if(!d){d=document.createElement('dialog');d.id='enhance-picker';d.className='enhance-picker-window';d.setAttribute('aria-label','選擇裝備');document.body.appendChild(d);
      d.addEventListener('cancel',e=>{e.preventDefault();enhanceWindowClosePicker();});}
    return d;
  }
  function pickerHTML(){
    const worn=new Set(wornList().map(g=>g.id));
    const list=pickTab==='worn'?wornList().filter(fit):(state?.bag||[]).filter(g=>fit(g)&&!worn.has(g.id));
    const cells=list.map(x=>{const q=isToken(x)?Math.max(0,Math.min(3,Number(x.rar)||0)):(typeof gearQualityRank==='function'?gearQualityRank(x):0);return `<button type="button" class="enhance-pick item-quality-${q}${x.id===gearId?' is-current':''}" data-gear-id="${esc(x.id)}" onclick="enhanceWindowPick('${esc(x.id)}')" title="${esc(equipmentDisplayName(x))}" aria-label="${esc(equipmentDisplayName(x))} +${x.plus||0}">${icon(x)}<span>+${x.plus||0}</span></button>`;}).join('');
    return `<div class="enhance-window-title"><span>選擇裝備</span><button type="button" class="enhance-close" onclick="enhanceWindowClosePicker()" aria-label="關閉選擇視窗">×</button></div>
      <div class="enhance-pick-tabs" role="tablist">${[['bag','背包'],['worn','裝備欄']].map(([id,l])=>`<button type="button" role="tab" aria-selected="${id===pickTab}" class="${id===pickTab?'is-active':''}" onclick="enhanceWindowPickerTab('${id}')">${l}</button>`).join('')}</div>
      ${cells?`<div class="enhance-pick-grid">${cells}</div>`:'<p class="enhance-note small">沒有可放入的道具。</p>'}`;
  }
  globalThis.enhanceWindowOpenPicker=function(){const d=picker();d.innerHTML=pickerHTML();if(!d.open)d.showModal();return true;};
  globalThis.enhanceWindowPickerTab=function(t){pickTab=t==='worn'?'worn':'bag';const d=picker();d.innerHTML=pickerHTML();};
  globalThis.enhanceWindowClosePicker=function(){const d=document.getElementById('enhance-picker');if(d?.open)d.close();};
  globalThis.enhanceWindowPick=function(id){if(!fit(findGear(id)))return false;gearId=String(id);enhanceWindowClosePicker();draw();return true;};
  // Opened from the town workshop, the bag or the gear window; without an id it starts on the first item that fits.
  globalThis.openEnhanceWindow=function(id,kind){
    if(kind&&OPS.some(x=>x[0]===kind))op=kind;else if(id!=null)op='enhance';
    if(id!=null&&findGear(id)&&!fit(findGear(id)))return false;
    if(id==null||!fit(findGear(id)))id=candidates()[0]?.id??null;
    gearId=id==null?null:String(id);const d=dialog();draw();
    if(!d.open)d.showModal();return true;
  };
  globalThis.closeEnhanceWindow=function(){enhanceWindowClosePicker();const d=document.getElementById('enhance-window');gearId=null;if(d?.open)d.close();if(d)delete d.dataset.html;};
  globalThis.enhanceWindowRefresh=function(){if(document.getElementById('enhance-window')?.open)draw();};
  globalThis.enhanceWindowEnhance=function(){if(!gearId)return false;const id=gearId;const out=enhance(id);if(!findGear(id))gearId=null;draw();if(typeof render==='function')render();return out;};
  // Extracting uses up the source item: follow the token that received the skill.
  globalThis.enhanceWindowExtracted=function(from,to){if(gearId===String(from)&&findGear(to))gearId=String(to);enhanceWindowRefresh();};
  // The four operations are tabs of this window.
  globalThis.enhanceWindowOpenDrawer=function(kind){
    if(!OPS.some(x=>x[0]===kind))return false;op=kind;
    if(!gearId||!fit(findGear(gearId)))gearId=candidates()[0]?.id??null;
    draw();return true;
  };
  globalThis.isEnhanceWindowOpen=()=>!!document.getElementById('enhance-window')?.open;
  const renderBase=render;render=function(...args){const out=renderBase.apply(this,args);if(document.getElementById('enhance-window')?.open)draw();return out;};
})();
