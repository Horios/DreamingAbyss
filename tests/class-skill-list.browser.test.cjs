// The 職業成長 page lists the class's own skills (classRules[].initial) in unlock order with their level requirement
// and learned state. v0.173～v0.261 opened each skill in a dialog from a clickable list; the ai-studio skill page
// replaced that with plain cards, and v0.262 keeps three skills per class.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {openRuntime}=require('./runtime.cjs'),root=path.resolve(__dirname,'..');

for(const [label,width] of [['desktop',1280],['phone',390]])test('class skill list shows each class skill with its unlock level and state ('+label+')',async()=>{
 const game=await openRuntime(root),page=game.page;
 try{
  await page.setViewportSize({width,height:860});
  await page.click('.save-slot-select');await page.waitForFunction(()=>typeof start==='function');
  await page.evaluate(()=>{start(0);party.tutorials.auto=false;setCharacterLevel(5);syncParty();closeModal();setTab('skills');setSkillPage('growth');});
  const expected=await page.evaluate(()=>__EMBERWILD_SKILLS.system().classRules.find(r=>r.job===0).initial.map(r=>({name:__EMBERWILD_SKILLS.byId(r.skillId).name,level:r.level})));
  assert.equal(expected.length,3);
  const cards=page.locator('.gear-skill-slot-list .gear-skill-slot-card');
  assert.equal(await cards.count(),expected.length);
  const shown=await cards.evaluateAll(cs=>cs.map(c=>({name:c.querySelector('b').innerText,text:c.querySelector('.small').innerText,active:c.classList.contains('is-active')})));
  assert.deepEqual(shown.map(x=>x.name),expected.map(x=>x.name));
  const levels=shown.map(x=>Number(x.text.match(/Lv\.(\d+)/)[1]));assert.deepEqual(levels,expected.map(x=>x.level));assert.deepEqual(levels,[...levels].sort((a,b)=>a-b),'unlock order');
  for(const [i,row] of shown.entries()){const got=expected[i].level<=5;assert.equal(row.active,got,row.name);assert.match(row.text,got?/已學會/:/尚未達標/);}
  assert.match(await page.locator('.gear-skill-slot-list').locator('..').innerText(),/保留最具代表性的 3 項核心技能/);
  for(const c of await cards.all()){const b=await c.boundingBox();assert(b.x>=0&&b.x+b.width<=width,'card fits the viewport');}
  assert.deepEqual(game.errors,[]);
 }finally{await game.browser.close();}
});
