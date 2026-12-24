
(()=>{
EmberwildSteps.wrap('singlePagePanel','skill-point-cleanup',skillPointPageBase=>function(page,title,view){
  return skillPointPageBase(page,title,view).replace(/ · 技能點 \d+/g,'').replace(/技能點 \d+ · /g,'');
});
})();
