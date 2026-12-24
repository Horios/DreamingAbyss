/* Reading pages use the main column's scroll instead of shrinking nested panels. */
(()=>{

  EmberwildSteps.wrap('characterView','page-readability',characterBase=>function(){
    const html=characterBase().replace(/<p class="speed-description">[\s\S]*?<\/p>/,'');
    return `<div class="readability-page character-reading-page">${html}</div>`;
  });

  EmberwildSteps.wrap('wornEquipmentView','page-readability',wornBase=>function(){
    let html=wornBase();
    const singlePlayer=(html.match(/class="worn-character-item\b/g)||[]).length===1;
    if(singlePlayer){
      html=html.replace(/<section\b[^>]*class="panel worn-character-pane"[^>]*>[\s\S]*?<\/section>/,'');
      html=html.replace('class="panel worn-member worn-detail-pane"','class="panel worn-member worn-detail-pane worn-player-equipment"');
    }
    return `<div class="readability-page worn-reading-page${singlePlayer?' worn-single-player':''}">${html}</div>`;
  });

  EmberwildSteps.wrap('bossCraftView','page-readability',bossBase=>function(){return `<div class="readability-page boss-reading-page">${bossBase()}</div>`;});

})();
