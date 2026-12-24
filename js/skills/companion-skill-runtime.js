/* Expand old companion documents before late importers read positional skill metadata. */
(()=>{
  EmberwildSteps.wrap('validateBalanceConfig','companion-skill-runtime',validateBase=>function(input){return validateBase(prepareCompanionSkillDocument(input));});
  EmberwildSteps.wrap('applyBalanceConfig','companion-skill-runtime',applyBase=>function(input,options){return applyBase(prepareCompanionSkillDocument(input),options);});
})();
