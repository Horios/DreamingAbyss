// v0.083: the skill slot dialog has slot tabs on the left and the candidate skills on the right, with a toggle that
// hides unlearned skills; the character level sits in the exploration header.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {loadRuntime}=require('./headless-runtime.cjs'),root=path.resolve(__dirname,'..');
function game(){const r=loadRuntime(root);r.run('selectSaveSlot(1);start(3);closeModal();clearInterval(timer);setCharacterLevel(12,playerHero());save();');return r;}
const modal=r=>r.run("$('modal').innerHTML");

test('slot tabs list every slot and switch the right pane; unlearned skills can be hidden and shown again',()=>{
 const r=game();r.run("openSkillSlot('active',1)");let html=modal(r);
 assert.match(html,/<nav class="skill-slot-tabs"/);for(const t of ['active:0','active:1','active:2','proc:0'])assert.match(html,new RegExp(`data-slot-tab="${t}"`));
 assert.match(html,/data-slot-tab="active:1" aria-pressed="true"/);const locked=(html.match(/skill-locked/g)||[]).length;assert(locked>0,'unlearned skills are shown by default');
 r.run("toggleSkillSlotLocked('active',1,false)");html=modal(r);assert.doesNotMatch(html,/skill-locked/);assert.match(html,/已隱藏 \d+ 個未學技能/);assert.match(html,/data-slot-tab="active:1" aria-pressed="true"/);
 // v0.212: support skills are active skills; there is no support slot.
 assert.equal(r.run("openSkillSlot('support',0)"),false);r.run("openSkillSlot('active',0)");assert.doesNotMatch(modal(r),/輔助槽|data-slot-tab="support:/);
 r.run("toggleSkillSlotLocked('active',0,true)");assert.match(modal(r),/type="checkbox" checked/);
 assert.equal(r.run("chooseSkillSlot('active',0,null)"),true);assert.deepEqual(r.errors,[]);
});

test('the character page and the battle header show the character level (v0.248)',()=>{
 const r=game();
 // The character page shows the character level panel.
 r.run("setTab('character')");assert.match(r.run("document.getElementById('app').innerHTML"),/人物等級與裝備構築上限/);
 r.run("setTab('battle');startSelectedExploration();");for(let i=0;i<8;i++){r.advance(250);r.run('tick()');}
 // The unified character level bar is the only progress bar in the header.
 const head=r.run("document.getElementById('app').innerHTML");
 assert(!head.includes('class="lv-bar-row"'));assert.equal(r.run('typeof EmberwildMasteryBars'),'undefined');
 assert.match(head,/data-character-level="\d+"[\s\S]*?人物等級 Lv\.\d+/);
 assert.deepEqual(r.errors,[]);
});
