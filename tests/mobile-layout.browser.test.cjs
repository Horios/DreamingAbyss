const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {openRuntime}=require('./runtime.cjs');
const root=path.resolve(__dirname,'..');
const pages=['battle','statistics','shop','guide','roster','partnerRoster','character','skills','equipment','worn','forge','crafting','quests','story'];
// v0.248: statistics, shop, forge and crafting left the menu (battlefield button, town hub, unified gear modal).
const navPages=[['battle','battle'],['roster','roster'],['partnerRoster','partnerRoster'],['character','character'],['skills','skills'],['equipment','equipment'],['worn','worn'],['town','town'],['bestiary','bestiary'],['story-main','story'],['story-side','story'],['story-npc','story'],['quests','quests']];
async function start(page){
 await page.evaluate(()=>{selectSaveSlot(1);start(0);clearInterval(timer);closeModal();recruitCompanion(10);closeModal();recruitCompanion(12);closeModal();});
 await page.waitForTimeout(60);await page.evaluate(()=>closeModal());
 // A real, saved offline receipt is modal and intentionally intercepts input.
 // UI-layout tests must acknowledge it, not bypass pointer-event checks.
 await page.waitForFunction(()=>!EmberwildOffline.busy,{},{timeout:30000});
 const offline=await page.evaluate(()=>{const el=document.getElementById('offline-settlement'),c=party?.offlineExploration;return {visible:!!el&&!el.hidden,complete:!!c?.receipt?.complete,failed:EmberwildOffline.failed,message:el&&!el.hidden?el.textContent.slice(0,200):''};});
 if(offline.visible){
  assert(offline.complete&&!offline.failed,'unexpected unfinished offline settlement during UI setup: '+JSON.stringify(offline));
  assert.equal(await page.evaluate(()=>acknowledgeOfflineExploration()),true,'acknowledge saved offline receipt before UI interactions');
 }
}
async function fits(page,label){
 const b=await page.evaluate(()=>{
  const m=document.querySelector('.layout>main'),layout=document.querySelector('#app>.layout'),nav=document.querySelector('.layout>aside'),journal=document.querySelector('#globalBattleJournal');
  return {hidden:getComputedStyle(journal).display==='none',dialog:journal.classList.contains('mobile-report-open'),inline:journal.classList.contains('mobile-inline-battle-journal'),viewport:innerWidth,layoutWidth:layout.getBoundingClientRect().width,mainWidth:m.clientWidth,mainScroll:m.scrollWidth,mainHeight:m.clientHeight,mainBottom:m.getBoundingClientRect().bottom,journalTop:journal.getBoundingClientRect().top,journalBottom:journal.getBoundingClientRect().bottom,navTop:nav.getBoundingClientRect().top,navBottom:nav.getBoundingClientRect().bottom,navRight:nav.getBoundingClientRect().right,mainLeft:m.getBoundingClientRect().left,rail:nav.getBoundingClientRect().height>nav.getBoundingClientRect().width,height:innerHeight};
 });
 assert(b.layoutWidth<=b.viewport+1,label+' layout width '+JSON.stringify(b));
 assert(b.mainScroll<=b.mainWidth+1,label+' horizontal overflow '+JSON.stringify(b));
 assert(b.mainHeight>=90,label+' readable main height '+JSON.stringify(b));
 // v0.087: on phones the journal is not part of the page; it only opens as the full-screen 戰況 dialog.
 // v0.122: tablets and phones held sideways use a navigation rail on the left; phones keep the bottom bar.
 if(b.rail){assert(b.mainLeft>=b.navRight-1,label+' main area starts right of the rail '+JSON.stringify(b));assert(b.mainBottom<=b.height+1,label+' main area fits the screen');assert.equal(b.viewport<=700&&b.height>480,false,label+' upright phones keep the bottom bar');return;}
 assert(b.viewport<=700,label+' only phones use the bottom bar');
 if(b.hidden||b.dialog)assert(b.mainBottom<=b.navTop+1,label+' main area ends above the navigation');
 else if(b.inline)assert(b.mainBottom<=b.navTop+1,label+' inline journal stays in the scrollable main area');
 else{assert(b.mainBottom<=b.journalTop+1,label+' journal overlaps content');assert(b.journalBottom<=b.navTop+1,label+' nav overlaps journal');}
 assert(Math.abs(b.navBottom-b.height)<=1,label+' nav at viewport bottom');
}

test('Mobile: all game pages fit small phones, larger phones, tablets and landscape',async()=>{
 const g=await openRuntime(root),p=g.page;
 try{
  await start(p);
  for(const viewport of [{width:320,height:640},{width:390,height:844},{width:430,height:932},{width:768,height:1024},{width:844,height:390}]){
   await p.setViewportSize(viewport);
   for(const id of pages){
    await p.evaluate(t=>{setTab(t);document.querySelectorAll('main details').forEach(d=>d.open=true);},id);
    await fits(p,viewport.width+' '+id);
    const scroll=await p.locator('main').evaluate(e=>{e.scrollTop=e.scrollHeight;return {at:e.scrollTop,max:e.scrollHeight-e.clientHeight};});
    assert(Math.abs(scroll.at-scroll.max)<=1,id+' can reach page bottom');
   }
  }
  assert.deepEqual(g.errors,[]);
 }finally{await g.browser.close();}
});

test('Mobile: all existing navigation works through shortcuts and the More menu during redraws',async()=>{
 const g=await openRuntime(root),p=g.page;
 try{
  await p.setViewportSize({width:390,height:844});await start(p);
  assert.equal(await p.locator('aside nav>button:visible').count(),6);/* five categories and More */
  for(const [id,target] of navPages){
   // A category remembers its last sub-page. Opening More redraws navigation,
   // so data-page can change between locating and clicking the category.
   const group=await p.evaluate(id=>EmberwildNavigation.design.groups.find(g=>g.pages.some(x=>x.id===id))?.id,id);
   const category=p.locator(`aside nav [data-nav-group="${group}"]`);
   if(!await category.isVisible())await p.locator('.mobile-more-toggle').click();
   await category.click();
   // The interaction guard defers rebuilding content until the click finishes.
   await p.waitForFunction(()=>!isEmberwildUIInteracting());
   const subpage=p.locator(`main .game-subtabs [data-subpage="${id}"]`);
   if(await subpage.count())await subpage.click();
   await p.waitForFunction(t=>tab===t,target);
   assert.equal(await p.locator('.mobile-more-pages').isVisible(),false);
   assert.equal(await p.locator('aside nav>button:visible').count(),6);/* five categories and More */
  }
  // The adventure guide lives in the header beside Save on phones too.
  // v0.119: the adventure guide sits in the header's ⋯ menu on phones.
  await p.locator('#utilityMoreButton').click();await p.locator('#utilityButton-guide').click();assert.equal(await p.evaluate(()=>isUtilityDialogOpen('guide')),true);await p.evaluate(()=>closeModal());
  assert.equal(await p.locator('.mobile-more-toggle').innerText().then(t=>t.trim()),'更多','the More label does not change with the page');
  await p.locator('.mobile-more-toggle').click();
  await p.evaluate(()=>render());
  assert.equal(await p.locator('.mobile-more-pages').isVisible(),true);
  await p.keyboard.press('Escape');assert.equal(await p.locator('.mobile-more-pages').isVisible(),false);
  await p.locator('.mobile-more-toggle').click();await p.locator('main h1').click();
  assert.equal(await p.locator('.mobile-more-pages').isVisible(),false);
  assert.deepEqual(g.errors,[]);
 }finally{await g.browser.close();}
});

// v0.087: the phone journal is a full-screen 戰況 dialog opened from the header instead of a panel in the page.
// v0.114: 累積戰利品 moved to the 戰鬥統計 page; the 戰況 dialog shows the log and battle status only.
test('Mobile: the 戰況 dialog shows log and battle status, keeps filters and page scroll, and closes cleanly',async()=>{
 const g=await openRuntime(root),p=g.page;
 try{
  await p.setViewportSize({width:390,height:844});await start(p);
  await p.evaluate(()=>{setTab('character');document.querySelector('main').scrollTop=220;});
  assert.equal(await p.locator('#globalBattleJournal').isVisible(),false,'no journal panel in the page');
  assert.match(await p.locator('#mobileReportButton').innerText(),/^戰況/);
  await p.locator('#mobileReportButton').click();
  for(const part of ['#mobileJournalBody','#globalBattleJournal .battle-summary','.mobile-report-close'])assert.equal(await p.locator(part).isVisible(),true,part);
  assert.equal(await p.locator('#globalBattleJournal #mobileLootBody,#globalBattleJournal .mobile-loot-toggle,#globalBattleJournal .journal-loot-compact').count(),0,'no loot panel in the journal');
  await p.locator('.journal-filter select').selectOption('item');
  await p.evaluate(()=>render());
  assert.equal(await p.locator('#globalBattleJournal').isVisible(),true,'the dialog stays open through redraws');
  assert.equal(await p.locator('.journal-filter select').inputValue(),'item');
  await p.evaluate(()=>{expeditionLoot.items.set('手機測試素材',{count:3,rar:1});refreshGlobalJournal();});
  assert.equal(await p.locator('#globalBattleJournal').innerText().then(t=>t.includes('手機測試素材')),false,'loot is not listed in the journal');
  await p.locator('.mobile-report-close').click();
  assert.equal(await p.locator('#globalBattleJournal').isVisible(),false);
  assert.equal(await p.locator('main').evaluate(e=>e.scrollTop),220,'the page keeps its scroll position');
  await p.evaluate(async()=>{await EmberwildOffline.settle(undefined,false);toggleBattle();clearInterval(timer);render();});
  assert.equal(await p.evaluate(()=>running),true);
  await p.locator('#mobileReportButton').click();
  await p.locator('.journal-actions button[onclick="stopTeamExploration()"]').click();
  await p.waitForFunction(()=>!running);
  await p.keyboard.press('Escape');assert.equal(await p.locator('#globalBattleJournal').isVisible(),false,'Escape closes the dialog');
  await p.setViewportSize({width:844,height:390});await fits(p,'landscape');
  assert.deepEqual(g.errors,[]);
 }finally{await g.browser.close();}
});

test('Responsive: title, creation, utility dialogs and desktop layout stay usable',async()=>{
 const g=await openRuntime(root),p=g.page;
 try{
  await p.setViewportSize({width:320,height:640});
  assert.equal(await p.locator('.title-screen').isVisible(),true);
  assert.equal(await p.locator('.mobile-journal-toggle').count(),0);
  await p.evaluate(()=>selectSaveSlot(1));
  // v0.135: character creation opens the prologue scene instead of the class cards.
  assert.equal(await p.locator('.start').isVisible(),false);assert.equal(await p.locator('.prologue-scene').isVisible(),true);
  assert(await p.locator('#prologue-layer').evaluate(e=>e.scrollWidth<=e.clientWidth));
  await p.evaluate(()=>{start(0);clearInterval(timer);closeModal();});await p.waitForTimeout(60);await p.evaluate(()=>closeModal());
  // v0.248: the mailbox moved into the town hub; the header keeps achievements and options.
  for(const id of ['achievements','options']){
   // A catch-up started by the short wait above may still be running; only a settled dialog must carry a receipt.
   await p.waitForFunction(()=>!globalThis.EmberwildOffline?.busy,{},{timeout:30000});
   const overlay=await p.evaluate(()=>{const el=document.getElementById('offline-settlement'),c=party?.offlineExploration;return {visible:!!el&&!el.hidden,receipt:!!c?.receipt?.complete,stage:c?.status};});
   if(overlay.visible){
    assert(overlay.receipt,'offline dialog must have a completed reward receipt: '+JSON.stringify(overlay));
    assert.equal(await p.evaluate(()=>acknowledgeOfflineExploration()),true);
   }
   // v0.119: 成就 and 設定 are in the header's ⋯ menu on phones; 信箱 stays in the header.
   if(!await p.locator('#utilityButton-'+id).isVisible())await p.locator('#utilityMoreButton').click();
   await p.locator('#utilityButton-'+id).click();
   const b=await p.locator('#modal').boundingBox();assert(b.x>=0&&b.x+b.width<=320&&b.height<=640,id+' fits');
   await p.getByRole('button',{name:'關閉彈窗',exact:true}).click();
  }
  // v0.248: the wishing lake is a card of the town hub.
  assert.equal(await p.locator('#utilityButton-wishingLake').count(),0,'the lake has no header button');
  await p.evaluate(()=>setTab('wishingLake'));
  const lakeBox=await p.locator('#modal').boundingBox();assert(lakeBox.x>=0&&lakeBox.x+lakeBox.width<=320&&lakeBox.height<=640,'locked wishing lake fits on mobile');
  assert.match(await p.locator('#modal').innerText(),/通過第一片冒險區域/);
  assert.equal(await p.locator('#modal .lake-confirm').count(),0,'new characters cannot offer before the first clear');
  await p.locator('#modal').getByRole('button',{name:'關閉',exact:true}).click();
  await p.setViewportSize({width:1440,height:900});await p.evaluate(()=>setTab('battle'));
  assert.equal(await p.locator('.mobile-journal-toggle').isVisible(),false);
  assert.equal(await p.locator('.mobile-more-toggle').isVisible(),false);
  assert.equal(await p.locator('#mobileJournalBody').isVisible(),true);
  const order=await p.locator('aside nav .game-menu-item:visible').evaluateAll(nodes=>nodes.map(e=>({id:e.dataset.navGroup,x:e.getBoundingClientRect().x,y:Math.round(e.getBoundingClientRect().y)})).sort((a,b)=>a.y-b.y||a.x-b.x).map(e=>e.id));
  const designed=await p.evaluate(()=>EmberwildNavigation.design.groups.map(g=>g.id));
  assert.deepEqual(order,designed,'desktop top menu follows the configured categories');
  assert.equal(await p.locator('#utilityButton-options').isVisible(),true,'settings stay reachable in the header');
  assert.equal(await p.evaluate(()=>/data-town-card="wishingLake"/.test(townView())),true,'v0.248: the wishing lake is a town hub card');
  assert(await p.evaluate(()=>{const u=document.getElementById('utilityNavigation').getBoundingClientRect(),a=document.querySelector('.layout>aside').getBoundingClientRect();return u.bottom<=a.top&&u.top<100&&u.right>=innerWidth-40;}),'utility buttons stay at the top right');
  const rects=await p.evaluate(()=>['aside','main','#globalBattleJournal'].map(s=>{const r=document.querySelector('.layout').querySelector(s).getBoundingClientRect();return {x:r.x,right:r.right,y:r.y,bottom:r.bottom};}));
  /* v0.280: the desktop menu is a full-width bar at the screen bottom */assert(rects[0].x<=1&&rects[0].right>=await p.evaluate(()=>innerWidth)-1&&rects[0].y>=rects[1].bottom-1,'desktop menu is a bottom bar below the content');assert(rects[1].right<=rects[2].x,'content and journal stay side by side');
  await p.evaluate(()=>returnToTitle());assert.equal(await p.locator('.mobile-more-toggle').count(),0);
  assert.deepEqual(g.errors,[]);
 }finally{await g.browser.close();}
});

test('Mobile: expedition settings, readable touch controls and skill details are within reach',async()=>{
 const g=await openRuntime(root),p=g.page;
 try{
  await p.setViewportSize({width:390,height:844});await start(p);
  await p.evaluate(()=>{const b=document.createElement('div');b.id='preview-build-banner';b.style.cssText='position:fixed;top:8px;right:8px;z-index:2147483647;padding:6px 10px;font:700 12px/1.2 system-ui';b.textContent='測試版本 · chatgpt-dev';document.body.prepend(b);});
  const banner=await p.locator('#preview-build-banner').boundingBox(),utilities=await p.locator('#utilityNavigation').boundingBox();
  assert(banner.y+banner.height<=utilities.y,'preview label does not cover utility buttons');
  await p.evaluate(()=>setTab('battle'));
  // v0.063: the detailed adventure settings open from 冒險配置 as a dialog instead of sitting below the battlefield.
  assert.equal(await p.locator('#app .expedition-control-card').count(),0);
  await p.locator('[data-adventure-config]').click();
  // v0.185: the dialog keeps the recovery thresholds, auto potions and the potion supply; starting is on the toolbar.
  assert.equal(await p.locator('#modal .exploration-primary-actions').count(),0,'no start control in the dialog');
  assert.equal(await p.locator('#modal .exploration-supply').evaluate(d=>d.open),true,'the potion supply is open');
  const layout=await p.evaluate(()=>{const modal=document.getElementById('modal').getBoundingClientRect();return {modal:{left:modal.left,right:modal.right}};});
  assert(layout.modal.left>=0&&layout.modal.right<=390,'the dialog fits the phone');
  for(const viewport of [{width:320,height:640},{width:390,height:844},{width:844,height:390}]){
   await p.setViewportSize(viewport);
   await fits(p,'expanded settings '+viewport.width);
   // v0.185: difficulty is changed from the battle page's exploration area; a change while this dialog is open keeps it open.
   assert.equal(await p.locator('#modal select[aria-label="探索難度"]').count(),0,'no difficulty control in the dialog');
   await p.evaluate(()=>changeDifficulty(1));
   await p.waitForFunction(()=>party.difficulty===1&&!isEmberwildUIInteracting());
   await p.evaluate(()=>render());
   assert.equal(await p.evaluate(()=>$('modal').open),true,'the dialog stays open');
   // v0.120: phones reach the auto-potion settings from this dialog; the bar under the toolbar is desktop-only.
   if(viewport.width<=700)assert.equal(await p.locator('.heal-auto-panel').isVisible(),false,'no auto-potion bar on phones');
   for(const button of ['#modal button[onclick="openHealingSettings()"]']){
    assert(await p.locator(button).evaluate(e=>e.getBoundingClientRect().height>=44),button+' touch height');
   }
   // v0.081: the 生效效果 panel is gone; badge details show on hover instead.
   assert.equal(await p.locator('.battle-effects-bar').count(),0,'no 生效效果 panel');
  }
  await p.setViewportSize({width:390,height:844});
  // v0.120: on phones the auto-potion settings open from 冒險配置 → 自動藥水.
  await p.locator('#modal button[onclick="openHealingSettings()"]').click();
  assert.equal(await p.locator('#modal').isVisible(),true);
  const healing=await p.locator('#modal').boundingBox();assert(healing.x>=0&&healing.x+healing.width<=390);
  await p.evaluate(()=>closeModal());
  await p.evaluate(()=>setTab('roster'));
  const heading=await p.evaluate(()=>({title:document.querySelector('.mobile-roster-heading').getBoundingClientRect().top,plan:document.querySelector('.team-plan-panel').getBoundingClientRect().top}));assert(heading.title<heading.plan);
  await p.setViewportSize({width:1440,height:900});
  // The layout swaps headings on the resize redraw; wait for it instead of counting immediately.
  await p.locator('.companion-management-page>.heading').first().waitFor({state:'attached',timeout:10000});
  assert.equal(await p.locator('.companion-management-page>.heading').count(),1,'desktop restores its original heading');
  await p.setViewportSize({width:390,height:844});await p.evaluate(()=>setTab('skills'));
  const skillsBefore=await p.evaluate(()=>playerHero().skills.slice());
  await p.locator('[data-skill-slot="active:0"]').click();
  assert.equal(await p.locator('#modal .skill-candidate-list').isVisible(),true);
  assert(await p.locator('#modal [data-skill-id]').count()>0,'learned skills can be inspected without equipping');
  await p.evaluate(()=>closeModal());
  assert.deepEqual(await p.evaluate(()=>playerHero().skills),skillsBefore,'viewing a skill does not learn it');
  await p.setViewportSize({width:1440,height:900});await p.evaluate(()=>setTab('battle'));
  await p.locator('[data-adventure-config]').click();
  assert.equal(await p.locator('#modal .expedition-control-card').isVisible(),true,'desktop exploration controls open from 冒險配置');
  assert.equal(await p.locator('.seconds-destination-bar .seconds-difficulty>summary').isVisible(),true,'v0.185: difficulty is in the destination bar');
  await p.evaluate(()=>closeModal());
  assert.deepEqual(g.errors,[]);
 }finally{await g.browser.close();}
});

test('Mobile: long combat names, stats, skills and effects grow without overlapping adjacent units',async()=>{
 const g=await openRuntime(root),p=g.page;
 try{
  await start(p);
  await p.evaluate(()=>{toggleBattle();clearInterval(timer);for(const h of heroes())h.name='手機長名稱測試角色與職業';const f=structuredClone(foes[0]);foes=Array.from({length:6},(_,i)=>({...structuredClone(f),id:f.id+'-mobile-'+i,name:'菁英長名稱怪物與屬性測試'+i}));});
  for(const viewport of [{width:320,height:740},{width:390,height:844},{width:600,height:800},{width:768,height:1024},{width:844,height:390}]){
   await p.setViewportSize(viewport);
   await p.evaluate(()=>{setTab('battle');document.querySelectorAll('.unit-skills').forEach(e=>e.insertAdjacentHTML('beforeend','<div>主動與觸發技能的長名稱狀態文字測試</div>'.repeat(3)));document.querySelectorAll('.unit-effects').forEach(e=>e.insertAdjacentHTML('beforeend','<span class="tag">持續增益與減益狀態的長名稱</span>'.repeat(6)));});
   const issues=await p.evaluate(()=>{
    const errors=[],box=e=>e.getBoundingClientRect(),allies=box(document.querySelector('.squad-allies')),enemies=box(document.querySelector('.squad-enemies'));
    if(enemies.bottom>allies.top+1)errors.push('enemies overlap allies');
    for(const unit of document.querySelectorAll('.squad-field .unit')){
     const u=box(unit);let bottom=u.top;
     // Stacked cards overlay their faces in one cell: check the visible face as one block and its own
     // children for clipping; hidden faces are not part of the layout flow.
     const visibleFaces=[...unit.children].filter(c=>c.matches('.seconds-face')&&getComputedStyle(c).visibility!=='hidden');
     for(const face of visibleFaces)for(const part of face.children)if(part.matches('.unit-title,.unit-numbers,.seconds-face-title')&&(part.scrollHeight>part.clientHeight+1||part.scrollWidth>part.clientWidth+1))errors.push(part.className+' clips text');
     for(const child of unit.children){
      if(child.matches('.seconds-face')&&!visibleFaces.includes(child))continue;
      if(child.matches('.battle-enemy-icon,.battle-fx,.battle-fx-status'))continue;
      const r=box(child);if(!r.width||!r.height)continue;
      if(r.top<bottom-1||r.bottom>u.bottom+1||r.right>u.right+1)errors.push(child.className+' overlaps or escapes unit');
      if(child.matches('.unit-title,.unit-numbers,.unit-skills,.unit-effects,.enemy-action-status')&&(child.scrollHeight>child.clientHeight+1||child.scrollWidth>child.clientWidth+1))errors.push(child.className+' clips text');
      bottom=r.bottom;
     }
    }
    return errors;
   });
   assert.deepEqual(issues,[],viewport.width+' combat flow');
   await fits(p,'combat content '+viewport.width);
  }
  assert.deepEqual(g.errors,[]);
 }finally{await g.browser.close();}
});

test('Mobile: equipment icons, full names and ratings do not become independently scrollable',async()=>{
 const g=await openRuntime(root),p=g.page;
 try{
  await start(p);
  for(const width of [320,390,768]){
   await p.setViewportSize({width,height:844});
   for(const id of ['equipment','forge','worn']){
    await p.evaluate(t=>{setTab(t);document.querySelectorAll('main details').forEach(d=>d.open=true);document.querySelectorAll('main .enhanced-name').forEach(e=>e.textContent='+99 超長前綴與後綴裝備名稱完整顯示測試');},id);
    const issues=await p.evaluate(()=>{
     const errors=[];
     for(const e of document.querySelectorAll('main .inventory-list-name,main .forge-gear-name,main .inventory-list-meta,main .forge-gear-meta,main .equipment-attribute-list,main .gear-detail-header h2,main .inventory-detail-heading h2,main .worn-slot-choice')){
      if(!e.getBoundingClientRect().height)continue;
      e.scrollTop=100;
      if(e.scrollTop!==0||e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1)errors.push(e.className||e.tagName);
     }
     for(const row of document.querySelectorAll('.inventory-list-item,.forge-gear-item')){
      const r=row.getBoundingClientRect();for(const c of row.children){const b=c.getBoundingClientRect();if(b.bottom>r.bottom+1||b.right>r.right+1)errors.push(c.className+' escapes row');}
     }
     return errors;
    });
    assert.deepEqual(issues,[],width+' '+id+' full equipment text');
    await fits(p,'equipment content '+width+' '+id);
   }
  }
  assert.deepEqual(g.errors,[]);
 }finally{await g.browser.close();}
});

// v0.114: the journal holds the battle log only; accumulated loot is on the 戰鬥統計 page.
test('Mobile: the battle log scrolls on its own without shared or nested scrolling',async()=>{
 const g=await openRuntime(root),p=g.page;
 try{
  await p.setViewportSize({width:390,height:844});await start(p);
  await p.evaluate(()=>{for(let i=0;i<45;i++)note('手機長戰報 '+i+' · 玩家造成傷害與狀態文字完整顯示','playerDamage');for(let i=0;i<30;i++)expeditionLoot.items.set('素材 '+i,{count:i+1,rar:0});journalLootOpen=true;render();});
  await p.locator('#mobileReportButton').click();
  const scrollAreas=()=>[...document.querySelectorAll('#mobileJournalBody *')].filter(e=>e.clientHeight>0&&e.scrollHeight>e.clientHeight+1&&['auto','scroll'].includes(getComputedStyle(e).overflowY)).map(e=>e.className);
  assert.deepEqual(await p.evaluate(scrollAreas),[],'no nested vertical scroll areas');
  assert(await p.locator('#mobileJournalBody').evaluate(e=>e.scrollHeight>e.clientHeight));
  const latestVisible=()=>{const body=document.getElementById('mobileJournalBody'),last=body.querySelector('.battle-log-stream').lastElementChild,b=body.getBoundingClientRect(),r=last.getBoundingClientRect();return r.bottom<=b.bottom+2&&r.bottom>=b.top;};
  assert(await p.evaluate(latestVisible),'opening shows the latest log');
  await p.evaluate(()=>note('新增最新訊息','playerDamage'));
  assert(await p.evaluate(latestVisible),'new messages keep following');
  await p.locator('#mobileJournalBody').scrollIntoViewIfNeeded();
  const journalBox=await p.locator('#mobileJournalBody').boundingBox();
  await p.mouse.move(journalBox.x+journalBox.width/2,journalBox.y+journalBox.height/2);
  await p.mouse.wheel(0,-3000);await p.waitForTimeout(80);
  const logState=()=>{const body=document.getElementById('mobileJournalBody'),stream=body.querySelector('.battle-log-stream');return {top:body.scrollTop,height:body.scrollHeight,client:body.clientHeight,display:getComputedStyle(body).display,innerTop:stream.scrollTop,auto:stream.dataset.autoScroll,generation:stream.dataset.logGeneration,expectedGeneration:battleLogGeneration};};
  const before=await p.evaluate(logState);
  assert.equal(before.top,0,'a real wheel gesture can scroll the outer journal to the beginning');
  await p.evaluate(()=>{note('回看時不得拉走畫面','playerDamage');refreshGlobalJournal();});
  const after=await p.evaluate(logState);
  if(after.top!==0)console.log('MOBILE_JOURNAL_SCROLL_DIAGNOSTIC',JSON.stringify({before,after}));
  assert.equal(after.top,0);
  await p.locator('.journal-filter select').selectOption('playerDamage');
  await p.waitForFunction(()=>!isEmberwildUIInteracting());
  assert(await p.evaluate(latestVisible),'filter changes show the latest matching log');
  assert.equal(await p.locator('#mobileJournalBody #journalLootList,#mobileJournalBody .journal-quick-dispose').count(),0);
  assert.equal(await p.locator('#mobileLootBody,.mobile-loot-toggle').count(),0,'no loot panel beside the log');
  assert.equal(await p.locator('.journal-quick-dispose').count(),0,'equipment dismantling is managed in inventory, not the journal');
  for(const viewport of [{width:320,height:640},{width:844,height:390}]){
   await p.setViewportSize(viewport);await fits(p,'journal '+viewport.width);
   assert(await p.locator('#globalBattleJournal').evaluate(e=>e.scrollHeight<=e.clientHeight+1),'no shared outer scroll');
  }
  await p.locator('.mobile-report-close').click();
  await fits(p,'closed dialog landscape');
  await p.setViewportSize({width:1440,height:900});
  assert.equal(await p.locator('.mobile-loot-toggle,.journal-loot-compact,.journal-resizer').count(),0,'desktop journal has no loot disclosure');
  assert.deepEqual(g.errors,[]);
 }finally{await g.browser.close();}
});

test('Statistics page: one drops table and combat bars fit desktop and phones; resets clear them',async()=>{
 const g=await openRuntime(root),p=g.page;
 try{
  await p.setViewportSize({width:1440,height:900});await start(p);
  await p.evaluate(()=>{currentMapBattleRecords().push(...Array.from({length:6},(_,i)=>({time:i,difficulty:0,result:'victory',xp:10,drops:{['統計頁素材 '+i]:i+1},deaths:[]})));for(const h of heroes()){recordCombatContribution(h,'damage',1000+memberKey(h));recordCombatContribution(h,'taken',300);recordCombatContribution(h,'healing',50);}setTab('statistics');});
  for(const viewport of [{width:1440,height:900},{width:390,height:844},{width:320,height:640}]){
   await p.setViewportSize(viewport);await p.evaluate(()=>render());
   assert.equal(await p.locator('h2',{hasText:'累積戰利品'}).count(),0);
   assert.equal(await p.locator('.statistics-loot-row').count(),6,'drops rows '+viewport.width);
   assert.equal(await p.locator('.combat-chart-row').count(),3*await p.evaluate(()=>party.active.length));
   if(viewport.width<=900)await fits(p,'statistics '+viewport.width);
   else assert(await p.evaluate(()=>{const m=document.querySelector('.layout>main');return m.scrollWidth<=m.clientWidth+1;}),'desktop statistics has no horizontal overflow');
  }
  await p.locator('.statistics-layout .statistics-panel-head button').click();
  await p.locator('#modal button.danger').click();
  assert.equal(await p.locator('.statistics-loot-row').count(),0);
  // v0.248: statistics live in the battlefield modal; the reset confirmation replaces it, so reopen it.
  await p.evaluate(()=>openBattleStatisticsModal());
  await p.locator('.statistics-combat-data .statistics-panel-head button').click();
  assert.deepEqual(await p.evaluate(()=>combatContributionData().map(r=>r.damage+r.taken+r.healing)),await p.evaluate(()=>party.active.map(()=>0)));
  assert.deepEqual(g.errors,[]);
 }finally{await g.browser.close();}
});
