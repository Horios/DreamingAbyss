'use strict';
/* Enhancement follows the balance table (balanceSettings.equipment.enhance): the cap is maxLevel (+5 since the material
   economy rework) and every level up to it always succeeds; costs × ceil(裝等 / costLevelStep); accessories cannot be
   enhanced. The table rows past the cap are not used. */
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {loadRuntime}=require('./headless-runtime.cjs'),root=path.resolve(__dirname,'..');
const CFG=require('../data/balance.json').balanceSettings.equipment.enhance,MAX=CFG.maxLevel,ROWS=CFG.levels.slice(0,MAX);
const json=(r,c)=>JSON.parse(r.run('JSON.stringify('+c+')'));
function game(){
 const r=loadRuntime(root);r.prompts=[];r.ctx.confirm=m=>{r.prompts.push(m);return r.answer??true;};
 r.run(`selectSaveSlot(1);start(0);closeModal();clearInterval(timer);state.dust=1e6;state.ore=1e6;state.materials['以太鍛鐵']=1e6;
  globalThis.roll=0;Math.random=()=>roll;
  globalThis.weapon=()=>{const g=gear(1,0,0,0);g.equipmentLevel=1;addGear(g);return g.id;};`);
 return r;
}
const E='__EMBERWILD_ENHANCE';
test('the table comes from the balance data and matches the design',()=>{
 const r=game(),t=json(r,`${E}.table`);
 assert.equal(r.run(`${E}.max`),MAX);assert.equal(MAX,5);
 for(let i=0;i<MAX;i++){const x=t[i],row=ROWS[i];assert.equal(x.rate,row.successRate);assert.equal(x.bonus,row.baseBonus);assert.deepEqual(x.cost,row.cost);}
 assert(t.slice(0,MAX).every(x=>x.rate===1&&x.fail==null),'every level up to the cap always succeeds');
 // An edited table is used; an invalid one is refused before it changes anything.
 r.run(`{const d=exportableBalance();d.balanceSettings.equipment.enhance.levels[0].successRate=.5;d.balanceSettings.equipment.enhance.levels[0].failure='drop';d.balanceSettings.equipment.enhance.levels[0].failureLevel=0;applyBalanceConfig(d,{persist:false});}`);
 assert.equal(json(r,`${E}.row(1).rate`),.5);
 assert.throws(()=>r.run(`{const d=exportableBalance();d.balanceSettings.equipment.enhance.levels[5].failureLevel=9;applyBalanceConfig(d,{persist:false});}`),/失敗後的等級/);
 assert.throws(()=>r.run(`{const d=exportableBalance();d.balanceSettings.equipment.enhance.levels[3].successRate=1.5;applyBalanceConfig(d,{persist:false});}`),/成功率/);
 assert.equal(json(r,`${E}.row(1).rate`),.5,'the refused document changed nothing');
 assert.deepEqual(r.errors,[]);
});
test('costs scale with item level; every attempt spends materials; the item stops at the cap',()=>{
 const r=game();const id=r.run('weapon()');
 const cost=lv=>json(r,`(()=>{const g=findGear('${id}');g.equipmentLevel=${lv};const c=upgradeMaterials(g);g.equipmentLevel=1;return c;})()`);
 const c0=ROWS[0].cost,step=CFG.costLevelStep;
 assert.deepEqual(cost(1),c0);assert.deepEqual(cost(step),c0);
 assert.deepEqual(cost(step+1),{dust:c0.dust*2,ore:c0.ore*2,ether:c0.ether*2});assert.deepEqual(cost(2*step+1),{dust:c0.dust*3,ore:c0.ore*3,ether:c0.ether*3});
 r.run('roll=.999');
 for(let i=0;i<MAX;i++){const before=json(r,'({dust:state.dust,ore:state.ore})');r.run(`enhance('${id}')`);assert.equal(r.run(`findGear('${id}').plus`),i+1,'a high roll still succeeds');
  const after=json(r,'({dust:state.dust,ore:state.ore})');assert.equal(before.dust-after.dust,ROWS[i].cost.dust);assert.equal(before.ore-after.ore,ROWS[i].cost.ore);}
 const spent=json(r,'({dust:state.dust,ore:state.ore})');r.run(`enhance('${id}')`);
 assert.equal(r.run(`findGear('${id}').plus`),MAX,'no enhancement past the cap');assert.deepEqual(json(r,'({dust:state.dust,ore:state.ore})'),spent,'nothing spent at the cap');
 assert.deepEqual(r.errors,[]);
});
test('accessories cannot be enhanced; existing base stats take the larger of percentage and minimum gains',()=>{
 const r=game();
 const acc=r.run(`(()=>{const g=gear(1,3,0,0);addGear(g);return g.id;})()`);
 assert.equal(r.run(`canEnhance(findGear('${acc}'))`),false);r.run(`enhance('${acc}')`);assert.equal(r.run(`findGear('${acc}').plus`),0);
 assert.match(r.run(`${E}.controlsHTML(findGear('${acc}'))`),/飾品無法強化/);
 const id=r.run('weapon()'),base=json(r,`gearBaseStats(findGear('${id}'))`);
 r.run(`roll=0;for(let i=0;i<${MAX};i++)enhance('${id}')`);const at9=json(r,`gearBaseStats(findGear('${id}'))`);
 const cfg=json(r,'GAMEPLAY_SETTINGS.equipment.enhance');
 for(const k of ['atk','hp','def'])assert.equal(at9[k],base[k]>0?base[k]+Math.max(Math.round(base[k]*ROWS[MAX-1].baseBonus),Math.round(MAX*cfg.flatStatsPerLevel[k])):0,k+' takes the greater gain at the cap');
 assert.deepEqual(r.errors,[]);
});
test('the offline receipt lists enhancement materials apart from the region materials',async()=>{
 const r=loadRuntime(root);r.ctx.setTimeout=fn=>setImmediate(fn);
 r.run(`selectSaveSlot(1);start(0);closeModal();globalThis.rngState=7;Math.random=()=>{rngState=(Math.imul(rngState,1664525)+1013904223)>>>0;return rngState/4294967296;};startSelectedExploration();save();`);
 r.advance(2*3600000);await r.run('EmberwildOffline.settle()');
 const html=r.run("document.getElementById('offline-settlement').innerHTML"),items=json(r,'party.offlineExploration.receipt.items');
 const enh=Object.keys(items).filter(k=>/^material:(鍛鐵|粉塵|以太鍛鐵)$/.test(k)&&items[k]>0),region=Object.keys(items).filter(k=>k.startsWith('material:')&&!enh.includes(k)&&items[k]>0);
 assert(enh.length>0,'the run gained 鍛鐵 or 粉塵: '+JSON.stringify(items));assert(region.length>0,'and region materials');
 assert.match(html,/<h3>強化素材<\/h3>/);assert.match(html,/<h3>地區素材<\/h3>/);assert.doesNotMatch(html,/素材收益/);
 const part=html.split('<h3>地區素材</h3>')[0].split('<h3>強化素材</h3>')[1];
 for(const k of enh)assert(part.includes('data-item-key="'+k.slice(9)+'"'),k+' is in 強化素材');for(const k of region)assert(!part.includes('data-item-key="'+k.slice(9)+'"'),k+' is not');
 assert.deepEqual(r.errors,[]);
});
