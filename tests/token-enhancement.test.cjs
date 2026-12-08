'use strict';
/* Companion tokens follow the equipment enhancement table: costs, the cap (+5) and the cumulative bonus on their
   attributes. Every level up to the cap always succeeds. */
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {loadRuntime}=require('./headless-runtime.cjs'),root=path.resolve(__dirname,'..');
const json=(r,c)=>JSON.parse(r.run('JSON.stringify('+c+')'));
const CFG=require('../data/balance.json').balanceSettings.equipment.enhance,MAX=CFG.maxLevel,ROWS=CFG.levels.slice(0,MAX);
function game(){
 const r=loadRuntime(root);r.prompts=[];r.ctx.confirm=m=>{r.prompts.push(m);return r.answer??true;};
 r.run(`selectSaveSlot(1);start(0);closeModal();clearInterval(timer);state.dust=1e6;state.ore=1e6;state.materials['以太鍛鐵']=1e6;
  globalThis.roll=0;Math.random=()=>roll;
  globalThis.tok=__EMBERWILD_TOKEN_TEST.makeToken('berserk',1);tok.id='tok';state.bag.push(tok);`);
 return r;
}
test('a token costs and grows by the enhancement table up to the cap; every attempt succeeds',()=>{
 const r=game();const id='tok';
 const effects=p=>json(r,`(()=>{const g=findGear('${id}'),plus=g.plus;g.plus=${p};const v=EmberwildTokens.effectsFor(g).map(e=>e.value);g.plus=plus;return v;})()`);
 const base=effects(0),top=effects(MAX),keys=json(r,`EmberwildTokens.effectsFor(findGear('${id}')).map(e=>e.key)`),k=1+ROWS[MAX-1].tokenBonus;
 const scaled=keys.map((x,i)=>base[i]!==top[i]);assert(scaled.some(Boolean),'some token attributes scale');
 keys.forEach((x,i)=>{if(scaled[i])assert(Math.abs(top[i]-base[i]*k)<=Math.max(.011,Math.abs(base[i])*.02),x+' × '+k+' at +'+MAX);});
 assert.deepEqual(json(r,`upgradeMaterials(findGear('${id}'))`),ROWS[0].cost);
 r.run('roll=.999');
 for(let i=0;i<MAX;i++){const before=json(r,'({dust:state.dust,ore:state.ore})');r.run(`enhance('${id}')`);assert.equal(r.run(`findGear('${id}').plus`),i+1);
  const after=json(r,'({dust:state.dust,ore:state.ore})');assert.equal(before.dust-after.dust,ROWS[i].cost.dust);assert.equal(before.ore-after.ore,ROWS[i].cost.ore);}
 r.run(`enhance('${id}')`);assert.equal(r.run(`findGear('${id}').plus`),MAX,'stops at the cap');assert.equal(r.prompts.length,0,'no destruction warning');
 assert.deepEqual(r.errors,[]);
});
test('the enhance window shows the token table step and refreshes after an attempt',()=>{
 const r=game();const id='tok',win=()=>r.run('document.getElementById("enhance-window").innerHTML');
 r.run(`party.mapClears={map0:true};openEnhanceWindow('${id}')`);const html=win();
 assert.match(html,/夥伴信物/);assert.match(html,/★ \+0<\/span><span class="enhance-arrow">›››<\/span><span>★ \+1/);assert.match(html,/成功<\/span><b>100\.00%/);
 assert.match(html,new RegExp('信物加成</span><b>\\+'+Math.round(ROWS[0].tokenBonus*100)+'%'));
 r.run('roll=0;enhanceWindowEnhance()');assert.match(win(),/★ \+1<\/span><span class="enhance-arrow">›››<\/span><span>★ \+2/);
 assert.deepEqual(r.errors,[]);
});
