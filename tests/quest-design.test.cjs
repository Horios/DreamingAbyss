const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const root=path.resolve(__dirname,'..');
const M=require('../js/world/quest-design-model.js');
const json=(r,s)=>JSON.parse(r.run('JSON.stringify('+s+')'));
function apply(r,d){r.ctx.doc=d;assert.notEqual(r.run('applyBalanceConfig(doc)'),false);}
function configure(r,fn){const d=json(r,'exportableBalance()');fn(d.balanceSettings.quests.design,d);apply(r,d);return d;}
function configuredTask(r){return json(r,'playerHero().board.tasks[0]');}
function fill(r,q){r.ctx.task=q;r.run(`for(const o of task.objectives){if(o.type==='material')playerHero().materials[o.key]=o.quantity+7;else if(o.type==='potion')setHealPotionCount(o.key,o.quantity+7);else if(o.type==='item')playerHero().consumables[o.key]=o.quantity+7;}`);}
function diffBoard(r){return r.run('JSON.stringify(playerHero().board)');}
test('weighted pool respects relative weights and permits a zero-entry disabled catalog',()=>{
 const a={weight:1},b={weight:3};assert.equal(M.weighted([a,b],()=>.24),a);assert.equal(M.weighted([a,b],()=>.25),b);assert.equal(M.weighted([],()=>0),null);const d=M.defaults();d.daily.entries=[];d.daily.enabled=false;d.side=[];assert.deepEqual(M.issues(d),[]);
});
