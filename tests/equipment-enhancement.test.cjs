const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {loadRuntime}=require('./headless-runtime.cjs');
const curve=require('../js/balance/progression-model.js');
const root=path.resolve(__dirname,'..');
const json=(r,code)=>JSON.parse(r.run('JSON.stringify('+code+')'));
// v0.266: enhancement adds fixed white values from the table. The cap is maxLevel (+5); rows past it keep their
// cost / success settings but have null gains.
const CFG=require('../data/balance.json').balanceSettings.equipment,E=CFG.enhance,MAX=E.maxLevel,BASE=CFG.baseStats;
function game(){const r=loadRuntime(root);r.run('selectSaveSlot(1);start(0);closeModal();');return r;}
const sure="Math.random=()=>0;";

test('published table: fixed bases, +1..+5 cumulative fixed gains and null gains from +6 to +12',()=>{
  assert.equal(MAX,5);
  assert.deepEqual(BASE,{weaponAttack:3,armorHp:8,armorDefense:2,offhandAttack:1,offhandHp:3,offhandDefense:2,accessoryAttack:1,accessoryHp:3});
  for(let n=1;n<=5;n++)assert.deepEqual(E.levels[n-1].stats,{weapon:{atk:2*n},armor:{hp:5*n,def:n},attackHp:{atk:n,hp:3*n},defense:{def:n}},'+'+n);
  assert.equal(E.levels.length,12);
  for(let n=6;n<=12;n++){const row=E.levels[n-1];assert.equal(row.stats,null,'+'+n);assert.equal(row.tokenBonus,null,'+'+n);for(const k of ['cost','successRate','failure'])assert.ok(k in row,'+'+n+' keeps '+k);}
  for(const k of ['baseBonus','statPerLevel','flatStatsPerLevel','flatStatsPerEquipmentLevel','orePerTierPerLevel','dustPerTierPerLevelAboveStart'])assert.equal(Object.hasOwn(E,k),false,k);
  assert.equal(E.levels.some(x=>Object.hasOwn(x,'baseBonus')),false);
});

test('shared formula adds gains only to base stats above zero',()=>{
  const L=E.levels;
  assert.deepEqual(curve.enhancedGearStats({atk:3,hp:0,def:0},5,'weapon',L),{hp:0,atk:13,def:0});
  assert.deepEqual(curve.enhancedGearStats({atk:0,hp:8,def:2},3,'armor',L),{hp:23,atk:0,def:5});
  assert.deepEqual(curve.enhancedGearStats({atk:1,hp:0,def:0},2,'attackHp',L),{hp:0,atk:3,def:0});
  assert.deepEqual(curve.enhancedGearStats({atk:0,hp:0,def:2},4,'defense',L),{hp:0,atk:0,def:6});
  assert.deepEqual(curve.enhancedGearStats({atk:3,hp:0,def:0},0,'weapon',L),{hp:0,atk:3,def:0});
  assert.equal(curve.enhanceProfile(2,{def:2}),'defense');assert.equal(curve.enhanceProfile(2,{atk:1,hp:3}),'attackHp');assert.equal(curve.enhanceProfile(3,{atk:1,hp:3}),'attackHp');
});

test('the listed templates have the fixed values from +0 to +5 and stop at +5',()=>{
  const r=game(),out=json(r,`(()=>{${sure}const names=['長劍','纏藤法杖','鐵甲','凝膠護甲','皮盾','活芯護符','狼牙綴飾'],out={};
    for(let grp=0;grp<ITEM_FORMS.length;grp++)for(let s=0;s<4;s++)(ITEM_FORMS[grp]?.[s]||[]).forEach((f,i)=>{if(!names.includes(f.name)||out[f.name])return;
      const g=gear(s,0,Math.min(grp,3));Object.assign(g,{formJob:grp,form:i,affix:[]});
      out[f.name]={max:__EMBERWILD_ENHANCE.itemMax(g),rows:[0,1,2,3,4,5].map(p=>{g.plus=p;return gearBaseStats(g);}),tier:'tier' in g,power:'powerTier' in g};});
    return out;})()`);
  const w=n=>({hp:0,atk:3+2*n,def:0}),a=n=>({hp:8+5*n,atk:0,def:2+n}),x=n=>({hp:3+3*n,atk:1+n,def:0}),d=n=>({hp:0,atk:0,def:2+n});
  const expected={長劍:w,纏藤法杖:w,鐵甲:a,凝膠護甲:a,皮盾:d,活芯護符:x,狼牙綴飾:x};
  for(const [name,f] of Object.entries(expected)){
    assert.ok(out[name],name+' exists');assert.equal(out[name].max,5,name);assert.equal(out[name].tier,false);assert.equal(out[name].power,false);
    out[name].rows.forEach((s,n)=>assert.deepEqual(s,f(n),name+' +'+n));
  }
  assert.deepEqual(r.errors,[]);
});

test('actual enhancement, preview, ledger, combat stats and reload agree up to the cap message',()=>{
  const r=game(),out=json(r,`(()=>{${sure}
    const g=gear(0,0,0);Object.assign(g,{formJob:0,form:0,affix:[],plus:0});
    state.bag.push(g);equipSharedGear(g.id,memberKey(playerHero()),0);state.ore=100000;state.dust=100000;state.materials['以太鍛鐵']=100;
    const zero=gearBaseStats(g),before=stats(playerHero()).atk,cost=upgradeMaterials(g),dust=state.dust,id=g.id;
    const preview=equipmentTotalSummaryText({...g,plus:1});enhance(id);const first={plus:g.plus,spent:dust-state.dust,attack:gearBaseStats(g).atk};
    for(let i=1;i<${MAX+2};i++)enhance(id);
    const after=stats(playerHero()).atk,ledger=equipmentStatContributions(g);
    loadParty(JSON.parse(JSON.stringify(packParty())));const restored=findGear(id);
    return {zero,before,after,cost,first,preview,ledger,plus:restored.plus,total:gearBaseStats(restored),html:(openForge(id),forgeView()),controls:__EMBERWILD_ENHANCE.controlsHTML(restored)};
  })()`);
  assert.equal(out.zero.atk,3);assert.equal(out.first.plus,1);assert.equal(out.first.spent,out.cost.dust);assert.equal(out.first.attack,5);
  assert.match(out.preview,/攻擊力：5(?!\d)/);
  assert.equal(out.plus,MAX);assert.equal(out.total.atk,13);assert.ok(out.after-out.before>=10);
  assert.equal(out.ledger.rows.find(x=>x.label==='強化加成（+'+MAX+'）').stats.atk,10);
  for(const k of ['atk','hp','def'])assert.equal(out.ledger.rows.reduce((n,row)=>n+row.stats[k],0),out.ledger.total[k]);
  assert.match(out.controls,new RegExp('已達 \\+'+MAX+' 強化上限'));assert.doesNotMatch(out.html,/基底評級|T\d/);
  assert.deepEqual(r.errors,[]);
});

test('forge shows the next fixed gains for every slot, including accessories, and ignores affixes',()=>{
  const r=game(),out=json(r,`(()=>{${sure}
    const rows=[];state.ore=100000;state.dust=100000;state.materials['以太鍛鐵']=10000;
    for(let slot=0;slot<4;slot++)for(const plus of [0,2,${MAX-1}]){
      const g=gear(slot,0,0);Object.assign(g,{formJob:0,form:0,plus,affix:[{type:0,value:999,rank:3}]});state.bag.push(g);
      const html=__EMBERWILD_ENHANCE.controlsHTML(g),offered=__EMBERWILD_WORKSHOP.actions(g).includes('enhance'),before=gearBaseStats(g);
      enhance(g.id);rows.push({slot,plus,html,offered,before,after:gearBaseStats(g),actual:g.plus});
    }
    return rows;
  })()`);
  for(const row of out){
    const label=JSON.stringify({slot:row.slot,plus:row.plus});
    assert.equal(row.offered,true,label);assert.equal(row.actual,row.plus+1,label);
    const line=row.html.match(/<p class="green">([^<]+)<\/p>/)[1],shown={atk:0,hp:0,def:0};
    for(const [,name,value] of line.matchAll(/(攻擊|生命|防禦) \+(\d+)/g))shown[{攻擊:'atk',生命:'hp',防禦:'def'}[name]]=Number(value);
    for(const k of ['atk','hp','def'])assert.equal(shown[k],row.after[k]-row.before[k],label+' '+k);
    assert.doesNotMatch(line,/999/,label);
  }
  assert.deepEqual(r.errors,[]);
});

test('an old save with tier, strength grade, stored base and plus above the cap loads with recomputed values',()=>{
  const r=game(),out=json(r,`(()=>{
    const g=gear(1,0,0);Object.assign(g,{formJob:0,form:0,affix:[],plus:0});state.bag.push(g);const id=g.id;
    const saved=JSON.parse(JSON.stringify(packParty()));
    const old=saved.members.flatMap(m=>m.bag||[]).find(x=>x.id===id)||saved.members[0].bag.find(x=>x.id===id);
    Object.assign(old,{tier:7,powerTier:9,baseRuleVersion:1,plus:9,baseSnapshot:{version:1,mult:2,raw:{atk:0,hp:300,def:30},body:{atk:0,hp:300,def:30},base:{atk:0,hp:600,def:60}}});
    loadParty(saved);const back=findGear(id);
    return {keys:Object.keys(back),plus:back.plus,stats:gearBaseStats(back),hero:stats(playerHero())};
  })()`);
  for(const k of ['tier','powerTier','baseSnapshot','baseRuleVersion'])assert.equal(out.keys.includes(k),false,k);
  assert.equal(out.plus,MAX);assert.deepEqual(out.stats,{hp:33,atk:0,def:7});
  for(const [k,v] of Object.entries(out.hero))if(typeof v==='number')assert.ok(!Number.isNaN(v),k);
  assert.deepEqual(r.errors,[]);
});

test('the enhancement table roundtrips and rejects rows without gains inside the cap',()=>{
  const r=game(),out=json(r,`(()=>{
    const doc=exportableBalance();doc.balanceSettings.equipment.enhance.levels[0].stats.weapon.atk=4;applyBalanceConfig(doc,{persist:false});
    const g=gear(0,0,0);Object.assign(g,{formJob:0,form:0,affix:[],plus:1});const attack=gearBaseStats(g).atk,exported=exportableBalance().balanceSettings.equipment.enhance;
    const bad=structuredClone(doc);bad.balanceSettings.equipment.enhance.levels[2].stats=null;let nullError='';try{applyBalanceConfig(bad,{persist:false})}catch(e){nullError=e.message}
    const neg=structuredClone(doc);neg.balanceSettings.equipment.enhance.levels[1].stats.armor.hp=-1;let negError='';try{applyBalanceConfig(neg,{persist:false})}catch(e){negError=e.message}
    return {attack,first:exported.levels[0].stats.weapon.atk,nullError,negError};
  })()`);
  assert.equal(out.attack,7);assert.equal(out.first,4);assert.match(out.nullError,/強化白值|levels\.2\.stats/);assert.match(out.negError,/強化白值|不得為負值/);
  assert.deepEqual(r.errors,[]);
});
