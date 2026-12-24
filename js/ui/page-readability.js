/* Reading pages use the main column's scroll instead of shrinking nested panels. */
(()=>{

  EmberwildSteps.wrap('bossCraftView','page-readability',bossBase=>function(){return `<div class="readability-page boss-reading-page">${bossBase()}</div>`;});

})();
