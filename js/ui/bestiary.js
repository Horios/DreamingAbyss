/* v0.185: 怪物圖鑑 page (探索 → 怪物圖鑑). One region at a time: each monster with the artwork it has in battle and a
   short, plain drop list grouped as 常見 / 少見 / 稀有 at the current difficulty. Replaces the 地區圖鑑 dialog that sat
   on the exploration page. */
(()=>{
  'use strict';
  let region=null;
  const unique=list=>[...new Set(list.filter(Boolean))];
  function regions(){return (globalThis.explorationMapChoices?.('boss')||MAPS.map((m,i)=>({index:i,name:m.name,unlocked:true}))).filter(x=>x.unlocked);}
  function selected(){const rows=regions();if(!rows.some(x=>x.index===region))region=rows.some(x=>x.index===party.map)?party.map:rows[0]?.index??0;return region;}
  function monsters(mi){return monsterCatalog().filter(m=>m.mapIndex===mi&&m.enabled!==false).sort((a,b)=>(a.kind==='boss')-(b.kind==='boss'));}
  // A rule's chance at the current difficulty, without temporary boosts.
  const chance=(rule,kind)=>effectiveDropChance(rule,{difficulty:party.difficulty||0,kind},0);
  const tier=c=>c>=.1?'常見':c>=.01?'少見':'稀有';
  function ruleName(r){
    if(r.type==='gem')return GEMS[Number(r.key)]?.name||'技能寶石';
    if(r.type==='ore')return '鍛鐵';
    // v0.206: the bestiary names the actual equipment of the monster's pool so players can look up sources.
    if(r.type==='monsterGear')return (r.pool||[]).map(p=>{const k=String(p.key).split(':');return ITEM_FORMS?.[Number(k[1])]?.[Number(k[2])]?.[Number(k[3])]?.name;}).filter(Boolean);
    if(r.type==='gemPool')return (r.pool||[]).map(p=>GEMS[Number(p.key)]?.name).filter(Boolean);
    if(r.type==='equipment'){const k=String(r.key||'').split(':');const f=ITEM_FORMS?.[Number(k[1])]?.[Number(k[2])]?.[Number(k[3])];return f?.name||r.name;}
    return String(r.name||r.key||'').replace(/（[^）]*）$/,'');
  }
  function drops(m,kind){
    const foe={monsterId:m.id,kind,lv:Number(MAPS[m.mapIndex]?.max)||1,region:m.mapIndex,difficulty:party.difficulty||0,mat:m.material||m.mat};
    const groups={常見:[],少見:[],稀有:[]};
    const material=foe.mat;if(material&&kind!=='boss')groups['常見'].push(material);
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
          const extracted=!!(globalThis.EmberwildStages?.isSkillExtractedToToken?.(sid)||globalThis.__EMBERWILD_SKILL_EXTRACTION?.isSkillExtracted?.(sid));
          const skillDesc=sk?(typeof globalThis.skillDisplayDesc==='function'?globalThis.skillDisplayDesc(sk):(sk.summary||sk.description||sk.desc||'')):'';
          out.push({
            gearName:info.form.name||r.name||info.formId,
            skillId:sid,
            skillName:sk?.name||sid,
            skillDesc:String(skillDesc||'').trim()||'穿戴或萃取至夥伴信物後可於戰鬥中啟用。',
            extracted
          });
        }
      }
    }
    return out;
  }
  function uniqueGearGuideHTML(entries){
    if(!entries.length)return '';
    return `<div class="bestiary-unique-guide">${entries.map(e=>`<div class="bestiary-unique-gear-row" data-bestiary-unique-skill="${esc(e.skillId)}"><div class="bestiary-unique-gear-head"><strong>${esc(e.gearName)}</strong><span class="gear-extract-badge ${e.extracted?'is-extracted':'is-unextracted'}">${e.extracted?'已萃取至夥伴信物':'未萃取'}</span></div><div class="bestiary-unique-gear-skill"><b>${esc(e.skillName)}</b>：${esc(e.skillDesc)}</div></div>`).join('')}</div>`;
  }
  const dropHTML=g=>Object.entries(g).filter(([,v])=>v.length).map(([k,v])=>`<p class="bestiary-drop"><b>${k}</b>${v.map(x=>esc(x)).join('、')}</p>`).join('')||'<p class="bestiary-drop">沒有額外掉落。</p>';
  function card(m){
    const e={name:m.name,monsterId:m.id,mat:m.material||m.mat,element:m.element,race:m.race,kind:m.kind};
    const art=globalThis.EmberwildBattleSummary?.artwork?.(e)||'';
    if(m.kind==='boss'){
      const guide=uniqueGearGuideHTML(uniqueGearGuideEntries(m,['boss']));
      return `<article class="bestiary-card bestiary-boss"><div class="bestiary-art">${art}</div><div class="bestiary-body"><h3>${esc(m.name)}<span class="tag">BOSS</span></h3>${guide}${dropHTML(drops(m,'boss'))}</div></article>`;
    }
    const normal=drops(m,'normal'),elite=drops(m,'elite'),known=new Set(Object.values(normal).flat()),extra={};
    for(const [k,v] of Object.entries(elite)){const more=v.filter(x=>!known.has(x));if(more.length)extra[k]=more;}
    const guide=uniqueGearGuideHTML(uniqueGearGuideEntries(m,['normal','elite']));
    return `<article class="bestiary-card"><div class="bestiary-art">${art}</div><div class="bestiary-body"><h3>${esc(m.name)}</h3>${guide}${dropHTML(normal)}<p class="bestiary-elite-note">${Object.keys(extra).length?'菁英另外可能掉落':'菁英：掉落相同，機率較高。'}</p>${Object.keys(extra).length?dropHTML(extra):''}</div></article>`;
  }
  function view(){
    const mi=selected(),rows=regions(),mode=MODES[party.difficulty||0]?.name||'普通';
    const tabs=rows.map(x=>`<button type="button" class="${x.index===mi?'primary':''}" aria-pressed="${x.index===mi}" onclick="setBestiaryRegion(${x.index})">${esc(x.name)}</button>`).join('');
    return heading('BESTIARY / 怪物圖鑑','怪物圖鑑')+`<section class="panel bestiary-page"><div class="bestiary-regions" role="group" aria-label="地區">${tabs}</div>`+
      `<p class="small bestiary-hint">圖鑑直接列出怪物獨特裝備技能與信物萃取狀態；掉落依目前難度（${esc(mode)}）分為常見、少見、稀有。</p><div class="bestiary-list">${monsters(mi).map(card).join('')||'<p>這個地區沒有怪物資料。</p>'}</div></section>`;
  }
  globalThis.setBestiaryRegion=function(i){i=Number(i);if(!regions().some(x=>x.index===i))return false;region=i;render();return true;};
  globalThis.bestiaryView=view;
  // The old 地區圖鑑 dialog opens this page on the current region.
  globalThis.showRegionBestiary=function(){if(!party)return false;region=party.map;closeModal?.();setTab('bestiary');return true;};
  const renderBase=render;
  render=function(...args){
    if(!(state&&party&&tab==='bestiary'))return renderBase.apply(this,args);
    tab='battle';renderBase.apply(this,args);tab='bestiary';
    const main=document.querySelector('#app .layout>main');if(main)main.innerHTML=(globalThis.gameSubtabsHTML?.('bestiary')||'')+view();
  };
})();
