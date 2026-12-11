const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const root=path.resolve(__dirname,'..');
const M=(()=>{const vm=require('node:vm'),ctx={};vm.runInNewContext(fs.readFileSync(path.join(root,'js/items/timed-boosts.js'),'utf8'),ctx);return ctx.EmberwildTimedBoosts;})();
const json=(r,code)=>JSON.parse(r.run('JSON.stringify('+code+')'));
const buff=(kind='exp',ms=60000,enabled=true)=>({itemId:kind,name:kind,boostType:kind,bonusPercent:100,durationMinutes:1,remainingMs:ms,enabled});
test('same-name sources stack up to 24h while preserving independent strength and disabled time',()=>{
 const a=buff(),b={...a,itemId:'alias'};let rows=M.stackBuff([a],b);assert.equal(rows.length,1);assert.equal(rows[0].remainingMs,120000);assert.equal(rows[0].expiresAt,undefined);
 rows=M.stackBuff([{...a,enabled:false}],b);assert.equal(rows[0].enabled,false);
 const max={...a,remainingMs:M.MAX_STACK_MS-60000};assert.equal(M.stackBuff([max],b)[0].remainingMs,M.MAX_STACK_MS);assert.throws(()=>M.stackBuff([{...max,remainingMs:max.remainingMs+1}],b),/24 小時/);
 assert.equal(M.stackBuff([a],{...b,bonusPercent:35}).length,2);
});
test('every enabled source consumes its own wall time; legacy speed sources are dropped from saves',()=>{
 const p={timedBoosts:[buff('exp',1000),buff('drop',1000,false),{...buff('drop',300),name:'other'}],members:[]};
 assert.equal(M.consume(p,500),false);assert.deepEqual(JSON.parse(JSON.stringify(p.timedBoosts.map(b=>[b.remainingMs,b.enabled]))),[[500,true],[1000,false],[0,false]]);
 const legacy={timedBoosts:[{...buff('exp'),boostType:'speed2',itemId:'speed2_30m',bonusPercent:0},buff('exp')],combatSession:{speed:2,pauseBoostsOnSpeedEnd:true}};
 const out=M.validateState(legacy);assert.deepEqual([...out.timedBoosts.map(b=>b.boostType)],['exp']);assert.deepEqual([...Object.keys(out.combatSession)].sort(),['filter','idleTimeMs','reportPaused']);
 assert.throws(()=>M.validateItem({id:'speed2_30m',type:'timedBoost',name:'x',description:'',boostType:'speed2',bonusPercent:0,durationMinutes:30,duration:0,cost:0}));
});
test('legacy deadline and malformed new timer migration are validated without mutating input',()=>{
 const old={timedBoosts:[{...buff(),remainingMs:undefined,enabled:undefined,expiresAt:Date.now()+60000}],combatSession:{speed:1}};const before=JSON.stringify(old),out=M.validateState(old);assert.equal(JSON.stringify(old),before);assert(out.timedBoosts[0].remainingMs>59000);assert.equal(out.timedBoosts[0].enabled,true);assert.equal(Object.hasOwn(out.combatSession,'pauseBoostsOnSpeedEnd'),false);
 for(const patch of [{remainingMs:-1},{remainingMs:Infinity},{enabled:'yes'},{remainingMs:undefined,expiresAt:Infinity}])assert.throws(()=>M.validateState({timedBoosts:[{...buff(),...patch}]}));
});
