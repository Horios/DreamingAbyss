/* Cosmetic member portraits. All artwork comes from this trusted SVG catalog. */
(()=>{
  'use strict';
  const svg=body=>`<svg viewBox="0 0 64 64" width="64" height="64" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="32" cy="32" r="29" fill="currentColor" fill-opacity=".08" stroke-opacity=".35"/>${body}</svg>`;
  const catalog=Object.freeze([
    Object.freeze({id:'guardian',name:'守衛',art:svg('<path d="M20 28c0-10 5-16 12-16s12 6 12 16v17L32 53 20 45Z" fill="currentColor" fill-opacity=".14"/><path d="M18 29h28M32 14v17M25 35h4m6 0h4M32 36v10M24 20l-5-4m21 4 5-4"/>')}),
    Object.freeze({id:'mage',name:'秘法師',art:svg('<path d="m19 29 8-17 9 6 7 13M15 32c10-5 24-5 34 0-10 4-24 4-34 0Z" fill="currentColor" fill-opacity=".14"/><path d="M22 35v5a10 10 0 0 0 20 0v-5M19 51c7-5 19-5 26 0M31 23h4m-2-2v4M25 40h2m10 0h2"/>')}),
    Object.freeze({id:'ranger',name:'遊俠',art:svg('<path d="M15 43c1-17 9-29 17-29s16 12 17 29l-9 9H24Z" fill="currentColor" fill-opacity=".14"/><path d="M23 29c5-3 13-3 18 0l-2 12-7 6-7-6ZM27 34h2m6 0h2M42 15c8 0 10-5 10-5 0 10-4 17-12 17m2-5 6-8M18 49l-4 5m32-5 4 5"/>')}),
    Object.freeze({id:'healer',name:'療癒者',art:svg('<ellipse cx="32" cy="14" rx="13" ry="4"/><path d="M22 29c0-7 4-11 10-11s10 4 10 11v9a10 10 0 0 1-20 0ZM17 52c2-8 8-12 15-12s13 4 15 12" fill="currentColor" fill-opacity=".12"/><path d="M27 29h2m6 0h2M29 36h6M29 47h6m-3-3v7"/>')}),
    Object.freeze({id:'wanderer',name:'旅人',art:svg('<path d="m19 24 7-10h12l7 10M13 27c12-4 26-4 38 0M23 29v10a9 9 0 0 0 18 0V29M18 51c5-7 23-7 28 0M27 34h2m6 0h2"/><circle cx="44" cy="46" r="9" fill="var(--panel,#192327)"/><path d="m41 49 1-5 5-1-1 5Z" fill="currentColor" fill-opacity=".3"/>')}),
    Object.freeze({id:'phoenix',name:'鳳凰',art:svg('<path d="M31 25c-3-6-1-11 5-15l-1 10 7-3-4 11M29 30 13 19l5 16-8-2 15 13M36 30l15-11-5 16 8-2-15 13M26 36l6 8 6-8M25 46l-2 9 9-6 9 6-2-9" fill="currentColor" fill-opacity=".14"/><path d="m27 30 5 5 5-5m-9-5 3 1m5-1-3 1"/>')})
,
    ...['guardian','mage','ranger','healer'].map(base=>Object.freeze({id:base+'-f',name:{guardian:'女守衛',mage:'女秘法師',ranger:'女遊俠',healer:'女療癒者'}[base],base})),
    // Character designs of the story companions 艾琳 (irene) and 洛恩 (lorne); with paintings on they belong to them only.
    Object.freeze({id:'erin',name:'艾琳',base:'healer',owner:'irene'}),
    Object.freeze({id:'veteran',name:'洛恩',base:'guardian',owner:'lorne'})
  ]);
  const byId=new Map(catalog.map(x=>[x.id,x]));
  const defaults=['guardian','mage','ranger','healer'];
  // Painted artwork in assets/portraits; phoenix has no painting and keeps its icon.
  const PAINTED=new Set(['guardian','guardian-f','mage','mage-f','ranger','ranger-f','healer','healer-f','erin','veteran']);
  const STYLE_KEY='emberwild-art-style',STYLES=['artwork','simple'];
  let style='artwork';try{const v=localStorage.getItem(STYLE_KEY);if(STYLES.includes(v))style=v;}catch{}
  const ART_VER='20261216-v0336-01';
  const painted=()=>style==='artwork';
  const svgOf=c=>c.art||byId.get(c.base).art;
  const retryHandler=`onerror="if(!this.dataset.r){this.dataset.r='1';this.src=this.src.split('?')[0]+'?v=${ART_VER}&r='+Date.now();}else{this.onerror=null;const p=this.parentElement;if(p&&globalThis.EmberwildAvatars?.svgFallback){p.innerHTML=globalThis.EmberwildAvatars.svgFallback(this.dataset.avatarKey||'');}}"`;
  const art=c=>painted()&&PAINTED.has(c.id)?`<img class="avatar-img" data-avatar-key="${c.id}" src="data/art/portraits/${c.id}.webp?v=${ART_VER}" alt="" decoding="async" draggable="false" referrerpolicy="no-referrer" ${retryHandler}>`:svgOf(c);
  const fullArt=c=>PAINTED.has(c.id)?`<img src="data/art/portraits/${c.id}-full.webp?v=${ART_VER}" alt="${esc(c.name)}完整立繪" decoding="async" draggable="false" referrerpolicy="no-referrer" onerror="if(!this.dataset.r){this.dataset.r='1';this.src=this.src.split('?')[0]+'?v=${ART_VER}&r='+Date.now();}">`:'';
  const svgFallback=id=>{const c=byId.get(id);return c?svgOf(c):'';};
  if(typeof Image==='function'){for(const id of PAINTED){const img=new Image();img.referrerPolicy='no-referrer';img.src=`data/art/portraits/${id}.webp?v=${ART_VER}`;}}
  const allowed=c=>!painted()||c.owner===undefined;
  const choices=()=>catalog.filter(c=>painted()?c.owner===undefined:!!c.art);
  // Companions alternate between the male and female painting of their class .
  const FEMALE_COMPANIONS=new Set(['irene']);
  const defaultId=h=>{const base=defaults[h?.job];if(!base)return 'wanderer';return FEMALE_COMPANIONS.has(h?.companionId)?base+'-f':base;};
  const resolved=h=>{
    if(painted()){const own=catalog.find(c=>c.owner!==undefined&&c.owner===h?.companionId);if(own)return own;}
    const c=byId.get(h?.avatarId);return c&&allowed(c)?c:byId.get(defaultId(h));
  };
  let picker=null;

  function control(h){
    const key=memberKey(h);if(!Number.isInteger(key)&&!(typeof key==='string'&&key))return '';
    const choice=resolved(h),label=`${characterName(h)}的代表圖示：${choice.name}`;
    return `<span class="character-avatar-control avatar-${choice.base||choice.id}" data-avatar-owner="${esc(String(key))}" data-avatar-id="${choice.id}" role="img" aria-label="${esc(label)}" title="${esc(label)}">${art(choice)}</span>`;
  }

  function restorePickerFocus(){
    if(!picker)return;
    const previous=picker;picker=null;const modal=$('modal');
    modal.classList.remove('character-avatar-dialog');
    if(previous.label===null)modal.removeAttribute('aria-labelledby');else modal.setAttribute('aria-labelledby',previous.label);
    requestAnimationFrame(function focusTrigger(){
      if(modal.open)return;
      // The pointer guard may still have a redraw queued after the dialog closes.
      // Restore focus only after that redraw has replaced the original trigger.
      if(globalThis.isEmberwildUIInteracting?.()){requestAnimationFrame(focusTrigger);return;}
      document.querySelector(`.character-avatar-picker-row button`)?.focus({preventScroll:true});
    });
  }

  globalThis.showCharacterAvatarPicker=function(key){
    const h=partyMember(key);key=memberKey(h);if(!h||h!==party.members[0])return false;
    const modal=$('modal'),current=resolved(h);
    picker={key,label:picker?picker.label:modal.getAttribute('aria-labelledby')};
    modal.classList.add('character-avatar-dialog');modal.dataset.view='character-avatar';
    modal.setAttribute('aria-labelledby','character-avatar-title');
    modal.innerHTML=`<h2 id="character-avatar-title">${esc(characterName(h))} · 角色代表圖示</h2><p class="small">選擇主角的代表圖示，探索畫面會同步顯示。</p><div class="character-avatar-options" aria-label="角色代表圖示選項">${choices().map(choice=>`<button type="button" class="character-avatar-option avatar-${choice.base||choice.id}" data-avatar-choice="${choice.id}" aria-pressed="${current.id===choice.id}" onclick="setCharacterAvatar(${keyLiteral(key)},'${choice.id}')">${art(choice)}<span>${choice.name}</span>${current.id===choice.id?'<small>目前使用</small>':'<small>選擇圖示</small>'}</button>`).join('')}</div><div class="actions"><button type="button" onclick="setCharacterAvatar(${keyLiteral(key)},'')">使用職業預設圖示</button><button type="button" onclick="closeModal()">取消</button></div>`;
    if(!modal.open)modal.showModal();
    modal.querySelector('[aria-pressed="true"]')?.focus();return true;
  };

  globalThis.setCharacterAvatar=function(key,id){
    const h=partyMember(key);if(!h||h!==party.members[0]||id!==''&&!(byId.has(id)&&allowed(byId.get(id))))return false;
    const existed=Object.prototype.hasOwnProperty.call(h,'avatarId'),previous=h.avatarId;
    if(id==='')delete h.avatarId;else h.avatarId=id;
    try{
      if(save()===false)throw Error(saveFailureText());
    }catch(e){
      if(existed)h.avatarId=previous;else delete h.avatarId;
      toast('圖示未保存：'+e.message);return false;
    }
    closeModal();render();return true;
  };
  $('modal').addEventListener('close',restorePickerFocus);

  EmberwildSteps.wrap('rosterView','character-avatars',rosterBase=>function(){
    return rosterBase().replace(/(<article\b[^>]*\bdata-member-key="([^"]+)"[^>]*>[\s\S]*?<div class="[^"]*\bmember-identity\b[^"]*">)/g,(html,prefix,key)=>prefix+control(partyMember(key)));
  });
  EmberwildSteps.wrap('battleView','character-avatars',battleBase=>function(){
    return battleBase().replace(/(<article\b[^>]*\bdata-combat-id="([^"]+)"[^>]*>[\s\S]*?<div class="[^"]*\bunit-title\b[^"]*">)/g,(html,prefix,id)=>{
      const h=party?.members.find(x=>heroKey(x)===id);return h?prefix+control(h):prefix;
    });
  });
  function fullPortrait(h){
    if(!painted()||!h)return '';const c=resolved(h),img=fullArt(c);
    return img?`<figure class="character-full-portrait avatar-${c.base||c.id}" data-avatar-id="${c.id}">${img}${h===party.members[0]?pickerRow(h):''}</figure>`:'';
  }
  // The protagonist chooses an avatar on the 角色能力 page only; exploration shows the same choice.
  const pickerRow=h=>`<div class="character-avatar-picker-row">${control(h)}<button type="button" onclick="showCharacterAvatarPicker(${keyArg(h)})">更換代表圖示</button></div>`;
  EmberwildSteps.wrap('characterView','character-avatars',characterBase=>function(){
    const h=typeof pageHero==='function'?pageHero('character'):state;
    const top=fullPortrait(h)||(h===party.members[0]?pickerRow(h):'');
    return characterBase().replace('<div class="page-owner-content">','<div class="page-owner-content character-portrait-layout">'+top);
  });
  EmberwildSteps.wrap('partnerRosterView','character-avatars',partnerBase=>function(){
    return partnerBase().replace(/(<article\b[^>]*\bdata-member-key="([^"]+)"[^>]*>[\s\S]*?<div class="companion-roster-details">)/g,(html,prefix,key)=>prefix+fullPortrait(partyMember(key)));
  });
  globalThis.setArtStyle=function(value){
    if(!STYLES.includes(value))return false;style=value;
    try{localStorage.setItem(STYLE_KEY,value);}catch{}
    render();return true;
  };
  globalThis.artStyleOptionsView=()=>`<section class="panel option-row"><div><h2>角色與怪物圖示</h2><p class="small">角色圖片：顯示繪製的頭像、怪物圖與夥伴、角色能力頁的完整立繪。簡單圖示：使用原本的線條圖示。</p></div><select data-art-style aria-label="角色與怪物圖示" onchange="setArtStyle(this.value)">${STYLES.map(v=>`<option value="${v}" ${style===v?'selected':''}>${v==='artwork'?'角色圖片':'簡單圖示'}</option>`).join('')}</select></section>`;
  addEventListener('storage',e=>{if(e.key===STYLE_KEY||e.key===null){const v=e.newValue;style=STYLES.includes(v)?v:'artwork';if(party)render();}});
  globalThis.EmberwildAvatars=Object.freeze({catalog,ids:Object.freeze(catalog.map(x=>x.id)),resolvedId:h=>resolved(h).id+(painted()?':art':''),control,portrait:h=>art(resolved(h)),fullPortrait,svgFallback,get style(){return style;},isKnownId:id=>typeof id==='string'&&byId.has(id)});
  // Card-wide hit effects are centred on the card; with a painting the portrait sits higher, so centre them on it.
  const fxObserver=new MutationObserver(list=>{
    for(const m of list)for(const n of m.addedNodes){
      if(!(n instanceof HTMLElement)||!n.classList.contains('battle-fx'))continue;
      const card=n.parentElement;if(!card?.classList.contains('unit'))continue;
      const icon=card.querySelector('.battle-enemy-icon:has(img)'),svg=n.querySelector(':scope>svg');if(!icon||!svg)continue;
      const c=card.getBoundingClientRect(),i=icon.getBoundingClientRect();if(!c.height||!i.height)continue;
      svg.style.top=((i.top+i.height/2-c.top)/c.height*100).toFixed(2)+'%';
      svg.style.left=((i.left+i.width/2-c.left)/c.width*100).toFixed(2)+'%';
    }
  });
  fxObserver.observe(document.getElementById('app')||document.body,{childList:true,subtree:true});
})();
