'use strict';
// v0.094: HP changes inside EmberwildBattleEffects.quiet (per-second recovery regeneration) play no effect; a regen tick
// shows its amount; a change made before quiet() still plays.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {openRuntime}=require('./runtime.cjs');const root=path.resolve(__dirname,'..');
test('quiet HP changes enqueue nothing; regen ticks show only a heal number (v0.253)',async()=>{
 const g=await openRuntime(root,'index.html',{},{clockTime:new Date('2026-11-05T02:00:00Z')}),p=g.page;
 try{
  const out=await p.evaluate(()=>{selectSaveSlot(1);start(3);closeModal();clearInterval(timer);setTab('battle');render();
   const h=playerHero(),fx=EmberwildBattleEffects;h.hp=Math.floor(stats(h).hp/2);
   fx.begin();fx.quiet(()=>{h.hp+=2;});fx.end();const quiet=fx.pendingEvents,quietNumbers=fx.pendingNumbers;
   fx.begin();h.hp+=4;fx.quiet(()=>{h.hp+=2;});fx.end();const mixed=fx.pendingEvents,mixedNumbers=fx.pendingNumbers;
   fx.begin();h.hp+=3;fx.end();const regen=fx.pendingEvents,regenNumbers=fx.pendingNumbers;return {quiet,regen,mixed,quietNumbers,mixedNumbers,regenNumbers};});
  assert.deepEqual(out.quiet.filter(e=>e.type==='regen'||e.type==='heal'),[]);
  assert.deepEqual(out.quietNumbers,[]);
  assert.deepEqual(out.regen.filter(e=>e.type==='regen'),[]);assert.deepEqual(out.regenNumbers.filter(n=>n.kind==='heal').map(n=>n.amount),[3],JSON.stringify(out.regenNumbers));
  assert.deepEqual(out.mixedNumbers.filter(n=>n.kind==='heal').map(n=>n.amount),[4],JSON.stringify(out.mixedNumbers));
  assert.deepEqual(g.errors,[]);
 }finally{await g.browser.close();}
});
