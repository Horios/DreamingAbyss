
(()=>{
const skillPointPageBase=singlePagePanel;
singlePagePanel=function(page,title,view){
  return skillPointPageBase(page,title,view).replace(/ · 技能點 \d+/g,'').replace(/技能點 \d+ · /g,'');
};
if(state)render();
})();
