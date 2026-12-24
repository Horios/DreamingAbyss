(()=>{
  const T=__EMBERWILD_TEAMS;
  const pageHeroBase=pageHero;
  pageHero=function(page=tab){return ['character','skills'].includes(page)&&T.player()?T.player():pageHeroBase(page);};
  // Each plan is a collapsible block; the plan in use starts expanded, and a player's choice is kept per plan.
  const openPlans=new Map();
  // The whole plan block folds too (open by default; always open until the plan has a class).
  // The plan block starts folded to save space; the viewer's choice is kept in this browser.
  const PANEL_KEY='emberwild-team-plan-panel-open';
  let planPanelOpen=false;try{planPanelOpen=localStorage.getItem(PANEL_KEY)==='1';}catch{}
  globalThis.rememberTeamPlanPanel=open=>{planPanelOpen=!!open;try{localStorage.setItem(PANEL_KEY,planPanelOpen?'1':'0');}catch{}};
  globalThis.rememberTeamPlanCard=(id,open)=>{if(typeof id==='string')openPlans.set(id,!!open);};
  function panel(){if(!T.build())return '';const p=T.plan(),busy=T.busy(),limit=T.settings().maxPlans;const panelOpen=p.job===null||planPanelOpen;return `<section class="panel team-plan-panel"><details class="team-plan-fold" ${panelOpen?'open':''} ontoggle="rememberTeamPlanPanel(this.open)"><summary><h2>隊伍方案 · <span class="team-plan-star" aria-hidden="true">★</span> ${esc(p.name)}</h2><span class="small">${p.job===null?'尚未選擇職業':esc(CLASSES[p.job].name)} · ${T.build().plans.length} 個方案</span>${busy?'<span class="tag team-plan-busy">探索中</span>':''}<span class="small team-plan-hint">展開以切換或管理方案</span></summary>${busy?'<div class="row"><button onclick="stopTeamExploration()">停止探索並結束遭遇</button></div>':''}<p class="small team-build-note">人物等級、技能解鎖與背包共用；技能學習、裝配及夥伴配置各隊獨立。${busy?'目前正在探索或遭遇中，請先停止探索。':''}</p><div class="team-plan-list">${T.build().plans.map((x,i)=>{const active=x.id===p.id;return `<details class="team-plan-card ${active?'current':''}" data-team-plan="${esc(x.id)}" data-team-plan-active="${active?'true':'false'}" ${(openPlans.has(x.id)?openPlans.get(x.id):active)?'open':''} ontoggle="rememberTeamPlanCard('${esc(x.id)}',this.open)"><summary><b class="team-plan-name">${active?'<span class="team-plan-star" aria-label="目前使用中">★</span> ':''}${esc(x.name)}</b>${active?'<span class="tag team-plan-active-badge">使用中</span>':''}<span class="small">${x.job===null?'尚未選擇職業':esc(CLASSES[x.job].name)}${active?'':' · 候選方案'}</span></summary><p class="small">夥伴：${x.companions.map(k=>esc(characterName(partyMember(k)))).join('、')||'未配置'}</p><div class="actions"><button onclick="switchTeamPlan('${x.id}')" ${busy||active?'disabled':''}>${active?'使用中':'切換'}</button><button onclick="renameTeamPlan('${x.id}')" ${busy?'disabled':''}>改名</button><button onclick="copyTeamPlan('${x.id}')" ${busy||T.build().plans.length>=limit?'disabled':''}>複製</button><button onclick="clearTeamPlan('${x.id}')" ${busy?'disabled':''}>清空配置</button><button class="danger" onclick="deleteTeamPlan('${x.id}')" ${busy||i===0?'disabled':''} ${i===0?'title="第一個隊伍方案不可刪除"':''}>刪除方案</button></div></details>`;}).join('')}</div><div class="actions"><button onclick="addTeamPlan()" ${busy||T.build().plans.length>=limit?'disabled':''}>新增空白隊伍</button><label>本隊主角職業 <select aria-label="本隊主角職業" onchange="if(!changePlayerClass(Number(this.value)))this.value=this.querySelector('option[selected]')?.value??''" ${busy?'disabled':''}><option value="" ${p.job===null?'selected':''} disabled>請選擇職業</option>${CLASSES.map((c,j)=>`<option value="${j}" ${p.job===j?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label></div>${p.job===null?'<p>先選擇職業，再於人物、技能與背包配置此隊；完成前無法開始探索。</p>':''}</details></section>`;}
  function chooseClassNote(){return `<section class="panel"><h2>尚未選擇主角職業</h2><p>請先到隊伍編成選擇本隊主角職業，再配置能力與技能。</p><button onclick="setTab('roster')">前往隊伍編成</button></section>`;}
  const characterBase=characterView;
  characterView=function(){
    if(!T.build())return characterBase();
    const h=T.player();pageHeroSelection.set('character',memberKey(h));
    return T.plan().job===null?heading('ADVENTURER / 角色能力','角色能力')+chooseClassNote():withHero(h,characterBase);
  };
  function gemIcon(type){
    const color=GEMS[type]?.color;
    return `<span class="skill-gem-icon" style="color:${color}" aria-hidden="true">${globalThis.__EMBERWILD_INVENTORY_ICON?.('gem',String(type),'lucide:gem',{size:26})||__EMBERWILD_SKILL_ICONS.svgFor('lucide:gem',[],{size:26})}</span>`;
  }
  globalThis.inventoryGemIcon=gemIcon;
  const rosterBase=rosterView;// The warning shows only while exploring or in an encounter; otherwise the line is removed.
  rosterView=function(){const busy=!!(running||(typeof partyBusy!=='undefined'&&partyBusy)||foes.some(e=>e.hp>0));return panel()+rosterBase().replace('<p class="small">調整上陣會放棄目前遭遇。</p>',busy?'<p class="small">探索中調整的上陣名單會在下一場戰鬥生效。</p>':'');};
  EmberwildSteps.wrap('battleView','team-builds',battleBase=>function(){return T.plan()?.job===null?`<section class="panel"><h2>建立此隊的探索配置</h2>${playerProgressView('team')}<p>尚未選擇主角職業。先選擇職業，再配置能力、技能、裝備及夥伴。</p><button onclick="setTab('roster')">前往隊伍編成</button></section>`:battleBase();});
  const journalBase=sharedBattleJournal;sharedBattleJournal=function(){
    const html=journalBase();return T.plan()?.job===null?html.replace('onclick="toggleBattle()"','onclick="toggleBattle()" disabled title="請先為本隊選擇主角職業"'):html;
  };
  globalThis.__EMBERWILD_AFTER_RENDER=function(){if(!T.build())return;if(T.plan().job===null){const subtitle=document.querySelector('.adventurer-summary > p');if(subtitle)subtitle.textContent='尚未選擇職業';}if(T.plan().job===null)document.querySelectorAll('button[onclick="toggleBattle()"], button[onclick="restartExploration()"], button[onclick="startBossChallenge()"], button[onclick="startSelectedExploration()"], button[onclick="devLevelSimulate()"]').forEach(el=>{el.disabled=true;el.title='請先為本隊選擇主角職業';});if(T.busy())document.querySelectorAll('#app button[onclick], #app select[onchange], #modal button[onclick]').forEach(el=>{const action=el.getAttribute('onclick')||el.getAttribute('onchange')||'';if(/\b(?:switchTeamPlan|changePlayerClass|addTeamPlan|copyTeamPlan|renameTeamPlan|clearTeamPlan|deleteTeamPlan|allocate|resetStats|resetSkills|learn|learnSupport|socket|toggleMember|setPartnerEnlisted|confirmMemberReplacement|recruitCompanion|devCharacterXpSet|devLevelToggleCore|devLevelToggleSupport|devLevelWeapon)\s*\(/.test(action))el.disabled=true;});};
  EmberwildSteps.wrap('render','team-builds',renderBase=>function(){const out=renderBase();globalThis.__EMBERWILD_AFTER_RENDER();return out;});
})();
