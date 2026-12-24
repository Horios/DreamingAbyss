'use strict';
// 控制狀態模組包覆平衡套用流程，不得依名稱補回技能：技能改名或刪除後，職業技能表以平衡檔為準。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','js/combat/control-status-summon.js'),'utf8');

test('套用平衡檔後，職業技能表與平衡檔的技能完全一致',()=>{
 const CLASSES=[{skills:[]},{skills:[]},{skills:[]},{skills:[]}],names=()=>CLASSES.map(c=>c.skills.map(s=>s[0]));
 const base={EmberwildSteps:{wrap(name,id,make){ctx[name]=make(ctx[name]);}},CLASSES,state:null,party:null,localStorage:{getItem:()=>null},document:{getElementById:()=>({})},applyBalanceConfig(d){d.classes.forEach((c,i)=>{CLASSES[i].skills=c.skills.map(s=>[s.name,'active',1,3,1,s.effect,{id:s.id}]);});}};
 // 模組載入時只保存其他遊戲函式的參照，本測試用不到，給空函式即可。
 const ctx=vm.createContext(new Proxy(base,{has:()=>true,get:(t,k)=>k in t?t[k]:k in globalThis?globalThis[k]:()=>{}}));
 vm.runInContext(source,ctx);
 const doc={classes:[{skills:[{id:'warrior-taunt',name:'改名後的嘲諷',effect:'tauntRage'}]},{skills:[]},{skills:[]},{skills:[]}]};
 ctx.applyBalanceConfig(doc);assert.deepEqual(names(),[['改名後的嘲諷'],[],[],[]]);
});
