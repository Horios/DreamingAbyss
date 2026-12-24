/* v0.185: 怪物圖鑑 page (探索 → 怪物圖鑑). One region at a time: each monster with the artwork it has in battle and a
   short, plain drop list grouped as 常見 / 少見 / 稀有 at the current difficulty. Replaces the 地區圖鑑 dialog that sat
   on the exploration page. */
(()=>{
  'use strict';
  let expandedMaps=null;
  const unique=list=>[...new Set(list.filter(Boolean))];
  const isBossKind=k=>k==='boss';
  function regions(){return (globalThis.explorationMapChoices?.('boss')||MAPS.map((m,i)=>({index:i,name:m.name,unlocked:true}))).filter(x=>x.unlocked);}
  function ensureExpanded(rows){
    if(!(expandedMaps instanceof Set)){
      expandedMaps=new Set();
      const active=rows.some(x=>x.index===party.map)?party.map:rows[0]?.index;
      if(active!==undefined)expandedMaps.add(active);
    }
    return expandedMaps;
  }
  function monsters(mi){return monsterCatalog().filter(m=>m.mapIndex===mi&&m.enabled!==false).sort((a,b)=>Number(isBossKind(a.kind))-Number(isBossKind(b.kind)));}
  // A rule's chance at the current difficulty, without temporary boosts.
  const chance=(rule,kind)=>effectiveDropChance(rule,{difficulty:party.difficulty||0,kind},0);
  const tier=c=>c>=.1?'常見':c>=.01?'少見':'稀有';
  function ruleName(r){
    if(r.type==='gem')return GEMS[gemIndex(r.key)]?.name||'技能寶石';
    if(r.type==='ore')return '鍛鐵';
    // v0.206: the bestiary names the actual equipment of the monster's pool so players can look up sources.
    if(r.type==='monsterGear')return (r.pool||[]).map(p=>{const k=EmberwildDropRework.parseForm(p.key);return k&&ITEM_FORMS?.[k.job]?.[k.slot]?.[k.index]?.name;}).filter(Boolean);
    if(r.type==='gemPool')return (r.pool||[]).map(p=>GEMS[gemIndex(p.key)]?.name).filter(Boolean);
    if(r.type==='equipment'){const k=String(r.key||'').split(':');const f=ITEM_FORMS?.[Number(k[1])]?.[Number(k[2])]?.[Number(k[3])];return f?.name||r.name;}
    return String(r.name||r.key||'').replace(/（[^）]*）$/,'');
  }
  function drops(m,kind){
    const foe={monsterId:m.id,kind,lv:Number(MAPS[m.mapIndex]?.max)||1,region:m.mapIndex,difficulty:party.difficulty||0,mat:m.material||m.mat};
    const groups={常見:[],少見:[],稀有:[]};
    const material=foe.mat;if(material&&!isBossKind(kind))groups['常見'].push(material);
    // v0.206: monsters no longer drop 粉塵 directly.
    for(const r of configuredDropRules(foe)){const c=chance(r,kind);if(c>0)groups[tier(c)].push(...[ruleName(r)].flat());}
    // Each item is listed once, in its most likely group.
    const seen=new Set();return Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,unique(v).filter(x=>!seen.has(x)&&seen.add(x))]));
  }
  function formFromKey(key){
    const k=String(key||'').split(':');
    if(k[0]!=='form'||k.length<4)return null;
    const job=Number(k[1]),slot=Number(k[2]),idx=Number(k[3]);
    const f=ITEM_FORMS?.[job]?.[slot]?.[idx];
    return f?{form:f,job,slot,idx,formId:f.id||`job${job}-slot${slot}-form${idx}`}:null;
  }
  function skillIdForForm(info){
    if(!info)return null;
    if(info.form?.skillId)return info.form.skillId;
    const rules=globalThis.__EMBERWILD_SKILLS?.system?.()?.equipment?.formRules||[];
    const match=rules.find(r=>r.formId===info.formId);
    return match?.skillId||null;
  }
  function uniqueGearGuideEntries(m,kinds){
    const out=[],seen=new Set();
    for(const kind of kinds){
      const foe={monsterId:m.id,kind,lv:Number(MAPS[m.mapIndex]?.max)||1,region:m.mapIndex,difficulty:party.difficulty||0,mat:m.material||m.mat};
      for(const r of configuredDropRules(foe)){
        if(chance(r,kind)<=0)continue;
        const keys=r.type==='equipment'?[r.key]:r.type==='monsterGear'?(r.pool||[]).map(p=>p.key):[];
        for(const key of keys){
          const info=formFromKey(key);if(!info)continue;
          const sid=skillIdForForm(info);if(!sid)continue;
          const dedup=info.formId+':'+sid;if(seen.has(dedup))continue;seen.add(dedup);
          const sk=globalThis.__EMBERWILD_SKILLS?.byId?.(sid);
          const skillDesc=sk?(typeof globalThis.skillDisplayDesc==='function'?globalThis.skillDisplayDesc(sk):(sk.summary||sk.description||sk.desc||'')):'';
          out.push({
            gearName:info.form.name||r.name||info.formId,
            skillId:sid,
            skillName:sk?.name||sid,
            skillDesc:String(skillDesc||'').trim()||'穿戴或萃取至夥伴信物後可於戰鬥中啟用。'
          });
        }
      }
    }
    return out;
  }
  function uniqueGearGuideHTML(entries){
    if(!entries.length)return '';
    return `<div class="bestiary-unique-guide">${entries.map(e=>`<div class="bestiary-unique-gear-row" data-bestiary-unique-skill="${esc(e.skillId)}"><div class="bestiary-unique-gear-head"><strong>${esc(e.gearName)}</strong></div><div class="bestiary-unique-gear-skill"><b>${esc(e.skillName)}</b>：${esc(e.skillDesc)}</div></div>`).join('')}</div>`;
  }
  const dropHTML=g=>Object.entries(g).filter(([,v])=>v.length).map(([k,v])=>`<p class="bestiary-drop"><b>${k}</b>${v.map(x=>esc(x)).join('、')}</p>`).join('')||'<p class="bestiary-drop">沒有額外掉落。</p>';
  function card(m){
    const e={name:m.name,monsterId:m.id,mat:m.material||m.mat,element:m.element,race:m.race,kind:m.kind};
    const art=globalThis.EmberwildBattleSummary?.artwork?.(e)||'';
    const trait=globalThis.EmberwildMonsterTraits?.[m.id];
    const EL=typeof ELEMENTS==='object'?ELEMENTS:{},RC=typeof RACES==='object'?RACES:{};
    const idHTML=`<p class="bestiary-identity"><span class="tag bestiary-elem bestiary-elem-${esc(m.element||'physical')}">${esc(EL[m.element]||'無屬性')}</span><span class="tag bestiary-race">${esc(RC[m.race]||m.race||'未知')}</span></p>`;
    // 每張卡片欄位順序固定：屬性/種族、怪物特性（沒有寫「無」）、專屬裝備、掉落。
    const traitHTML=`<p class="bestiary-drop bestiary-trait"><b>怪物特性</b>${trait?`${esc(trait.title)}：${esc(trait.summary)}`:'無'}</p>`;
    if(isBossKind(m.kind)){
      const dropKind='boss';
      const guide=uniqueGearGuideHTML(uniqueGearGuideEntries(m,[dropKind]));
      return `<article class="bestiary-card bestiary-boss"><div class="bestiary-art">${art}</div><div class="bestiary-body"><h3>${esc(m.name)}<span class="tag">BOSS</span></h3>${idHTML}${traitHTML}${guide}${dropHTML(drops(m,dropKind))}</div></article>`;
    }
    const normal=drops(m,'normal'),elite=drops(m,'elite'),known=new Set(Object.values(normal).flat()),extra={};
    for(const [k,v] of Object.entries(elite)){const more=v.filter(x=>!known.has(x));if(more.length)extra[k]=more;}
    const guide=uniqueGearGuideHTML(uniqueGearGuideEntries(m,['normal','elite']));
    return `<article class="bestiary-card"><div class="bestiary-art">${art}</div><div class="bestiary-body"><h3>${esc(m.name)}</h3>${idHTML}${traitHTML}${guide}${dropHTML(normal)}<p class="bestiary-elite-note">${Object.keys(extra).length?'菁英另外可能掉落':'菁英：掉落相同，機率較高。'}</p>${Object.keys(extra).length?dropHTML(extra):''}</div></article>`;
  }
  function mapSectionHTML(x,isOpen){
    const list=monsters(x.index);
    const normalMonsters=list.filter(m=>!isBossKind(m.kind));
    const bossMonsters=list.filter(m=>isBossKind(m.kind));
    const recLv=typeof mapRecommendedGearLevel==='function'?mapRecommendedGearLevel(x.index):null;
    const isCurrent=x.index===party.map;
    const groupsHTML=[];
    if(normalMonsters.length){
      groupsHTML.push(`<section class="bestiary-group bestiary-group-normal" data-bestiary-group="normal"><div class="bestiary-group-head"><h3>普通怪物</h3><span class="tag">${normalMonsters.length} 種</span></div><div class="bestiary-list">${normalMonsters.map(card).join('')}</div></section>`);
    }
    if(bossMonsters.length){
      groupsHTML.push(`<section class="bestiary-group bestiary-group-boss" data-bestiary-group="boss"><div class="bestiary-group-head"><h3>BOSS</h3><span class="tag bestiary-boss-tag">${bossMonsters.length} 種</span></div><div class="bestiary-list">${bossMonsters.map(card).join('')}</div></section>`);
    }
    return `<details class="bestiary-map-accordion${isCurrent?' is-current-map':''}" data-bestiary-map="${x.index}" ${isOpen?'open':''} ontoggle="syncBestiaryMapToggle(${x.index},this.open)">
      <summary class="bestiary-map-summary">
        <span class="bestiary-map-title">
          <span class="bestiary-map-chevron" aria-hidden="true">▸</span>
          <strong>${esc(x.name)}</strong>
          ${isCurrent?'<span class="tag bestiary-current-tag">目前探索</span>':''}
          ${recLv!=null?`<span class="small bestiary-map-rec">推薦等級 ${esc(recLv)}</span>`:''}
        </span>
        <span class="bestiary-map-counts">
          <span class="tag">普通怪物 ${normalMonsters.length}</span>
          <span class="tag bestiary-boss-tag">BOSS ${bossMonsters.length}</span>
        </span>
      </summary>
      <div class="bestiary-map-body">${groupsHTML.join('')||'<p class="small">這個地區沒有怪物資料。</p>'}</div>
    </details>`;
  }
  // 屬性相剋說明，只在頁面最上方列一次。
  function elementChartHTML(){
    const mult=(typeof GAME_BALANCE==='object'?GAME_BALANCE:null)?.combat?.elementMultipliers||{};
    const chart=typeof ELEMENT_STRENGTHS==='object'?ELEMENT_STRENGTHS:{};
    if(!Object.keys(chart).length)return '';
    const pct=v=>Math.round((Number(v)||1)*100)+'%';
    const rows=Object.entries(chart).map(([a,d])=>`<span class="tag bestiary-elem bestiary-elem-${a}">${esc(ELEMENTS[a])}</span> 剋 <span class="tag bestiary-elem bestiary-elem-${d}">${esc(ELEMENTS[d])}</span>`);
    return `<div class="bestiary-element-chart"><p class="small"><b>屬性相剋</b>${rows.join('　')}</p><p class="small">剋制 ${pct(mult.strong)}、被剋制 ${pct(mult.weak)}、同屬性 ${pct(mult.same)}、無屬性一律 ${pct(mult.neutral)}。種族增傷詞條對標示的種族生效。</p></div>`;
  }
  function view(){
    const rows=regions(),openSet=ensureExpanded(rows),mode=MODES[party.difficulty||0]?.name||'普通';
    return heading('BESTIARY / 怪物圖鑑','怪物圖鑑')+`<section class="panel bestiary-page">
      <div class="bestiary-toolbar">
        <p class="small bestiary-hint">點選地圖標題展開或收合；各地圖分開列出普通怪物與 BOSS，掉落依目前難度（${esc(mode)}）分為常見、少見、稀有。</p>
        <div class="bestiary-toolbar-actions">
          <button type="button" onclick="setAllBestiaryMaps(true)">全部展開</button>
          <button type="button" onclick="setAllBestiaryMaps(false)">全部收合</button>
        </div>
      </div>
      ${elementChartHTML()}
      <div class="bestiary-accordions">${rows.map(x=>mapSectionHTML(x,openSet.has(x.index))).join('')||'<p>目前沒有已開放的地圖。</p>'}</div>
    </section>`;
  }
  globalThis.syncBestiaryMapToggle=function(i,open){
    i=Number(i);
    const openSet=ensureExpanded(regions());
    if(open)openSet.add(i);else openSet.delete(i);
    return true;
  };
  globalThis.setAllBestiaryMaps=function(open){
    const rows=regions(),openSet=ensureExpanded(rows);
    openSet.clear();
    if(open)for(const x of rows)openSet.add(x.index);
    render();
    return true;
  };
  globalThis.setBestiaryRegion=function(i){
    i=Number(i);
    const rows=regions();
    if(!rows.some(x=>x.index===i))return false;
    const openSet=ensureExpanded(rows);
    openSet.add(i);
    render();
    return true;
  };
  globalThis.bestiaryView=view;
  // The old 地區圖鑑 dialog opens this page on the current region.
  globalThis.showRegionBestiary=function(region=party?.map){
    if(!party)return false;
    const rows=regions(),openSet=ensureExpanded(rows);
    openSet.add(rows.some(x=>x.index===region)?region:party.map);
    closeModal?.();
    setTab('bestiary');
    return true;
  };
  EmberwildSteps.wrap('render','bestiary',renderBase=>function(...args){
    if(!(state&&party&&tab==='bestiary'))return renderBase.apply(this,args);
    tab='battle';renderBase.apply(this,args);tab='bestiary';
    const main=document.querySelector('#app .layout>main');if(main)main.innerHTML=(globalThis.gameSubtabsHTML?.('bestiary')||'')+view();
    // The page borrows the battle layout; the side menu must still mark its category as current.
    const nav=document.querySelector('#app .layout>aside nav');if(nav&&globalThis.gameNavigationHTML)nav.innerHTML=gameNavigationHTML('bestiary');
  });
})();
