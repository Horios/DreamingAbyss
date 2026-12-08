const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {loadRuntime}=require('./headless-runtime.cjs');
const root=path.resolve(__dirname,'..');
const json=(r,code)=>JSON.parse(r.run(`JSON.stringify(${code})`));
function game(){const r=loadRuntime(root);r.run('selectSaveSlot(1);start(0);closeModal();');return r;}

// v0.277: the workshop page was removed; enhancing uses the shared enhancement window. These keep the rules.
test('Ordinary equipped gear retains enhancement costs and random-affix reroll controls',()=>{
  const r=game(),out=json(r,`(()=>{
    const g=gear(0,0,0);state.bag.push(g);equipSharedGear(g.id,memberKey(playerHero()),0);
    state.gold=10000;state.ore=10000;state.dust=10000;state.materials['以太鍛鐵']=1000;
    const ore=state.ore,cost=upgradeMaterials(g),gold=state.gold,rerollCost=rerollCostFor(g);
    enhance(g.id);reroll(g.id);
    return {id:g.id,cost,ore,afterOre:state.ore,gold,afterGold:state.gold,rerollCost,plus:g.plus,draft:inlineAffixDrafts.has(affixDraftKey(g)),worn:state.equipped[0]};
  })()`);
  assert.equal(out.plus,1);assert.equal(out.worn,out.id);assert(out.draft);
  assert.equal(out.ore-out.afterOre,out.cost.ore);
  assert.equal(out.gold-out.afterGold,out.rerollCost.gold);
  assert.deepEqual(r.errors,[]);
});

test('Equipped tokens on non-enlisted roster companions still enhance and cannot be rerolled',()=>{
  const r=game(),out=json(r,`(()=>{
    recruitCompanion(10);closeModal();const g=__EMBERWILD_TOKEN_TEST.makeToken('arcane',2);state.bag.push(g);equipCompanionToken(g.id,10);
    party.active=[memberKey(playerHero())];setPartnerEnlisted(10,false);
    state.ore=10000;state.dust=10000;state.materials['以太鍛鐵']=1000;
    const before={affix:structuredClone(g.affix),gold:state.gold,ore:state.ore};
    reroll(g.id);autoReroll(g.id,3);
    const afterBlocked={affix:g.affix,gold:state.gold,ore:state.ore};enhance(g.id);
    return {id:g.id,enlisted:isPartnerEnlisted(partyMember(10)),owner:gearWearer(g.id).companionId,plus:g.plus,before,afterBlocked};
  })()`);
  assert.equal(out.enlisted,false);assert.equal(out.owner,10);
  assert.equal(out.plus,1,'a worn token on a non-enlisted companion still enhances');
  assert.deepEqual(out.afterBlocked,out.before);
  assert.deepEqual(r.errors,[]);
});

test('BOSS gear remains enhanceable while its exclusive affixes stay fixed',()=>{
  const r=game(),out=json(r,`(()=>{
    const g=bossGear(0,0,0);state.bag.push(g);equipSharedGear(g.id,memberKey(playerHero()),gearEquipPositions(g)[0]);
    state.ore=10000;state.dust=10000;state.materials['以太鍛鐵']=1000;/* v0.206: BOSS gear also spends its bound exclusive material. */const ex=upgradeMaterials(g).exclusive;if(ex)state.materials[ex.material]=ex.quantity;
    return {id:g.id,boss:g.boss,canEnhance:canEnhance(g)};
  })()`);
  assert.notEqual(out.boss,undefined);assert(out.canEnhance);
  const result=json(r,`(()=>{
    const g=findGear('${out.id}'),plus=g.plus;
    const fixed=()=>equipmentAttributeDetailsHTML(g).match(/<div class="equipment-attribute-line"><b>BOSS 專屬加成 \\d+<\\/b>[\\s\\S]*?<\\/div>/g)||[];
    const before=fixed();enhance(g.id);
    return {before,after:fixed(),plusBefore:plus,plusAfter:g.plus};
  })()`);
  assert(result.before.length>0,'at least one boss-exclusive bonus must be present');
  assert.equal(result.plusAfter,result.plusBefore+1,'enhancement increases the gear level');
  assert.deepEqual(result.after,result.before,'enhancement never changes fixed boss bonuses');
  assert.deepEqual(r.errors,[]);
});
