const test=require('node:test'),assert=require('node:assert/strict'),M=require('../js/character/talent-model.js'),Teams=require('../js/character/team-model.js');

test('talent points come from character level and each route stops at the open layer cap',()=>{
  const t=M.empty();
  assert.equal(M.canAdd(t,'class',0),false);
  assert.equal(M.canAdd(t,'class',1),true);
  t.class=M.OPEN_LAYER_CAP;
  assert.equal(M.canAdd(t,'class',50),false);
  assert.equal(M.canAdd(t,'monster',M.OPEN_LAYER_CAP),false,'all points spent');
  assert.equal(M.canAdd(t,'monster',M.OPEN_LAYER_CAP+1),true);
  assert.equal(M.canAdd(t,'nope',50),false);
  assert.equal(M.canRemove(M.empty(),'class'),false);
});

test('malformed allocations normalize to zero and over-budget allocations are trimmed in route order',()=>{
  assert.deepEqual(M.normalize({class:-1,monster:'3',companion:1.5,extra:9}),M.empty());
  assert.deepEqual(M.normalize(null),M.empty());
  assert.deepEqual(M.normalize({class:99}).class,M.OPEN_LAYER_CAP);
  const fit=M.fit({class:7,monster:3,companion:4},8);
  assert.equal(M.spent(fit),8);
  assert.deepEqual(fit,{class:7,monster:1,companion:0});
});

test('nodes unlock at 4 and 7 points and small points stack per tier',()=>{
  for(let job=0;job<4;job++){
    const rows=M.layout('class',job);
    assert.equal(rows.length,M.OPEN_LAYER_CAP);
    assert.equal(rows[3].kind,'minor');assert.equal(rows[6].kind,'major');
    const three=M.effects({class:3},job),four=M.effects({class:4},job),seven=M.effects({class:7},job);
    assert.equal(Object.keys(three.flags).length,0);
    assert.equal(Object.keys(four.flags).length,1);
    assert.equal(Object.keys(seven.flags).length,2);
  }
  const m=M.effects({monster:10},0);
  assert(m.flags.monsterCooldown&&m.flags.monsterEffect);
  assert.equal(m.monsterBasePct,M.effects({monster:1},0).monsterBasePct*3);
  assert.equal(m.abnormalDamagePct,M.effects({monster:8},0).abnormalDamagePct*3);
  const c=M.effects({companion:10},0);
  assert(c.flags.tokenGem&&c.flags.companionFinal);
  assert(c.companionAllPct>0&&c.companionAtkPct>0&&c.companionHpDefPct>0);
  assert.equal(M.effects({companion:3},0).companionAtkPct,0);
});

test('class routes grant only their own class nodes',()=>{
  assert(M.effects({class:7},0).flags.cleave);
  assert(M.effects({class:7},1).flags.manaSurge);
  assert(M.effects({class:7},2).flags.weakness);
  assert(M.effects({class:7},3).flags.blessing);
  assert.equal(M.effects({class:7},0).flags.manaSurge,undefined);
  assert(M.effects({class:6},2).critPct>M.effects({class:5},2).critPct);
});

test('team plans keep a talent allocation and blank plans start empty',()=>{
  assert.deepEqual(Teams.blank('team-1','A').talents,{class:0,monster:0,companion:0});
});
