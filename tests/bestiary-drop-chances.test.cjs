'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function view({difficulty=0}={}){
 const ctx={EmberwildSteps:{wrap(){}},party:{map:0,difficulty},MAPS:[{name:'森林',max:5}],MODES:[{name:'普通'},{name:'困難'}],GEMS:[],ITEM_FORMS:[],
  GAMEPLAY_SETTINGS:{rewards:{ore:{chanceFactor:1,normalChanceByDifficulty:[1,1]}}},
  monsterCatalog:()=>[{id:'slime',name:'史萊姆',mapIndex:0,kind:'normal'},{id:'boss',name:'首領',mapIndex:0,kind:'boss'}],
  configuredDropRules:()=>[{type:'material',name:'限定素材',chanceByDifficulty:[0,.2]},{type:'material',name:'稀有素材',chanceByDifficulty:[.001,.001]}],
  EmberwildBattleSummary:{artwork:()=>''},mapRecommendedGearLevel:()=>1,explorationMapChoices:()=>[{index:0,name:'森林',unlocked:true}],effectiveDropChance:(r,e)=>r.chanceByDifficulty[e.difficulty],esc:String,heading:()=>'',render(){}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/ui/bestiary.js'),'utf8'),ctx);return ctx.bestiaryView();
}
test('bestiary excludes zero-chance drops at the selected difficulty',()=>{
 assert.doesNotMatch(view(),/限定素材/);assert.match(view({difficulty:1}),/限定素材/);assert.match(view(),/稀有素材/);
});
