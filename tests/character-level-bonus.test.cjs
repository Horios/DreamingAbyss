'use strict';
/* The character level gives HP / attack / defense per level above Lv.1: the main class and one chosen sub-class.
   Weapon and element mastery were removed in v0.258: no damage bonus remains for weapons or elements. */
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {loadRuntime}=require('./headless-runtime.cjs'),root=path.resolve(__dirname,'..');
const json=(r,c)=>JSON.parse(r.run('JSON.stringify('+c+')'));
const xpFor=`globalThis.xpFor=l=>{let x=0;for(let i=0;i<l;i++)x+=__EMBERWILD_CHARACTER_LEVEL.levelStepCost(i+1);return x;};`;
function game(job){const r=loadRuntime(root);r.run(`selectSaveSlot(1);start(${job});closeModal();clearInterval(timer);Math.random=()=>0.5;${xpFor}`);return r;}
test('character level: the main class and one chosen sub-class add HP, attack and defense; the sub-class switches any time',()=>{
 const r=game(0);const base=json(r,'(()=>{const v=stats(playerHero());return {hp:v.hp,def:v.def,crit:v.crit};})()');
 r.run('setCharacterLevel(5,playerHero())');
 assert.deepEqual(json(r,'characterLevelBonus(playerHero())'),{hp:24,atk:4.8,def:4.8,crit:0},'warrior: 6 HP, 1.2 attack, 1.2 defense per level');
 // Trained mage and priest levels: neither counts until one is chosen as the sub-class.
 r.run('__EMBERWILD_TEAMS.build().permanent.classes[1]={activated:true,xp:xpFor(5),advanced:false};__EMBERWILD_TEAMS.build().permanent.classes[3]={activated:true,xp:xpFor(2),advanced:false};');
 assert.equal(json(r,'characterLevelBonus(playerHero()).hp'),24,'no sub-class: main only');
 assert.equal(r.run('setSubClass(1)'),true);assert.equal(json(r,'characterLevelBonus(playerHero()).hp'),24+20);assert.equal(json(r,'Math.round(characterLevelBonus(playerHero()).atk*100)/100'),4.8+9,'mage leans on attack');
 assert.equal(r.run('setSubClass(3)'),true,'switch any time');assert.equal(json(r,'characterLevelBonus(playerHero()).hp'),24+14);
 assert.equal(r.run('setSubClass(0)'),false,'the main class cannot be the sub-class');assert.equal(r.run('setSubClass(2)'),false,'an untrained class cannot be chosen');
 assert.equal(json(r,'stats(playerHero()).hp'),base.hp+38);assert.equal(json(r,'stats(playerHero()).crit'),base.crit,'no crit');
 // Saved and restored with the save.
 r.run('save();loadParty(JSON.parse(JSON.stringify(packParty())))');assert.equal(r.run('party.subClass'),3);assert.equal(r.run('currentSubClass()'),3);
 assert.throws(()=>r.run('loadParty({...JSON.parse(JSON.stringify(packParty())),subClass:9})'),/副職業無效/);
 assert.equal(r.run('setSubClass(null)'),true);assert.equal(json(r,'characterLevelBonus(playerHero()).hp'),24);
 // The character page explains it.
 const html=r.run("setSubClass(1);setTab('character');document.getElementById('app').innerHTML");
 assert.match(html,/人物等級與裝備構築上限/);assert.match(html,/白字基礎加成/);assert.match(html,/一般怪物 1、菁英 3、BOSS 10/);
 // A companion uses its own character level only.
 r.run('grantCompanionTicket(13);useCompanionRecruitmentTicket(13);closeModal();setCharacterLevel(4,partyMember(13))');
 assert.equal(json(r,'characterLevelBonus(partyMember(13)).hp'),21);
 assert.deepEqual(r.errors,[]);
});
test('weapon and element mastery are gone: no damage bonus for the held weapon or a spell element',()=>{
 const r=game(0);
 assert.equal(r.run('playerHero().mastery===undefined'),true);
 assert.equal(r.run("__EMBERWILD_SKILL_DAMAGE.multiplier(playerHero(),'fire')"),1);
 assert.equal(r.run("__EMBERWILD_SKILL_DAMAGE.multiplier(playerHero(),'fire',{basic:true})"),1,'basic attacks are not spells');
 assert.equal(r.run("typeof __EMBERWILD_CHARACTER_LEVEL.gainMastery"),'undefined');
 r.run('grantCompanionTicket(12);useCompanionRecruitmentTicket(12);closeModal()');
 assert.equal(r.run("__EMBERWILD_SKILL_DAMAGE.multiplier(partyMember(12),'fire')"),1);
 assert.deepEqual(r.errors,[]);
});
