'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const V=require('../js/combat/damage-variance.js');
test('variance stays within the band and keeps the minimum floor',()=>{
 assert.ok(V.factor(()=>0)<1&&V.factor(()=>0)>=1-V.VARIANCE-1e-12);
 assert.ok(V.factor(()=>1)>1&&V.factor(()=>1)<=1+V.VARIANCE+1e-12);
 assert.equal(V.factor(()=>.5),1);
 assert.equal(V.apply(100,1,()=>.5),100);
 assert.ok(V.apply(100,1,()=>0)<100&&V.apply(100,1,()=>1)>100);
 assert.equal(V.apply(1,1,()=>0),1,'floor not affected');
 for(let i=0;i<200;i++){const d=V.apply(1000,1);assert.ok(d>=1000*(1-V.VARIANCE)-1&&d<=1000*(1+V.VARIANCE)+1);}
});
