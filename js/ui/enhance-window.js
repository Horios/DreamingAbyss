/* v0.277: shared floating enhancement window (裝備強化).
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
  function stars(plus,max){return `<div class="enhance-stars" role="img" aria-label="強化 +${plus} / +${max}">${Array.from({length:max},(_,i)=>`<span class="${i<plus?'is-on':''}">★</span>`).join('')}</div>`;}
  function sideHTML(g){
    const h=typeof playerHero==='function'?playerHero():null,s=h&&typeof stats==='function'?stats(h):null;
    const worn=h?(h.equipped||[]).map(id=>findGear(id)).filter(Boolean):[];
    const ops=[['enhance','裝備強化',true],['reforge','單條洗鍊'],['socket','寶石鑲嵌'],['extract','信物萃取']];
    return `<aside class="enhance-side"><div class="enhance-window-title">ENHANCE</div>
      <nav class="enhance-menu" aria-label="裝備改造">${ops.map(([id,label,on])=>`<button type="button" class="${on?'is-active':''}" ${on?'aria-current="page"':`onclick="enhanceWindowOpenDrawer('${id}')"`}>${label}</button>`).join('')}</nav>
      ${s?`<section class="enhance-side-block"><h3>屬性</h3><dl>${[['生命',s.hp],['攻擊',s.atk],['防禦',s.def],['暴擊率',Math.round((s.crit||0)*100)+'%']].map(([k,v])=>`<dt>${k}</dt><dd>${typeof num==='function'&&typeof v==='number'?num(v):v}</dd>`).join('')}</dl></section>`:''}
      ${worn.length?`<section class="enhance-side-block"><h3>裝備</h3><div class="enhance-worn">${worn.map(w=>`<button type="button" class="${w.id===g?.id?'is-current':''}" onclick="openEnhanceWindow('${esc(w.id)}')" aria-label="${esc(equipmentDisplayName(w))} +${w.plus||0}">${icon(w)}<span>+${w.plus||0}</span></button>`).join('')}</div></section>`:''}
    </aside>`;
  }
  function mainHTML(g){
    const max=E().max,plus=g.plus||0,target=plus+1,r=plus<max?E().row(target):null;
    const name=esc(equipmentDisplayName(g)),q=isToken(g)?Math.max(0,Math.min(3,Number(g.rar)||0)):(typeof gearQualityRank==='function'?gearQualityRank(g):0);
    const quality=isToken(g)?'夥伴信物':(typeof qualityTag==='function'?qualityTag(g):'');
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
    return `<section class="enhance-main"><div class="enhance-window-title"><span>STAR ENHANCE</span><button type="button" class="enhance-close" onclick="closeEnhanceWindow()" aria-label="關閉強化視窗">×</button></div>
      ${pickerHTML(g)}
      <div class="enhance-item"><div class="enhance-item-frame item-quality-${q}">${icon(g)}</div><div class="enhance-item-name">${name}</div></div>
      <div class="enhance-quality effect-quality-${q}">${esc(quality)}</div>
      ${stars(plus,max)}
      <div class="enhance-step"><span>★ +${plus}</span>${r?`<span class="enhance-arrow">›››</span><span>★ +${target}</span>`:''}</div>
      ${body}</section>`;
  }
  function draw(){
    const d=dialog(),g=findGear(gearId);
    if(!g||g.unidentified||(!isToken(g)&&g.canEnhance===false)){closeEnhanceWindow();return false;}
    const html=`<div class="enhance-window-body">${sideHTML(g)}${mainHTML(g)}</div>`;
    if(d.dataset.html!==html){d.innerHTML=html;d.dataset.html=html;}
    return true;
  }
  const enhanceable=g=>g&&!g.unidentified&&(isToken(g)||g.canEnhance!==false);
  function candidates(){const h=typeof playerHero==='function'?playerHero():null,worn=h?(h.equipped||[]).map(id=>findGear(id)):[];const seen=new Set();return [...worn,...(state?.bag||[])].filter(g=>enhanceable(g)&&!seen.has(g.id)&&seen.add(g.id));}
  function pickerHTML(g){const list=candidates();if(list.length<2)return '';return `<label class="enhance-picker"><span>選擇道具</span><select aria-label="強化目標" onchange="openEnhanceWindow(this.value)">${list.map(x=>`<option value="${esc(x.id)}" ${x.id===g.id?'selected':''}>${esc(equipmentDisplayName(x))} +${x.plus||0}</option>`).join('')}</select></label>`;}
  // Opened from the bag toolbar: without an id it starts on the first item that can be enhanced.
  globalThis.openEnhanceWindow=function(id){
    if(id==null||!enhanceable(findGear(id)))id=candidates()[0]?.id;
    const g=findGear(id);if(!g||g.unidentified||(!isToken(g)&&g.canEnhance===false))return false;
    gearId=String(id);const d=dialog();if(!draw())return false;
    if(!d.open)d.showModal();return true;
  };
  globalThis.closeEnhanceWindow=function(){const d=document.getElementById('enhance-window');gearId=null;if(d?.open)d.close();if(d)delete d.dataset.html;};
  globalThis.enhanceWindowEnhance=function(){if(!gearId)return false;const id=gearId;const out=enhance(id);if(findGear(id))draw();else closeEnhanceWindow();if(typeof render==='function')render();return out;};
  // The other operations stay in the gear window: open it with that section unfolded.
  globalThis.enhanceWindowOpenDrawer=function(kind){
    const id=gearId;closeEnhanceWindow();if(!id||typeof openUnifiedGearModal!=='function')return false;
    openUnifiedGearModal(id);const drawer=document.querySelector(`#modal [data-gear-drawer="${kind}"]`);if(drawer)drawer.open=true;return true;
  };
  globalThis.isEnhanceWindowOpen=()=>!!document.getElementById('enhance-window')?.open;
  const renderBase=render;render=function(...args){const out=renderBase.apply(this,args);if(gearId&&findGear(gearId)&&document.getElementById('enhance-window')?.open)draw();return out;};/* a destroyed item is closed by enhanceWindowEnhance after its result shows */
})();
