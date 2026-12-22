'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../js/ui/page-trail-model.js');
const V=(key,top=0)=>({key,top}),keys=t=>t.map(v=>v.key);
const walk=list=>{let trail=[],now=V(M.ROOT);for(const key of list){const next=V(key);trail=M.visit(trail,now,next);now=next;}return {trail,now};};

test('opening pages from the root records where the player came from',()=>{
 assert.deepEqual(keys(walk(['equipment','worn']).trail),[M.ROOT,'equipment']);
});
test('returning to the root clears the trail',()=>{
 assert.deepEqual(walk(['equipment','worn',M.ROOT]).trail,[]);
});
test('visiting a page already on the trail cuts the trail back to it',()=>{
 assert.deepEqual(keys(walk(['equipment','worn','equipment']).trail),[M.ROOT]);
 const names=['equipment','worn','skills'],long=[];for(let i=0;i<60;i++)long.push(names[i%3]);
 assert(walk(long).trail.length<=names.length);
});
test('redrawing the same page changes nothing',()=>{
 const trail=[V(M.ROOT)];assert.equal(M.visit(trail,V('worn'),V('worn')),trail);
});
test('the left page keeps its own scroll position',()=>{
 const trail=M.visit([V(M.ROOT)],V('equipment',420),V('worn'));
 assert.equal(trail.at(-1).top,420);
});
test('back returns the previous page, then the root, then nothing',()=>{
 let {trail,now}=walk(['equipment','worn']);const seen=[];
 for(let step=M.back(trail,now);step;step=M.back(trail,now)){now=step.view;trail=step.trail;seen.push(now.key);}
 assert.deepEqual(seen,['equipment',M.ROOT]);
 assert.equal(M.back([],V('town')).view.key,M.ROOT);
});
test('history depth covers the trail and every open layer, and is zero at a bare root',()=>{
 assert.equal(M.depth([],V(M.ROOT),0),0);
 assert.equal(M.depth([],V(M.ROOT),1),1);
 assert.equal(M.depth([],V('town'),0),1);
 const w=walk(['equipment','worn']);assert.equal(M.depth(w.trail,w.now,2),4);
});
test('a category opens its remembered page and ignores pages that no longer belong to it',()=>{
 const pages=['worn','skills'];
 assert.equal(M.targetPage(pages,{last:'skills'}),'skills');
 assert.equal(M.targetPage(pages,{last:'roster'}),'worn');
 assert.equal(M.targetPage(pages,{}),'worn');
});
test('a page with something to hand in wins only when the category is entered from outside',()=>{
 const pages=['story-main','quests'];
 assert.equal(M.targetPage(pages,{last:'story-main',urgent:'quests'}),'quests');
 assert.equal(M.targetPage(pages,{last:'story-main',urgent:'quests',active:'story-main'}),'story-main');
 assert.equal(M.targetPage(pages,{urgent:'elsewhere'}),'story-main');
});
test('stored page memory drops malformed data',()=>{
 for(const raw of [null,'','{','[]','3','{"a":1}'])assert.deepEqual(M.readMemory(raw),{});
 assert.deepEqual(M.readMemory('{"team":"skills","x":5}'),{team:'skills'});
});
