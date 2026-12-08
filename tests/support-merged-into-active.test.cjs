'use strict';
/* v0.212: the support category is merged into active skills; the player has no support slots and old saves lose their
   support-slot loadout. v0.261 left one support skill in the data, 破甲怒吼 (job0-support4), which only the companion 洛恩
   uses. These tests use the current data: the player side checks the slots and the old-save cleanup, and combat checks
   that 洛恩 casts 破甲怒吼 through the support engine. */
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {loadRuntime}=require('./headless-runtime.cjs'),root=path.resolve(__dirname,'..');
const json=(r,code)=>JSON.parse(r.run('JSON.stringify('+code+')'));
function ready(){
 const r=loadRuntime(root);
 r.run(`selectSaveSlot(1);start(0);closeModal();clearInterval(timer);running=false;globalThis.S=__EMBERWILD_SKILLS;`);
 return r;
}
test('the only support skill left is the companion skill 破甲怒吼; the player has no support slots and the active count follows the class rule',()=>{
 const r=ready();
 assert.deepEqual(json(r,`S.system().definitions.filter(sk=>sk.type==='support'&&!sk.disabled&&!sk.deleted).map(sk=>[sk.id,sk.partnerId])`),[['job0-support4',10]]);
 const before=json(r,'({active:playerHero().skillLoadout.active.length,proc:playerHero().skillLoadout.proc.length,support:playerHero().skillLoadout.support.length,rule:EmberwildSkillSystem.slots(S.system(),0,true)})');
 assert.equal(before.support,0);assert.equal(before.active,before.rule.active,'active slots follow the class rule');assert.equal(before.proc,before.rule.proc);
 assert.equal(r.run(`configureSkill('support',0,'job0-support4')`),false,'no support slot');
 assert.equal(r.run(`configureSkill('active',0,'job0-support4')`),false,'the player cannot equip a companion skill');
 assert.equal(r.run(`S.learned(playerHero(),S.byId('job0-support4'))`),false);
 assert.doesNotMatch(r.run('skillsView()'),/輔助技能|data-skill-slot="support:/);
 assert.deepEqual(r.errors,[]);
});
test('an old save with a support-slot loadout loads with the support loadout cleared',()=>{
 const r=ready();
 const raw=json(r,`(()=>{const d=packParty(),m=d.version===3?d.members[0]:d;m.skillLoadout.support=['job0-support2'];m.supportSlots=[2];return d;})()`);
 r.run(`loadParty(${JSON.stringify(raw)})`);
 const h=json(r,'({loadout:playerHero().skillLoadout,support:playerHero().supportSlots})');
 assert.deepEqual(h.loadout.support,[]);assert(!h.loadout.active.includes('job0-support2'),'not moved into an active slot');
 assert(h.support.every(i=>i===null),'no support skill is cast');
 assert.deepEqual(r.errors,[]);
});
test('combat casts 破甲怒吼 for 洛恩 through the support engine',()=>{
 const r=ready();
 r.run(`recruitCompanion(10);closeModal();setPartyCharacterLevel(10);party.active=[0,10];save();globalThis.casts=0;const base=castSupport;castSupport=function(...a){const out=base.apply(this,a);if(out!==false)casts++;return out;};
  setTab('battle');running=true;spawnGroup();for(let i=0;i<400&&!casts;i++){for(let n=0;n<20;n++)EmberwildSecondsCombat.step();if(!foes.some(e=>e.hp>0))spawnGroup();}running=false;`);
 assert.deepEqual(json(r,'partyMember(10).supportSlots'),[4]);
 assert(r.run('casts')>0,'the support skill was cast');assert.deepEqual(r.errors,[]);
});
