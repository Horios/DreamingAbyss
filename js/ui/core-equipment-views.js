'use strict';
// Presentation-only functions used by core-game.js.
function resourceLine(){return `<div class="resource-line">◈ ${state.gold.toLocaleString()} 金幣　▰ ${state.ore} 鍛鐵　 ${state.dust} 粉塵　光輝碎塊 ${state.materials['光輝碎塊']||0}</div>`;}

