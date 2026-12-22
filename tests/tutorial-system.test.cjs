const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../js/story/tutorial-model.js');
test('the built-in tutorials pass the shared rules and keep their exact form when normalized',()=>{
 const d=M.defaults();assert.deepEqual(M.issues(d),[]);assert.equal(JSON.stringify(M.validate(d)),JSON.stringify(d));
});
test('invalid tutorial data is reported with the module, step and reason',()=>{
 const d=M.defaults(),m=d.modules;
 m[1].id='explore_basics';
 m[0].steps[0].target='battle.nowhere';
 m[0].steps[1].advance={type:'event',key:'teleport'};
 m[0].steps[2].advance={type:'click'};m[0].steps[2].target='';
 m[2].prerequisites.conditions.push({type:'script',key:'alert(1)',count:1});
 m[2].completion={type:'condition',condition:{mode:'all',conditions:[{type:'tutorialDone',key:'skill_basics',count:1}]}};
 const issues=M.issues(d).join('\n');
 for(const text of ['ID 重複','引導目標不存在：battle.nowhere','遊戲不支援這個事件：teleport','必須指定引導目標','未知的條件類型 script','完成條件不能等待自己完成'])assert.match(issues,new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
 const loop=M.defaults();loop.modules[0].prerequisites.conditions.push(M.condition('tutorialDone','skill_basics'));loop.modules[2].prerequisites.conditions.push(M.condition('tutorialDone','explore_basics'));
 assert.match(M.issues(loop).join('\n'),/前置教學形成循環/);
 const tip=M.defaults();tip.modules[0].type='tip';assert.match(M.issues(tip).join('\n'),/簡短提示只能有一個步驟/);
 const empty=M.defaults();empty.modules[0].steps=[];assert.match(M.issues(empty).join('\n'),/已實裝的教學至少要有一個步驟/);
 empty.modules[0].implemented=false;assert.doesNotMatch(M.issues(empty).join('\n'),/已實裝/,'a registered module without content is allowed when it is not marked implemented');
 const missing=M.defaults();missing.modules[0].prerequisites.conditions.push(M.condition('tutorialDone','ghost'));assert.match(M.issues(missing).join('\n'),/前置教學不存在：ghost/);
});
