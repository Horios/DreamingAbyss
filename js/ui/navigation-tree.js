/* Data-driven desktop navigation. Page identities stay fixed so saved progress
   and direct links keep working; the balance document controls grouping
   and labels. */
(()=>{
  const VERSION=1,copy=value=>structuredClone(value);
  const PAGES={
    battle:'荒野探索',bestiary:'怪物圖鑑',
    roster:'隊伍編成',partnerRoster:'夥伴名冊',character:'角色能力',skills:'技能',talents:'天賦樹',
    equipment:'背包',worn:'裝備',town:'城鎮',
    'story-main':'主線','story-side':'支線','story-npc':'NPC 任務',quests:'委託'
  };
  const RETIRED=new Set(['guide','statistics','forge','crafting','shop','wishingLake']);
  const TOWN_SUBVIEWS=new Set(['town','crafting','shop','wishingLake']);
  // v0.349: one category per main activity, most used pages first. 背包 stands alone so it always opens in one press.
  const DEFAULTS={version:VERSION,groups:[
    {id:'explore',label:'探索',expanded:false,pages:[['battle','荒野探索']]},
    {id:'bag',label:'背包',expanded:false,pages:[['equipment','背包']]},
    {id:'team',label:'整備',expanded:false,pages:[['worn','裝備'],['skills','技能'],['talents','天賦樹'],['character','角色能力'],['roster','隊伍編成'],['partnerRoster','夥伴名冊']]},
    {id:'town',label:'城鎮',expanded:false,pages:[['town','城鎮']]},
    {id:'missions',label:'任務',expanded:false,pages:[['story-main','主線'],['quests','委託'],['story-side','支線'],['story-npc','NPC 任務'],['bestiary','怪物圖鑑']]}
  ].map(group=>({...group,pages:group.pages.map(([id,label])=>({id,label}))}))};
  const validText=(value,max)=>typeof value==='string'&&value.trim()===value&&value.length>0&&value.length<=max;
  function normalize(raw){
    if(raw===undefined||raw===null)return copy(DEFAULTS);
    if(!raw||typeof raw!=='object'||Array.isArray(raw)||raw.version!==VERSION||!Array.isArray(raw.groups)||raw.groups.length<1||raw.groups.length>12)throw Error('導覽列表格式或版本無效');
    const groupIds=new Set(),pageIds=new Set(),groups=raw.groups.map((group,index)=>{
      if(!group||typeof group!=='object'||Array.isArray(group)||!validText(group.id,48)||groupIds.has(group.id)||!validText(group.label,24)||typeof group.expanded!=='boolean'||!Array.isArray(group.pages)||group.pages.length>24)throw Error('導覽群組無效：'+index);
      groupIds.add(group.id);
      // Retired pages moved into Town Hub, gear modal, or header/battlefield buttons.
      return {id:group.id,label:group.label,expanded:group.expanded,pages:group.pages.filter(page=>!RETIRED.has(page?.id)).map((page,pageIndex)=>{
        if(!page||typeof page!=='object'||Array.isArray(page)||!Object.hasOwn(PAGES,page.id)||pageIds.has(page.id)||!validText(page.label,24))throw Error('導覽頁籤無效：'+index+'-'+pageIndex);
        pageIds.add(page.id);return {id:page.id,label:page.label};
      })};
    }).filter(group=>group.pages.length>0);
    // the story pages and commissions left 圖鑑 for their own 任務 category right below 城鎮.
    const MISSION_PAGES=['story-main','story-side','story-npc','quests'];
    if(!groups.some(g=>g.id==='missions')){
      const moved=[];for(const g of groups)if(g.id==='codex'){moved.push(...g.pages.filter(p=>MISSION_PAGES.includes(p.id)));g.pages=g.pages.filter(p=>!MISSION_PAGES.includes(p.id));}
      if(moved.length){const at=groups.findIndex(g=>g.id==='town');groups.splice(at<0?groups.length:at+1,0,{id:'missions',label:'任務',expanded:false,pages:moved});}
      for(let i=groups.length-1;i>=0;i--)if(!groups[i].pages.length)groups.splice(i,1);
    }
    if(!pageIds.has('bestiary')){const g=groups.find(x=>x.id==='codex')||groups.find(x=>x.id==='missions')||groups[groups.length-1];g.pages.push({id:'bestiary',label:'怪物圖鑑'});pageIds.add('bestiary');}
    // v0.309 天賦樹 joins 整備 right after 技能.
    if(!pageIds.has('talents')){const g=groups.find(x=>x.pages.some(p=>p.id==='skills'))||groups.find(x=>x.id==='team')||groups[0];const at=g.pages.findIndex(p=>p.id==='skills');g.pages.splice(at<0?g.pages.length:at+1,0,{id:'talents',label:'天賦樹'});pageIds.add('talents');}
    if(!pageIds.has('town')){groups.splice(Math.min(2,groups.length),0,{id:'town',label:'城鎮',expanded:false,pages:[{id:'town',label:'城鎮'}]});pageIds.add('town');}
    const missing=Object.keys(PAGES).filter(id=>!pageIds.has(id));
    if(missing.length)throw Error('導覽列表缺少頁籤：'+missing.join('、'));
    return {version:VERSION,groups};
  }
  let design=normalize(JSON.parse(balanceSourceText()||'null')?.navigation),openState=new Map();
  function orderedGroups(){return design.groups;}
  function storyType(){return globalThis.currentStoryCategory?.()||'main';}
  function active(page,current){
    if(page.id.startsWith('story-'))return current==='story'&&storyType()===page.id.slice(6);
    if(page.id==='town')return TOWN_SUBVIEWS.has(current);
    return current===page.id;
  }
  // v0.305: every entry opens its page in the centre; the left column only shows 總覽.
  function action(page){
    if(page.id.startsWith('story-'))return `openStory('','${page.id.slice(6)}')`;
    return `setTab('${page.id}')`;
  }
  function rememberOpenState(){
    document.querySelectorAll?.('#app>.layout>aside nav details[data-nav-group]').forEach(group=>openState.set(group.dataset.navGroup,group.open));
  }

  const icons={bestiary:'book-open-text',wishingLake:'waves',battle:'swords',statistics:'chart-no-axes-combined',shop:'store',guide:'book-open',roster:'users',partnerRoster:'contact',character:'user-round',skills:'sparkles',equipment:'backpack',worn:'shield',forge:'hammer',crafting:'anvil',town:'anvil','story-main':'scroll-text','story-side':'scroll','story-npc':'message-circle',quests:'clipboard-list'};
  // v0.309.01 天賦樹: an evolution tree, one root node splitting into three branches that end in nodes.
  const TALENT_ICON='<svg class="talent-tree-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="4" r="2.2"/><path d="M12 6.2v4.3"/><path d="M12 10.5c-3.5 0-7 1.6-7 5.3"/><path d="M12 10.5c3.5 0 7 1.6 7 5.3"/><path d="M12 10.5v5.3"/><circle cx="5" cy="18.3" r="2.2"/><circle cx="12" cy="18.3" r="2.2"/><circle cx="19" cy="18.3" r="2.2"/></svg>';
  const navIcon=id=>id==='talents'?TALENT_ICON:__EMBERWILD_SKILL_ICONS.svgFor('lucide:'+(icons[id]||'folder'),[],{size:18});
  // Top menu categories use the same Lucide line icons as the rest of the interface.
  const groupIcons={explore:'swords',team:'users',town:'anvil',codex:'book-open-text','adventure-config':'users',skills:'scroll-text',gear:'swords',bag:'backpack',partners:'handshake',character:'user-round',missions:'clipboard-list',map:'compass',shop:'store',crafting:'anvil',adventure:'compass',equipment:'backpack'};
  // 城鎮: several houses side by side, drawn in the same 24-unit line style as the Lucide icons.
  const TOWN_ICON='<svg class="town-houses-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 21h20"/><path d="M3 21v-8l4-3.5 4 3.5v8"/><path d="M11 21V8.5l4.5-4.5 4.5 4.5V21"/><path d="M6 21v-3h2v3"/><path d="M14.5 21v-4h2v4"/><path d="M14.5 11h2"/></svg>';
  const groupIcon=group=>group.id==='town'?TOWN_ICON:__EMBERWILD_SKILL_ICONS.svgFor('lucide:'+(groupIcons[group.id]||icons[group.pages[0]?.id]||'folder'),[],{size:18});
  // Each category reopens on its last visited page, also after a reload (kept for this browser).
  const Trail=globalThis.EmberwildPageTrailModel,MEMORY_KEY='dreamingAbyss.navLastPages';
  let memory={};try{memory=Trail.readMemory(localStorage.getItem(MEMORY_KEY));}catch{}
  const lastPage=new Map(Object.entries(memory));
  function remember(group,page){
    if(lastPage.get(group)===page)return;
    lastPage.set(group,page);
    try{localStorage.setItem(MEMORY_KEY,JSON.stringify(Object.fromEntries(lastPage)));}catch{}
  }
  const taskPages=new Set(['story-main','story-side','story-npc','quests','wishingLake']);
  function taskStatus(id){return id.startsWith('story-')?globalThis.storyCategoryReminder?.(id.slice(6)):id==='quests'?globalThis.dailyQuestReminder?.():id==='wishingLake'?globalThis.wishingLakeReminder?.():null;}
  function taskBadge(status){
    if(!status)return '';
    if(status.new)return '<span class="quest-new" aria-label="有未開始任務">N</span>';
    const count=Math.max(0,Number(status.ready)||0);
    return count?`<span class="number-badge" aria-label="可完成任務 ${count}">${count}</span>`:'';
  }
  globalThis.taskReminderHTML=id=>taskBadge(taskStatus(id));
  function pageReminder(page){
    if(page.id==='town'){
      const lake=globalThis.wishingLakeReminder?.()?.ready||0;
      const count=lake;
      return {isNew:false,count,html:count?`<span class="number-badge" aria-label="城鎮提醒 ${count}">${count}</span>`:''};
    }
    if(taskPages.has(page.id)){
      const status=taskStatus(page.id);
      return {isNew:!!status?.new,count:status?.new?0:Math.max(0,Number(status?.ready)||0),html:taskBadge(status)};
    }
    if(globalThis.pageNewReminder?.(page.id))return {isNew:true,count:0,html:'<span class="quest-new" aria-label="有新內容">N</span>'};
    return {isNew:false,count:globalThis.numberReminderCount?.(page.id)||0,html:globalThis.numberBadgeHTML?.(page.id)||''};
  }
  function groupBadge(pages){
    const hasNew=pages.some(({reminder})=>reminder.isNew),count=pages.reduce((sum,{reminder})=>sum+reminder.count,0);
    return hasNew?'<span class="quest-new" aria-label="包含未開始任務">N</span>':count?`<span class="number-badge" aria-label="分類提醒 ${count}">${count}</span>`:'';
  }
  // One button per category. A category with several pages opens its current or
  // last visited page; the pages are listed as tabs at the top of the content.
  globalThis.gameNavigationHTML=function(current){
    rememberOpenState();
    const items=orderedGroups().map(group=>{
      const pages=group.pages.map(page=>({page,reminder:pageReminder(page)})),activePage=group.pages.find(page=>active(page,current));
      if(activePage)remember(group.id,activePage.id);
      // The category button opens its last visited page in the centre (the left column then returns to 總覽 if it showed it).
      // Commissions ready to hand in come first when 任務 is opened from another category.
      const urgent=pages.some(({page,reminder})=>page.id==='quests'&&reminder.count>0)?'quests':'';
      const targetId=Trail.targetPage(group.pages.map(page=>page.id),{active:activePage?.id,last:lastPage.get(group.id),urgent}),target=group.pages.find(page=>page.id===targetId);
      return `<button type="button" class="game-menu-item ${activePage?'active':''}" data-nav-group="${esc(group.id)}" data-page="${esc(target.id)}" onclick="${action(target)}" ${activePage?'aria-current="page"':''}><span class="game-nav-label">${groupIcon(group)}${esc(group.label)}</span>${groupBadge(pages)}</button>`;
    }).join('');
    return `<span class="game-menu-title">遊戲選單</span>${items}`;
  };
  globalThis.gameSubtabsHTML=function(current){
    const group=orderedGroups().find(group=>group.pages.some(page=>active(page,current)));
    if(!group||group.pages.length<2)return '';
    return `<nav class="game-subtabs" aria-label="${esc(group.label)}分頁">${group.pages.map(page=>{const on=active(page,current),reminder=pageReminder(page);return `<button type="button" data-subpage="${esc(page.id)}" class="${on?'active':''}" onclick="${action(page)}" ${on?'aria-current="page"':''}><span class="game-nav-label">${navIcon(page.id)}${esc(page.label)}</span>${reminder.html}</button>`;}).join('')}</nav>`;
  };
  // Combat redraws #app many times a second. A press that starts on a menu button which a redraw then replaces
  // loses its click (the button under pointerdown is gone by pointerup). Replay it on the new copy of that button.
  if(typeof document!=='undefined'&&document.addEventListener){
    const navKey=e=>e?.closest?.('[data-nav-group],.game-subtabs [data-subpage],.game-subtabs [data-town-tab]');
    const idOf=b=>b?.dataset.navGroup?'g:'+b.dataset.navGroup:b?.dataset.subpage?'p:'+b.dataset.subpage:b?.dataset.townTab?'t:'+b.dataset.townTab:'';
    let pressed=null;
    document.addEventListener('pointerdown',e=>{const b=navKey(e.target);pressed=b?{button:b,id:idOf(b)}:null;},true);
    document.addEventListener('pointerup',e=>{
      const p=pressed;pressed=null;if(!p||p.button.isConnected)return;
      const b=navKey(document.elementFromPoint?.(e.clientX,e.clientY));
      if(b&&idOf(b)===p.id)setTimeout(()=>{if(b.isConnected)b.click();},0);
    },true);
  }
  globalThis.EmberwildNavigation=Object.freeze({VERSION,PAGES:Object.freeze({...PAGES}),defaults:()=>copy(DEFAULTS),normalize,get design(){return copy(design);},get order(){return orderedGroups().map(g=>g.id);}});

  EmberwildSteps.wrap('exportableBalance','navigation-tree',exportBase=>function(){return {...exportBase(),navigation:copy(design)};});
  EmberwildSteps.wrap('validateBalanceConfig','navigation-tree',validateBase=>function(input){const doc=validateBase(input);doc.navigation=normalize(input?.navigation);return doc;});
  EmberwildSteps.wrap('applyBalanceConfig','navigation-tree',applyBase=>function(input,options={}){
    const doc=validateBalanceConfig(input),result=applyBase(doc,options);design=copy(doc.navigation);openState=new Map();
    if(options.persist!==false)localStorage.setItem(BALANCE_KEY,JSON.stringify(exportableBalance()));
    if(state)render();return result;
  });
  if(state)render();
})();
