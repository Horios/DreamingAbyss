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
    if(isToken(g)){const t=E().tokenGainText(g,g.plus||0);return t.includes('+')?t.split(' / ').map(x=>x.split(' ')):[];}
    const a=gearStatBreakdown(g).total,b=gearStatBreakdown({...g,plus:(g.plus||0)+1}).total;
    return Object.keys(STAT_LABELS).filter(k=>(b[k]||0)!==(a[k]||0)).map(k=>[STAT_LABELS[k],`${b[k]-a[k]>0?'+':''}${b[k]-a[k]}`]);
  }
  function failText(r){return r.fail==='destroy'?'失敗時裝備損毀':Number.isInteger(r.fail)?`失敗時降至 +${r.fail}`:'失敗不降級';}
  const OPS=[['enhance','裝備強化'],['reforge','洗鍊'],['socket','寶石鑲嵌'],['extract','信物萃取'],['blessing','女神恩賜']];
  let op='enhance',pickTab='bag';
  const identified=g=>!!g&&!g.unidentified;
  const enhanceable=g=>identified(g)&&(isToken(g)||g.canEnhance!==false);
  const blessingAPI=()=>globalThis.__EMBERWILD_GODDESS_BLESSING;
  // Which items each tab can work on.
  const fits={enhance:enhanceable,reforge:g=>identified(g)&&!isToken(g),socket:g=>identified(g)&&!isToken(g)&&g.skillSockets?.count>0,extract:g=>identified(g)&&!isToken(g)&&!!g.skillId,blessing:g=>!!blessingAPI()?.canSelectInWorkshop?.(g)};
  const fit=g=>(fits[op]||enhanceable)(g);
  function sideHTML(){
    return `<aside class="enhance-side"><div class="enhance-window-title">ENHANCE</div>
      <nav class="enhance-menu" aria-label="裝備改造">${OPS.map(([id,label])=>`<button type="button" class="${id===op?'is-active':''}" ${id===op?'aria-current="page"':''} ${id==='blessing'?'data-tutorial-target="enhance.blessingTab"':''} onclick="enhanceWindowOpenDrawer('${id}')">${label}</button>`).join('')}</nav>
    </aside>`;
  }
  // Only the numbers of the item in the window, never the hero's totals.
  function gearStatsHTML(g){
    let rows;
    if(isToken(g))rows=String(gearDesc(g)||'').split(' / ').filter(Boolean).map(v=>{const m=v.match(/^(.*?)\s*([+\-−][^\s]*)$/);return m?[m[1],m[2]]:['',v];});
    // v0.306.01: the same totals as the gear details window (body, enhancement, affix and gems together), so the two
    // windows show the same numbers; the affix line names its rarity.
    else{let values=[];try{values=globalThis.equipmentAbilitySummary?.(g)?.values||[];}catch{}
      if(values.length)rows=values.map(v=>{const m=String(v).match(/^(.*?)\s*([+\-−][^\s]*)$/);return m?[m[1],m[2]]:['',String(v)];});
      else{const t=gearStatBreakdown(g).total;rows=Object.keys(STAT_LABELS).filter(k=>t[k]).map(k=>[STAT_LABELS[k],typeof num==='function'?num(t[k]):t[k]]);}
      if(!values.length)for(const a of Array.isArray(g.affix)?g.affix:[]){if(!a)continue;let label='';try{label=typeof affixLabel==='function'?affixLabel(a,g):'';}catch{}if(label)rows.push(['附加（'+(AFFIX_RANK[a.rank??0]||'普通')+'）',label]);}
      const sock=g.skillSockets;if(sock?.count){const gems=(sock.gems||[]).filter(x=>x!==null&&x!==undefined);rows.push(['鑲嵌孔',`${gems.length} / ${sock.count}`]);if(!values.length)for(const id of gems)if(GEMS[id])rows.push([GEMS[id].name,GEMS[id].desc||'']);}}
    return `<section class="enhance-box enhance-gear-stats"><h3>裝備屬性（總計）</h3>${rows.length?`<dl>${rows.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`:'<p class="small">沒有數值屬性</p>'}</section>`;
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
        <section class="enhance-box"><h3>使用材料</h3><div class="enhance-cost">${typeof itemCostHTML==='function'?itemCostHTML(g):''}</div>${ownedHTML(g)}</section>
        <div class="enhance-go"><button type="button" class="primary" onclick="enhanceWindowEnhance()" ${ready?'':'disabled'}>強化</button>${ready?'':'<p class="small">材料不足</p>'}</div>`;
    }
    return `<div class="enhance-step"><span>★ +${plus}</span>${r?`<span class="enhance-arrow">›››</span><span>★ +${target}</span>`:''}</div>${body}`;
  }
  // Owned amount of each material this enhance needs.
  function ownedHTML(g){
    if(typeof upgradeMaterials!=='function')return '';
    const c=upgradeMaterials(g),x=c.exclusive,have=k=>typeof materialCount==='function'?materialCount(k):Number(state?.materials?.[k])||0;
    const list=[['鍛鐵',c.ore],['粉塵',c.dust],['以太鍛鐵',c.ether],...(x?[[x.material,x.quantity]]:[])].filter(([,n])=>n>0);
    if(!list.length)return '';
    return `<ul class="enhance-owned">${list.map(([k,n])=>{const h=have(k);return `<li class="${h<n?'is-short':''}"><span>${esc(k)}</span><b>${h.toLocaleString()} / ${Number(n).toLocaleString()}</b></li>`;}).join('')}</ul>`;
  }
  const ROMAN=['','I','II','III','IV','V','VI'];
  // Item hover description (the shared item tooltip reads these attributes).
  function hoverData(x){const id=globalThis.__EMBERWILD_GEAR_CATALOGUE_KEY?.(x)||(isToken(x)?{kind:'token',key:x.tokenId}:{kind:'equipment',key:''});return `data-item-kind="${esc(id.kind)}" data-item-key="${esc(id.key)}" data-item-gear="${esc(x.id)}" data-item-context="reference"`;}
  function gemIcon(idx,{count,cls='',onclick='',disabled=false,label=''}={}){
    const gem=GEMS[idx];if(!gem)return '';let svg='';try{svg=globalThis.__EMBERWILD_ITEM_PRESENTATION?.icon('gem',String(idx))||'';}catch{}
    return `<button type="button" class="enhance-gem ${cls}" style="--gem-color:${esc(gem.color||'#ccc')}" data-item-kind="gem" data-item-key="${idx}" data-item-context="reference" aria-label="${esc(label||gem.name)}：${esc(gem.desc||'')}" ${onclick?`onclick="${onclick}"`:''} ${disabled?'disabled':''}>${svg}<span class="enhance-gem-tier">${ROMAN[gem.tier]||gem.tier}</span>${count!==undefined?`<span class="enhance-gem-count">${count}</span>`:''}</button>`;
  }
  let sockIdx=0;
  function socketBody(g){
    if(globalThis.EmberwildStages&&!EmberwildStages.isUnlocked('socket'))return `<section class="enhance-box enhance-op enhance-op-socket"><p class="small">${EmberwildStages.lockBadgeHTML('socket',{compact:true})}</p></section>`;
    const sock=g.skillSockets,h=playerHero();if(sockIdx>=sock.count)sockIdx=0;
    const slots=sock.gems.map((id,n)=>id===null||id===undefined?`<button type="button" class="enhance-socket${n===sockIdx?' is-active':''}" onclick="enhanceWindowSocket(${n})" aria-label="第 ${n+1} 孔：空孔">空</button>`:gemIcon(id,{cls:'enhance-socket'+(n===sockIdx?' is-active':''),onclick:`enhanceWindowSocket(${n})`,label:`第 ${n+1} 孔：${GEMS[id]?.name}`})).join('');
    const owned=GEMS.map((gem,idx)=>({idx,count:h?.gems?.[idx]||0})).filter(x=>x.count>0);
    const cur=sock.gems[sockIdx];
    return `<section class="enhance-box enhance-op enhance-op-socket"><h3>鑲嵌孔（第 ${sockIdx+1} 孔已選）</h3><div class="enhance-socket-row">${slots}</div>
      <h3>持有寶石 · 點擊鑲入選取的孔</h3>${owned.length?`<div class="enhance-gem-grid">${owned.map(x=>gemIcon(x.idx,{count:x.count,onclick:`enhanceWindowGem(${x.idx})`,disabled:cur===x.idx})).join('')}</div>`:'<p class="small">目前沒有可鑲嵌的寶石。</p>'}
      ${cur!==null&&cur!==undefined?`<div class="enhance-go"><button type="button" onclick="enhanceWindowGem(-1)">拆除第 ${sockIdx+1} 孔寶石</button></div>`:''}</section>`;
  }
  let targetId=null,pickFor='main';
  const skillOf=g=>!g||isToken(g)||!g.skillId?null:globalThis.__EMBERWILD_SKILLS?.byId?.(g.skillId)||null;
  const sharedBag=()=>party?.sharedGear?.items||state?.bag||[];
  // Extraction pairs the item in the window with a token (or, for a token, with a skill gear) picked the same way.
  const targetFits=g=>{const main=findGear(gearId);return !!g&&!g.unidentified&&isToken(g);};
  function extractBody(g){
    if(globalThis.EmberwildStages&&!EmberwildStages.isUnlocked('tokenExtraction'))return `<section class="enhance-box enhance-op enhance-op-extract"><p class="small">${EmberwildStages.lockBadgeHTML('tokenExtraction',{compact:true})}</p></section>`;
    let t=targetId?findGear(targetId):null;if(t&&!targetFits(t)){t=null;targetId=null;}
    const token=isToken(g),src=token?t:g,tok=token?g:t,sk=skillOf(src);
    const label=token?'技能裝備':'夥伴信物';
    const frame=t?`<button type="button" class="enhance-item-frame enhance-target-frame item-quality-${gearTierKey(t)}" ${hoverData(t)} onclick="enhanceWindowOpenPicker('target')" aria-label="更換${label}">${icon(t)}</button>`:`<button type="button" class="enhance-item-frame enhance-target-frame is-empty" onclick="enhanceWindowOpenPicker('target')" aria-label="選擇${label}">＋</button>`;
    const cur=tok?.extractedSkillId&&globalThis.__EMBERWILD_SKILLS?.byId?.(tok.extractedSkillId);
    return `<section class="enhance-box enhance-op enhance-op-extract"><h3>萃取對象：${label}</h3>
      <p class="enhance-warning" role="note">注意：萃取後技能裝備會被破壞，無法復原。</p>
      <div class="enhance-target">${frame}<div><div class="enhance-item-name">${t?esc(equipmentDisplayName(t)):'點擊選擇'+label}</div><p class="enhance-hint">點擊左側格子選擇${label}</p></div></div>
      ${sk&&tok?`<p class="small">「${esc(sk.name)}」將永久萃取到「${esc(equipmentDisplayName(tok))}」，原裝備會消耗${cur?`；信物原有技能「${esc(cur.name)}」會被覆蓋`:''}。</p>`:''}
      <div class="enhance-go"><button type="button" class="primary" onclick="enhanceWindowExtract()" ${sk&&tok?'':'disabled'}>萃取</button></div></section>`;
  }
  function blessingGuideHTML(){
    const cfg=blessingAPI()?.WILDERNESS;
    const matName=cfg?.name||'女神恩賜－荒野';
    const goldCost=(cfg?.upgradeGold??50000).toLocaleString();
    const recipeText=(cfg?.recipe||[]).map(r=>`${r.material} ×${r.qty}`).join('、');
    return `<section class="enhance-box enhance-blessing-guide" data-tutorial-target="enhance.blessingPanel">
      <h3>女神恩賜教學</h3>
      <ol class="enhance-blessing-steps">
        <li><b>合成恩賜素材：</b>前往城鎮「素材製作」，以 ${esc(recipeText||'毒蛇之牙 ×200、劫匪銅幣 ×200、裹沙之羽 ×200、魔力石塊 ×3')} 製作「${esc(matName)}」。</li>
        <li><b>適用裝備範圍：</b>限「無名密林（第一張地圖）」的怪物掉落裝備與 BOSS 製作裝備（古木誓約系列），不含新手裝、劇情裝與商店裝。</li>
        <li><b>升階至 Lv.10：</b>放入裝備後消耗「${esc(matName)} ×1」與 ${goldCost} 金幣，基底數值升至 10 級水準，並完整保留原有 +N 強化、隨機詞綴、寶石鑲嵌與裝備技能。</li>
      </ol>
      <div class="enhance-blessing-actions">
        <button type="button" onclick="closeEnhanceWindow();openTownHub('materials')">前往素材製作</button>
        <button type="button" onclick="enhanceWindowBlessingGuide()">開啟教學彈窗</button>
      </div>
    </section>`;
  }
  function blessingBody(g){
    const info=blessingAPI()?.previewWilderness?.(g);
    if(!info)return `<section class="enhance-box"><p class="small">女神恩賜系統尚未就緒。</p></section>${blessingGuideHTML()}`;
    const matSlot=typeof itemSlotHTML==='function'?itemSlotHTML('material',info.recipe.name,{count:info.needMaterial,detailLabel:'所需數量'}):`<span>${esc(info.recipe.name)} ×${info.needMaterial}</span>`;
    const shortMat=info.haveMaterial<info.needMaterial,shortGold=info.haveGold<info.needGold;
    const shortReason=shortMat&&shortGold?'素材與金幣不足':shortMat?`缺少 ${info.recipe.name}`:`金幣不足（需 ${info.needGold.toLocaleString()} 金幣）`;
    let body;
    if(info.alreadyBlessed){
      body=`<p class="enhance-note gold">此裝備已接受「${esc(info.recipe.name)}」，基底數值已達 Lv.${info.afterLevel}。</p>`;
    }else if(!info.eligible){
      body=`<p class="enhance-note small">僅限無名密林（第一張地圖）的怪物掉落裝備與 BOSS 製作裝備。</p>`;
    }else{
      body=`<section class="enhance-box"><h3>恩賜後數值變化</h3>${info.delta.length?`<ul class="enhance-delta">${info.delta.map(d=>`<li><span>${esc(d.label)}</span><b>${d.before} → ${d.after} (+${d.diff})</b></li>`).join('')}</ul>`:'<p class="small">數值無變化</p>'}<p class="small">完整保留原有 +N 強化、隨機詞綴、寶石鑲嵌與裝備技能。</p></section>
        <section class="enhance-box"><h3>使用材料與費用</h3>
          <div class="enhance-blessing-cost">${matSlot}<span class="enhance-blessing-gold">◈ ${info.needGold.toLocaleString()} 金幣</span></div>
          <ul class="enhance-owned">
            <li class="${shortMat?'is-short':''}"><span>${esc(info.recipe.name)}</span><b>${info.haveMaterial.toLocaleString()} / ${info.needMaterial.toLocaleString()}</b></li>
            <li class="${shortGold?'is-short':''}"><span>金幣</span><b>${info.haveGold.toLocaleString()} / ${info.needGold.toLocaleString()}</b></li>
          </ul>
        </section>
        <div class="enhance-go"><button type="button" class="primary" onclick="enhanceWindowBless()" ${info.ready?'':'disabled'}>施予女神恩賜</button>${info.ready?'':`<p class="small">${esc(shortReason)}</p>`}</div>`;
    }
    return `<div class="enhance-step"><span>Lv.${info.beforeLevel}</span><span class="enhance-arrow">${info.alreadyBlessed?'✓':'›››'}</span><span>Lv.${info.afterLevel}</span></div>${body}${blessingGuideHTML()}`;
  }
  function opBody(g){
    if(op==='enhance')return enhanceBody(g);
    if(op==='socket')return socketBody(g);
    if(op==='extract')return extractBody(g);
    if(op==='blessing')return blessingBody(g);
    const html=globalThis.__EMBERWILD_GEAR_OPS?.[op]?.(g)||'';
    return `<section class="enhance-box enhance-op enhance-op-${op}">${html||'<p class="small">這件道具不能進行此操作。</p>'}</section>`;
  }
  function mainHTML(g){
    const title=OPS.find(x=>x[0]===op)?.[1]||'裝備強化';
    const head=`<div class="enhance-window-title"><span>${esc(title)}</span><button type="button" class="enhance-close" onclick="closeEnhanceWindow()" aria-label="關閉強化視窗">×</button></div>`;
    if(!g){
      const emptyNote=op==='blessing'
        ?'背包與裝備欄目前沒有可施予女神恩賜的第一張地圖裝備（無名密林怪物掉落裝備或 BOSS 製作裝備）。'
        :'背包與裝備欄沒有可進行此操作的道具。';
      return `<section class="enhance-main">${head}<div class="enhance-item"><button type="button" class="enhance-item-frame is-empty" onclick="enhanceWindowOpenPicker()" aria-label="選擇裝備">＋</button><div class="enhance-item-name">點擊放入裝備</div><p class="enhance-hint">點擊中央裝備格選擇要改造的裝備</p></div>${candidates().length?'':`<p class="enhance-note small">${emptyNote}</p>`}${op==='blessing'?blessingGuideHTML():''}</section>`;
    }
    const name=esc(equipmentDisplayName(g)),q=gearTierKey(g);
    const quality=isToken(g)?'夥伴信物':(typeof qualityTag==='function'?qualityTag(g):'');
    return `<section class="enhance-main">${head}
      <div class="enhance-item"><button type="button" class="enhance-item-frame item-quality-${q}" onclick="enhanceWindowOpenPicker()" aria-label="更換裝備" title="點擊更換裝備">${icon(g)}</button><div class="enhance-item-name">${name}</div><p class="enhance-hint">點擊中央裝備格可更換裝備</p></div>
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
  // Tokens sort by rarity (high first), then kind, then enhancement level, after other items (which keep their order).
  function tokenOrder(a,b){if(!isToken(a)||!isToken(b))return isToken(a)-isToken(b);return (b.rar||0)-(a.rar||0)||String(a.tokenId).localeCompare(String(b.tokenId))||(b.plus||0)-(a.plus||0);}
  function companionTokenGroups(){
    const lead=typeof playerHero==='function'?playerHero():null,members=(party?.members||[]).filter(h=>h!==lead&&h.tokenId!==undefined);
    const tokens=hs=>hs.map(h=>h.tokenId&&findGear(h.tokenId)).filter(Boolean),active=new Set(party?.active||[]);
    return [tokens(members.filter(h=>active.has(memberKey(h)))),tokens(members.filter(h=>!active.has(memberKey(h))))];
  }
  // The item picker: a second window with the bag and the worn slots.
  function picker(){
    let d=document.getElementById('enhance-picker');
    if(!d){d=document.createElement('dialog');d.id='enhance-picker';d.className='enhance-picker-window';d.setAttribute('aria-label','選擇裝備');document.body.appendChild(d);
      d.addEventListener('cancel',e=>{e.preventDefault();enhanceWindowClosePicker();});}
    return d;
  }
  function pickerHTML(){
    const worn=new Set(wornList().map(g=>g.id));
    const wornAny=g=>worn.has(g.id)||(typeof gearWearer==='function'&&!!gearWearer(g.id));
    // Main picker's worn tab: the protagonist's gear, then the two active companions' tokens, then the reserve companions' tokens, each group on its own row.
    const groups=pickFor==='target'?[sharedBag().filter(g=>targetFits(g)&&(pickTab==='worn')===wornAny(g)).sort(tokenOrder)]:pickTab==='worn'?[wornList().filter(fit),...companionTokenGroups().map(l=>l.filter(fit))]:[(state?.bag||[]).filter(g=>fit(g)&&!wornAny(g)).sort(tokenOrder)];
    const cell=x=>{const q=gearTierKey(x);return `<button type="button" class="enhance-pick item-quality-${q}${x.id===(pickFor==='target'?targetId:gearId)?' is-current':''}" data-gear-id="${esc(x.id)}" ${hoverData(x)} onclick="enhanceWindowPick('${esc(x.id)}')" aria-label="${esc(equipmentDisplayName(x))} +${x.plus||0}">${icon(x)}<span class="enhance-pick-plus">+${x.plus||0}</span></button>`;};
    const cells=groups.filter(l=>l.length).map(l=>l.map(cell).join('')).join('<span class="enhance-pick-break" aria-hidden="true"></span>');
    return `<div class="enhance-window-title"><span>${pickFor==='target'?(isToken(findGear(gearId))?'選擇技能裝備':'選擇夥伴信物'):'選擇裝備'}</span><button type="button" class="enhance-close" onclick="enhanceWindowClosePicker()" aria-label="關閉選擇視窗">×</button></div>
      <div class="enhance-pick-tabs" role="tablist">${[['bag','背包'],['worn','裝備欄']].map(([id,l])=>`<button type="button" role="tab" aria-selected="${id===pickTab}" class="${id===pickTab?'is-active':''}" onclick="enhanceWindowPickerTab('${id}')">${l}</button>`).join('')}</div>
      ${cells?`<div class="enhance-pick-grid">${cells}</div>`:'<p class="enhance-note small">沒有可放入的道具。</p>'}`;
  }
  function maybeStartBlessingTutorial(){
    const T=globalThis.__EMBERWILD_TUTORIAL;
    if(!T)return;
    T.notify?.('blessingOpened');
    if(party?.tutorials?.auto===false)return;
    const r=T.records?.()?.records?.goddess_blessing;
    if(!r?.completed&&!r?.skipped)T.start?.('goddess_blessing','normal');
  }
  globalThis.enhanceWindowBlessingGuide=function(){
    const T=globalThis.__EMBERWILD_TUTORIAL;
    if(!T?.start)return false;
    const out=T.start('goddess_blessing','replay');
    if(!out?.ok)T.start('goddess_blessing','normal');
    return true;
  };
  globalThis.enhanceWindowOpenPicker=function(kind){pickFor=kind==='target'?'target':'main';const d=picker();d.innerHTML=pickerHTML();if(!d.open)d.showModal();return true;};
  globalThis.enhanceWindowPickerTab=function(t){pickTab=t==='worn'?'worn':'bag';const d=picker();d.innerHTML=pickerHTML();};
  globalThis.enhanceWindowClosePicker=function(){const d=document.getElementById('enhance-picker');if(d?.open)d.close();};
  globalThis.enhanceWindowPick=function(id){
    if(pickFor==='target'){if(!targetFits(findGear(id)))return false;targetId=String(id);}
    else{if(!fit(findGear(id)))return false;if(gearId!==String(id)){targetId=null;sockIdx=0;}gearId=String(id);}
    enhanceWindowClosePicker();draw();return true;};
  globalThis.enhanceWindowSocket=function(n){sockIdx=Number(n)||0;draw();globalThis.__EMBERWILD_TUTORIAL?.notify?.('socketSelected');return true;};
  globalThis.enhanceWindowGem=function(idx){if(!gearId)return false;const ok=socketEquipmentGem(gearId,sockIdx,Number(idx));draw();return ok;};
  globalThis.enhanceWindowExtract=function(){
    const g=findGear(gearId),t=findGear(targetId);if(!g||!t)return false;
    const [src,tok]=isToken(g)?[t,g]:[g,t];
    const ok=extractSkillToToken(src.id,tok.id);
    if(ok){gearId=null;targetId=null;op='extract';}
    if(!document.getElementById('enhance-window')?.open)dialog().showModal();
    draw();return ok;};
  globalThis.enhanceWindowBless=function(){
    if(!gearId)return false;
    const ok=globalThis.applyGoddessBlessingWilderness?.(gearId);
    draw();if(typeof render==='function')render();
    return !!ok;
  };
  // Opened from the town workshop, the bag or the gear window; without an id it starts on the first item that fits.
  globalThis.openEnhanceWindow=function(id,kind){
    if(kind&&OPS.some(x=>x[0]===kind))op=kind;else if(id!=null)op='enhance';
    if(id!=null&&findGear(id)&&!fit(findGear(id)))return false;
    if(id==null||!fit(findGear(id)))id=candidates()[0]?.id??null;
    const nextId=id==null?null:String(id);
    if(gearId!==nextId){targetId=null;sockIdx=0;}
    gearId=nextId;const d=dialog();draw();
    if(!d.open)d.showModal();
    if(gearId)globalThis.__EMBERWILD_TUTORIAL?.notify?.('enhanceOpened');
    if(op==='socket'&&gearId)globalThis.__EMBERWILD_TUTORIAL?.notify?.('socketsOpened');
    if(op==='blessing')maybeStartBlessingTutorial();
    return true;
  };
  globalThis.closeEnhanceWindow=function(){enhanceWindowClosePicker();const d=document.getElementById('enhance-window');gearId=null;if(d?.open)d.close();if(d)delete d.dataset.html;};
  globalThis.enhanceWindowRefresh=function(){if(document.getElementById('enhance-window')?.open)draw();};
  globalThis.enhanceWindowEnhance=function(){if(!gearId)return false;const id=gearId;const out=enhance(id);if(!findGear(id))gearId=null;draw();if(typeof render==='function')render();return out;};
  // Extracting uses up the source item: follow the token that received the skill.
  globalThis.enhanceWindowExtracted=function(from,to){if(gearId===String(from))gearId=null;enhanceWindowRefresh();};
  // The five operations are tabs of this window.
  globalThis.enhanceWindowOpenDrawer=function(kind){
    if(!OPS.some(x=>x[0]===kind))return false;op=kind;
    if(gearId&&!fit(findGear(gearId)))gearId=null;
    if(!gearId&&kind==='blessing')gearId=candidates()[0]?.id??null;
    targetId=null;draw();
    if(kind==='socket'&&gearId)globalThis.__EMBERWILD_TUTORIAL?.notify?.('socketsOpened');
    if(kind==='blessing')maybeStartBlessingTutorial();
    return true;
  };
  globalThis.isEnhanceWindowOpen=()=>!!document.getElementById('enhance-window')?.open;
  const renderBase=render;render=function(...args){const out=renderBase.apply(this,args);if(document.getElementById('enhance-window')?.open)draw();return out;};
})();
