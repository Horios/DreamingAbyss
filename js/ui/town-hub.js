/* Town facilities (【城鎮】) & Battlefield Top-Right Statistics Modal. */
(() => {
  'use strict';

  const svg = (name, size = 18) => globalThis.__EMBERWILD_SKILL_ICONS?.svgFor?.('lucide:' + name, [], { size }) || '';

  // 城鎮 has no page of its own; it opens on the shop. 'shop', 'materials' = crafting materials, 'boss' = boss crafting.
  const TOWN_DEFAULT = 'shop';
  let townSubMode = TOWN_DEFAULT;

  globalThis.currentTownSubMode = () => townSubMode;

  globalThis.openTownHub = function (mode = TOWN_DEFAULT) {
    if (mode === 'boss' && globalThis.EmberwildStages && !EmberwildStages.isUnlocked('bossCraft')) {
      toast(EmberwildStages.requirementText('bossCraft'));
      return false;
    }
    townSubMode = ['materials', 'boss'].includes(mode) ? mode : TOWN_DEFAULT;
    tab = 'town';
    if (townSubMode !== 'shop' && typeof setCraftingSection === 'function') setCraftingSection(townSubMode);
    else render();
    return true;
  };

  // The facilities are tabs, so one opens straight from another. 許願湖 is a window and opens over the current page.
  // 強化工坊 is opened from the bag heading. A locked facility keeps its tab, greyed out; pressing it shows the requirement.
  function townTabsHTML(current) {
    const locked = feature => !!feature && !!globalThis.EmberwildStages && !EmberwildStages.isUnlocked(feature);
    const tabs = [
      ['shop', 'store', '商店', "openTownHub('shop')"],
      ['materials', 'anvil', '素材製作', "openTownHub('materials')"],
      ['boss', 'skull', 'BOSS 鍛造', "openTownHub('boss')", 'bossCraft'],
      ['wishingLake', 'waves', '許願湖', 'openWishingLake()', 'wishingLake']
    ].map(row => [...row.slice(0, 4), row[4], locked(row[4])]).sort((a, b) => a[5] - b[5]);
    return `<nav class="game-subtabs town-tabs" aria-label="城鎮設施">${tabs.map(([id, icon, label, action, feature, lock]) => `<button type="button" data-town-tab="${id}" class="${lock ? 'is-locked' : id === current ? 'active' : ''}" onclick="${lock ? `toast(EmberwildStages.requirementText('${feature}'))` : action}" ${lock ? `aria-label="${label}，尚未解鎖"` : id === current ? 'aria-current="page"' : ''}><span class="game-nav-label">${svg(lock ? 'lock' : icon, 18)}${label}</span>${id === 'wishingLake' && !lock ? globalThis.taskReminderHTML?.('wishingLake') || '' : ''}</button>`).join('')}</nav>`;
  }

  globalThis.townView = function () {
    if (!party || !state) return '';
    return townSubMode === 'shop' ? shopView() : craftingView({ tabs: false });
  };

  // === Battlefield Top-Right Statistics & Contribution Modal ===
  let statsModalHTML = '';
  const isStatsModalOpen = () => !!($('modal')?.open && $('modal').dataset.view === 'battle-statistics');

  function buildBattleStatisticsModalHTML() {
    const statsPart = typeof globalThis.statisticsView === 'function' ? globalThis.statisticsView() : '';
    return `<div class="utility-dialog-controls"><button type="button" onclick="closeModal()" aria-label="關閉戰鬥統計">關閉</button></div>` +
      `<div class="battle-stats-modal-stack">${statsPart}</div>`;
  }

  function refreshBattleStatisticsModal() {
    if (!isStatsModalOpen()) return;
    const html = buildBattleStatisticsModalHTML();
    if (html === statsModalHTML) return;
    const modal = $('modal');
    const scrollTop = modal.scrollTop;
    modal.innerHTML = html;
    statsModalHTML = html;
    modal.scrollTop = scrollTop;
  }

  // Hook into render() so tab === 'town' renders townView() and crafting/shop get the facility tabs.
  // page-trail.js, the outermost render wrapper, keeps the scroll position while the same facility is redrawn.
  EmberwildSteps.wrap('render','town-hub',baseRender=>function (...args) {
    if (tab === 'town' && state) {
      const prevTab = tab;
      // Render shell cleanly using existing layout while substituting <main> content
      const out = baseRender(...args);
      const main = document.querySelector('#app > .layout > main');
      if (main && prevTab === 'town') {
        const subtabs = globalThis.gameSubtabsHTML?.(tab) || '';
        const tut = typeof tutorial === 'function' ? tutorial() : '';
        main.innerHTML = subtabs + townTabsHTML(townSubMode) + tut + townView();
        globalThis.EmberwildPageMarks?.sync();
      }
      refreshBattleStatisticsModal();
      return out;
    }
    const out = baseRender(...args);
    if ((tab === 'crafting' || tab === 'shop') && state) {
      const main = document.querySelector('#app > .layout > main');
      if (main && !main.querySelector('.town-tabs')) {
        main.insertAdjacentHTML('afterbegin', townTabsHTML(tab === 'shop' ? 'shop' : 'materials'));
      }
    }
    refreshBattleStatisticsModal();
    return out;
  });

  // Hook setTab so 'statistics' opens the battlefield statistics modal and 'town' opens its default facility.
  EmberwildSteps.wrap('setTab','town-hub',baseSetTab=>function (id, ...rest) {
    if (id === 'statistics') return openBattleStatisticsModal();
    if (id === 'town') townSubMode = TOWN_DEFAULT;
    return baseSetTab(id, ...rest);
  });

  globalThis.openBattleStatisticsModal = function () {
    if (!party || !state || globalThis.isEmberwildTitleOpen?.()) return false;
    const modal = $('modal');
    modal.dataset.view = 'battle-statistics';
    modal.classList.add('utility-dialog', 'battle-stats-modal');
    modal.setAttribute('aria-label', '戰鬥統計與貢獻度');
    if (!modal.open) modal.showModal();
    modal.innerHTML = statsModalHTML = buildBattleStatisticsModalHTML();
    return true;
  };

  EmberwildSteps.wrap('closeModal','town-hub',baseCloseModal=>function (...args) {
    const modal = $('modal');
    if (modal?.dataset?.view === 'battle-statistics') {
      delete modal.dataset.view;
      modal.classList.remove('battle-stats-modal');
      statsModalHTML = '';
    }
    return baseCloseModal(...args);
  });

  EmberwildSteps.wrap('__EMBERWILD_AFTER_RENDER','town-hub',baseAfter=>function (...args) {baseAfter(...args);refreshBattleStatisticsModal();});
})();
