'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../js/items/companion-token-model.js');
const published=require('../data/balance/characters/companion-settings.json').companionTokens;

const item=(tokenId,rar,plus=0,snapshot=M.defaults.catalog.find(t=>t.id===tokenId))=>({id:'t1',type:M.TYPE,tokenId,name:snapshot.name,slot:4,job:0,tier:1,rar,plus,affix:[],locked:false,snapshot:M.copy(snapshot)});

test('published and default token catalogs validate with one tier per quality',()=>{
  for(const doc of [M.defaults,published]){
    const out=M.normalize({...doc,catalog:doc.catalog.map(t=>({...t,description:''}))});
    for(const t of out.catalog)assert.equal(t.ability.tiers.length,4);
  }
});

test('quality changes the special ability, not the base stats',()=>{
  const low=item('berserk',0),high=item('berserk',3);
  assert.deepEqual(M.effectsFor(low),M.effectsFor(high));
  assert.notDeepEqual(M.tierOf(low),M.tierOf(high));
  const plus=M.effectsFor(item('berserk',0,4));
  assert(plus.every((e,i)=>e.value>=M.effectsFor(low)[i].value),'enhancement still raises base stats');
});

test('higher quality never weakens a token ability',()=>{
  for(const t of M.defaults.catalog){
    const tiers=t.ability.tiers;
    for(let i=1;i<4;i++){
      for(const b of tiers[i].buffs||[]){const prev=tiers[i-1].buffs?.find(x=>x.kind===b.kind);if(prev)assert(b.value>=prev.value,t.id+' '+b.kind);}
      if(tiers[i].healingBonus!==undefined)assert(tiers[i].healingBonus>=tiers[i-1].healingBonus,t.id);
      if(tiers[i].cooldownSeconds!==undefined&&tiers[i-1].cooldownSeconds!==undefined)assert(tiers[i].cooldownSeconds<=tiers[i-1].cooldownSeconds,t.id);
    }
  }
});

test('drop quality depends on the monster kind',()=>{
  const d=M.defaults.drop,best=kind=>M.qualityWeights(d,kind).reduce((n,w,i)=>w>0?i:n,0),worst=kind=>M.qualityWeights(d,kind).findIndex(w=>w>0);
  assert(best('normal')<=best('elite')&&best('elite')<=best('boss'));
  assert(worst('normal')<=worst('elite')&&worst('elite')<=worst('boss'));
  assert.deepEqual(M.qualityWeights(d,'unknown'),M.qualityWeights(d,'normal'));
});

test('invalid abilities are rejected',()=>{
  const base=M.copy(M.defaults.catalog[0].ability);
  assert.throws(()=>M.validateAbility({...base,tiers:base.tiers.slice(0,3)}));
  assert.throws(()=>M.validateAbility({...base,event:'kill'}));
  const noDuration=M.copy(base);delete noDuration.tiers[0].durationSeconds;assert.throws(()=>M.validateAbility(noDuration));
  const healBuff=M.copy(M.defaults.catalog.find(t=>t.id==='prayer').ability);healBuff.tiers[0].buffs=[{kind:'attack',value:.1}];assert.throws(()=>M.validateAbility(healBuff));
  const shieldOnDeath=M.copy(M.defaults.catalog.find(t=>t.id==='berserk').ability);shieldOnDeath.tiers[0].shieldProc={chance:.1,hpPct:.2,durationSeconds:5,cooldownSeconds:10};assert.throws(()=>M.validateAbility(shieldOnDeath));
});

test('the unused global chanceByDifficulty is removed from stored catalogs',()=>{
  assert.equal(published.drop.chanceByDifficulty,undefined);
  const stored={...M.copy(M.defaults),drop:{...M.copy(M.defaults.drop),chanceByDifficulty:[.008,.012,.016]}};
  assert.equal(M.normalize(stored).drop.chanceByDifficulty,undefined);
});

test('a v1 catalog is replaced by the v2 defaults',()=>{
  const out=M.normalize({schemaVersion:1,qualityMultipliers:[1,1.12,1.25,1.4],catalog:[],drop:{}});
  assert.deepEqual(out.catalog.map(t=>t.id).sort(),M.defaults.catalog.map(t=>t.id).sort());
});

test('saved v1 tokens migrate: removed tokens map to their role and keep quality and enhancement',()=>{
  const legacy={id:'old1',type:M.TYPE,tokenId:'revival',name:'復甦信物',slot:4,job:0,tier:1,rar:2,plus:3,affix:[],locked:true,snapshot:{id:'revival',name:'復甦信物',quality:1,effects:[],ability:{event:'lowHealth',action:'shield',value:.18}},qualityMultipliers:[1,1.12,1.25,1.4]};
  const kept={...M.copy(legacy),id:'old2',tokenId:'prayer',snapshot:{id:'prayer',name:'祈禱信物',quality:1,effects:[],ability:{event:'activeSkill',action:'healingBonus',value:.12}}};
  const save={version:3,members:[{bag:[legacy,kept],equipped:[]},{bag:[],equipped:[]}],mailbox:[{attachments:[{gear:{...M.copy(legacy),id:'old3',tokenId:'pursuit'}}]}]};
  const out=M.prepareSave(save,100);
  const [a,b]=out.members[0].bag,c=out.mailbox[0].attachments[0].gear;
  assert.equal(a.tokenId,'guardian');assert.equal(b.tokenId,'prayer');assert.equal(c.tokenId,'berserk');
  for(const g of [a,b,c]){assert.equal(g.rar,2);assert.equal(g.plus,3);assert.equal(g.qualityMultipliers,undefined);M.validateItem(g,10);}
  assert.equal(a.locked,true);
  assert.equal(save.members[0].bag[0].tokenId,'revival','the original save is not modified');
  assert.deepEqual(M.prepareSave(out,100).members,out.members,'running the migration again changes nothing');
});
