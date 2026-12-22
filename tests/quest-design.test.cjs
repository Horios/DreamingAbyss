const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../js/world/quest-design-model.js');
test('weighted pool respects relative weights and permits a zero-entry disabled catalog',()=>{
 const a={weight:1},b={weight:3};assert.equal(M.weighted([a,b],()=>.24),a);assert.equal(M.weighted([a,b],()=>.25),b);assert.equal(M.weighted([],()=>0),null);const d=M.defaults();d.daily.entries=[];d.daily.enabled=false;d.side=[];assert.deepEqual(M.issues(d),[]);
});
