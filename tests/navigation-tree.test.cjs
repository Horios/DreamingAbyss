const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {loadRuntime}=require('./headless-runtime.cjs');
const root=path.resolve(__dirname,'..');
const json=(runtime,code)=>JSON.parse(runtime.run('JSON.stringify('+code+')'));

test('navigation defaults group every page once in the top menu categories',()=>{
  const runtime=loadRuntime(root),design=json(runtime,'EmberwildNavigation.design');
  // v0.248: crafting, shop, wishing lake and mailbox live inside the town hub. 任務 split from 圖鑑, right below 城鎮.
  assert.deepEqual(design.groups.map(group=>group.label),['探索','整備','城鎮','任務','圖鑑']);
  assert(design.groups.every(group=>group.expanded===false));
  assert.deepEqual(design.groups.find(group=>group.id==='team').pages.map(page=>page.id),['roster','worn','equipment','skills','character','partnerRoster']);
  assert.deepEqual(design.groups.find(group=>group.id==='missions').pages.map(page=>page.label),['主線','支線','NPC 任務','委託']);
  assert.deepEqual(design.groups.find(group=>group.id==='codex').pages.map(page=>page.label),['怪物圖鑑']);
  assert.deepEqual(design.groups.find(group=>group.id==='town').pages.map(page=>page.id),['town']);
  const pageIds=design.groups.flatMap(group=>group.pages.map(page=>page.id));
  assert.equal(new Set(pageIds).size,pageIds.length);
  assert.deepEqual(pageIds.sort(),Object.keys(json(runtime,'EmberwildNavigation.PAGES')).sort());
  assert.deepEqual(runtime.errors,[]);
});

test('tree navigation renders virtual story categories and the crafting page inside the town category',()=>{
  const runtime=loadRuntime(root);runtime.run('selectSaveSlot(1);start(0);closeModal()');
  const html=runtime.elements.get('app').innerHTML;
  assert.match(html,/data-nav-group="explore" data-page="battle"/);
  assert(!html.includes('data-subpage="statistics"'),'v0.248: statistics moved to a battlefield button');
  runtime.run("openStory('','side')");
  assert.equal(runtime.run('tab'),'story');
  const story=runtime.elements.get('app').innerHTML;
  assert.match(story,/class="game-menu-item active" data-nav-group="missions" data-page="story-side"/);
  assert(!story.includes('data-subpage="bestiary"'));
  assert.match(story,/data-subpage="story-main"[^]*data-subpage="story-side" class="active"[^]*data-subpage="story-npc"[^]*data-subpage="quests"/);
  runtime.run("setTab('crafting')");const crafting=runtime.elements.get('app').innerHTML;assert.match(crafting,/<h1>素材製作<\/h1>/);assert.match(crafting,/BOSS 裝備製作/);
  assert.match(crafting,/class="game-menu-item active" data-nav-group="town" data-page="town"/);
  assert.deepEqual(runtime.errors,[]);
});


test('top menu has one button per category, is not draggable, and uses designer-defined order',()=>{
  const runtime=loadRuntime(root);
  runtime.run('selectSaveSlot(1);start(0);closeModal()');
  const html=runtime.elements.get('app').innerHTML;
  const groups=[...html.matchAll(/<button type="button" class="game-menu-item[^"]*" data-nav-group="([^"]+)"/g)];
  assert.deepEqual(groups.map(match=>match[1]),['explore','team','town','missions','codex']);
  assert.match(html,/data-nav-group="town"[^>]*>[^]*?class="town-houses-icon"/);
  assert(!html.includes('<details class="game-nav-group'));
  assert(!html.includes('game-nav-drag')&&!html.includes('data-nav-drag')&&!html.includes('draggable="true"'));
  const order=['explore','team','town','missions','codex'];assert.deepEqual(json(runtime,'EmberwildNavigation.order'),order);
  runtime.values.set('emberwild-navigation-group-order-v1',JSON.stringify(['codex','town','explore','team']));
  const reloaded=loadRuntime(root,'index.html',Object.fromEntries(runtime.values));
  assert.deepEqual(json(reloaded,'EmberwildNavigation.order'),order);
  assert.equal(reloaded.run('typeof EmberwildNavigation.moveGroup'),'undefined');
  assert.deepEqual(reloaded.errors,[]);
});

test('collapsed parent reminders show N before numbers and aggregate counts',()=>{
  const runtime=loadRuntime(root);
  runtime.run('selectSaveSlot(1);start(0);closeModal()');
  runtime.run(`storyCategoryReminder=type=>type==='main'?{ready:4,new:1}:type==='side'?{ready:3,new:0}:{ready:0,new:0};
    dailyQuestReminder=()=>({ready:5,new:0});
    numberReminderCount=id=>id==='equipment'?7:0;
    numberBadgeHTML=id=>id==='equipment'?'<span class="number-badge">7</span>':'';`);
  const summary=group=>{
    const html=runtime.run("gameNavigationHTML('battle')");
    return html.split('data-nav-group="'+group+'"')[1]?.split('</button>')[0]||'';
  };
  // the story pages and commissions belong to 任務; the backpack belongs to 整備.
  const missions=summary('missions');
  assert(missions.includes('class="quest-new"')&&missions.includes('>N</span>'));
  assert(!missions.includes('class="number-badge"'));
  assert(summary('team').includes('class="number-badge"')&&summary('team').includes('>7</span>'));
  runtime.run("storyCategoryReminder=type=>type==='main'?{ready:4,new:0}:type==='side'?{ready:3,new:0}:{ready:0,new:0};");
  const numeric=summary('missions');
  assert(numeric.includes('class="number-badge"')&&numeric.includes('>12</span>'));
  assert(!numeric.includes('class="quest-new"'));
  assert.deepEqual(runtime.errors,[]);
});

test('quest details show NEW! text rather than N',()=>{
  const runtime=loadRuntime(root);
  // v0.226: the intro quest left the main story; the merchant's NPC quest is the unstarted one at the start.
  runtime.run("selectSaveSlot(1);start(0);closeModal();setStoryCategory('npc')");
  assert(runtime.run('storyView()').includes('class="quest-new quest-new-detail" aria-label="有未開始任務">NEW!</span>'));
  assert(runtime.run('questView()').includes('class="quest-new quest-new-detail" aria-label="有未開始任務">NEW!</span>'));
  assert.deepEqual(runtime.errors,[]);
});

test('adventure guide describes current systems without migration or development wording',()=>{
  const runtime=loadRuntime(root);
  runtime.run('selectSaveSlot(1);start(0);closeModal()');
  const guide=String(runtime.run('guideView()')).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
  // v0.250: the growth and loot sections are named after the character level.
  for(const title of ['角色成長與隊伍','BOSS 挑戰進度','終局地圖','人物經驗與戰利品','存檔與離線探索'])
    assert(guide.includes(title),'missing guide section: '+title);
  assert.doesNotMatch(guide,/改為|不再|新增|舊版|版本更新|平衡設定|索引\s*6|後續可新增|原本/);
  assert.deepEqual(runtime.errors,[]);
});

test('balance navigation changes round-trip and malformed page lists are rejected atomically',()=>{
  const runtime=loadRuntime(root),before=json(runtime,'exportableBalance()'),custom=structuredClone(before);
  custom.navigation.groups[0].label='冒險總覽';
  const missions=custom.navigation.groups.find(group=>group.id==='missions');
  missions.pages.reverse();
  runtime.ctx.custom=custom;runtime.run('applyBalanceConfig(custom,{persist:true})');
  assert.equal(json(runtime,'exportableBalance().navigation').groups[0].label,'冒險總覽');
  assert.match(runtime.run("gameNavigationHTML('story-main')"),/冒險總覽/);
  const tabs=runtime.run("gameSubtabsHTML('story')");assert(tabs.indexOf('data-subpage="quests"')>=0&&tabs.indexOf('data-subpage="quests"')<tabs.indexOf('data-subpage="story-main"'));
  const bad=structuredClone(custom);bad.navigation.groups.find(group=>group.id==='missions').pages.shift();runtime.ctx.bad=bad;
  assert.throws(()=>runtime.run('applyBalanceConfig(bad)'),/導覽列表缺少頁籤/);
  assert.deepEqual(json(runtime,'exportableBalance().navigation'),custom.navigation);
  assert.deepEqual(runtime.errors,[]);
});

test('the adventure guide opens from the header beside Save; older navigation documents listing it still load',()=>{
  const runtime=loadRuntime(root);runtime.run('selectSaveSlot(1);start(0);closeModal()');
  const design=json(runtime,'EmberwildNavigation.design');
  assert(!design.groups.some(g=>g.pages.some(p=>p.id==='guide')),'the guide is no longer a menu page');
  const teamPages=design.groups.find(g=>g.id==='team').pages.map(p=>p.id);
  const legacy=json(runtime,`EmberwildNavigation.normalize({version:1,groups:EmberwildNavigation.design.groups.map(g=>g.id==='team'?{...g,pages:[...g.pages,{id:'guide',label:'冒險指南'}]}:g)})`);
  assert.deepEqual(legacy.groups.find(g=>g.id==='team').pages.map(p=>p.id),teamPages);
  assert.equal(runtime.run("openUtilityPanel('guide')"),true);assert.match(runtime.run("$('modal').innerHTML"),/關閉[\s\S]*冒險指南|冒險指南[\s\S]*關閉/);
  runtime.run('closeModal()');assert.equal(runtime.run("setTab('guide')"),true,'existing guide links open the same dialog');
  assert.deepEqual(runtime.errors,[]);
});

test('older documents with the story pages under 圖鑑 get a 任務 category right below 城鎮',()=>{
  const runtime=loadRuntime(root);
  const old={version:1,groups:[{id:'explore',label:'探索',expanded:false,pages:[{id:'battle',label:'荒野探索'}]},{id:'team',label:'整備',expanded:false,pages:[['roster','隊伍編成'],['worn','裝備'],['equipment','背包'],['skills','技能'],['character','角色能力'],['partnerRoster','夥伴名冊']].map(([id,label])=>({id,label}))},{id:'town',label:'城鎮',expanded:false,pages:[{id:'town',label:'城鎮'}]},{id:'codex',label:'圖鑑',expanded:false,pages:[['bestiary','怪物圖鑑'],['story-main','主線'],['story-side','支線'],['story-npc','NPC 任務'],['quests','委託']].map(([id,label])=>({id,label}))}]};
  runtime.ctx.old=old;const nav=json(runtime,'EmberwildNavigation.normalize(old)');
  assert.deepEqual(nav.groups.map(g=>g.id),['explore','team','town','missions','codex']);
  assert.deepEqual(nav.groups.find(g=>g.id==='missions').pages.map(p=>p.id),['story-main','story-side','story-npc','quests']);
  assert.deepEqual(nav.groups.find(g=>g.id==='codex').pages.map(p=>p.id),['bestiary']);
  assert.deepEqual(runtime.errors,[]);
});
