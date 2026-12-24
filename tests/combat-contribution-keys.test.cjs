const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm');
test('戰鬥數據依成員 key 分開記錄，夥伴字串 id 也算',()=>{
  const store={};
  const hero={job:0,created:1},partner={job:1,companionId:'partner-erin'};
  const ctx={party:{members:[hero,partner],active:[0,'partner-erin']},ACTIVE_SAVE_SLOT:1,
    localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;}},
    memberKey:h=>h?.companionId??h?.job,characterName:h=>String(h.job),
    partyMember(k){return ctx.party.members.find(h=>(h.companionId??h.job)===k);},save(){},render(){},newGame(){}};
  ctx.globalThis=ctx;ctx.EmberwildSteps=require('../js/core/steps.js').create({},ctx);vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(__dirname+'/../js/combat/combat-contribution.js','utf8'),ctx);
  ctx.recordCombatContribution(hero,'damage',100);
  ctx.recordCombatContribution(partner,'damage',40);
  const rows=ctx.combatContributionData();
  assert.deepStrictEqual(rows.map(r=>[r.key,r.damage]),[[0,100],['partner-erin',40]]);
});
