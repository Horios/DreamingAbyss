const test=require('node:test');
const assert=require('node:assert/strict');
const curve=require('../js/balance/progression-model.js');
test('class natural stats are the rounded initial stats',()=>{
  for(const cls of curve.defaults.classes){const n=curve.naturalStats(cls);for(const k of ['hp','atk','def'])assert.equal(n[k],Math.round(cls.initialStats[k]));}
});
test('Direct equipment stats and each displayed contribution are integral and monotonic',()=>{
  for(const raw of [{atk:3,hp:0,def:0},{atk:0,hp:8,def:2},{atk:1,hp:3,def:0},{atk:36,hp:0,def:0}]){
    let previous;for(const power of curve.defaults.powerMultipliers){const out=curve.gearStats(raw,{atk:15},power,0,1);
      for(const k of ['atk','hp','def']){assert(Number.isSafeInteger(out.total[k]));if(previous)assert(out.total[k]>=previous[k]);}previous=out.total;
    }
    const base=curve.gearStats(raw,{},1,0,1),enhanced=curve.gearStats(raw,{},1,10,1);
    for(const k of ['atk','hp','def'])assert(enhanced.total[k]>=base.total[k]);
    assert(curve.gearStats(raw,{},1.72,10,1).total.atk<200);
  }
});
test('accessories and off-hands with their own rule grow from their base with every enhancement level',()=>{
  for(const id of curve.ACCESSORY_FORMS){
    const zero=curve.accessoryStats(id,0);assert.deepEqual(zero.total,zero.body,id);
    let previous=zero;
    for(let p=1;p<=10;p++){
      const now=curve.accessoryStats(id,p),value=r=>Object.values(r.total).concat(r.effects.map(e=>e.value)).reduce((a,b)=>a+b,0);
      for(const k of ['atk','hp','def'])assert.equal(now.total[k],now.body[k]+now.enhance[k],id+' '+k);
      assert.deepEqual(now.effects.map(e=>e.key),zero.effects.map(e=>e.key),id);assert(value(now)>=value(previous),id+' +'+p);previous=now;
    }
    assert(Object.values(previous.enhance).some(v=>v>0)||previous.effects.some((e,i)=>e.value>zero.effects[i].value),id+' gains from enhancement');
  }
  assert.equal(curve.accessoryStats('no-such-form',1),null);
});
test('every form with its own rule exists in the published data',()=>{
  const forms=new Set(Object.values(require('../data/balance.json').equipmentForms).flat(2).map(f=>f.id));
  assert.deepEqual(curve.ACCESSORY_FORMS.filter(id=>!forms.has(id)),[]);
});
