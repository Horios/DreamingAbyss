/* Unified Town Hub (【城鎮】) & Battlefield Top-Right Statistics Modal. */
(() => {
  'use strict';

  const svg = (name, size = 18) => globalThis.__EMBERWILD_SKILL_ICONS?.svgFor?.('lucide:' + name, [], { size }) || '';

  // Entrance pictures in data/art/town (built by tools/town-art/build.cjs); hidden when the art style is set to simple icons.
  const TOWN_ART=new Set(['enhance','materials','boss','wishingLake','shop']);
  const TOWN_ART_VER = '20261222-v0348';
  const cardArt = id => TOWN_ART.has(id) && globalThis.EmberwildAvatars?.style !== 'simple' ? `<img class="town-hub-card-art" src="data/art/town/${id}.webp?v=${TOWN_ART_VER}" width="960" height="400" alt="" decoding="async" draggable="false" onerror="this.remove()">` : '';

  let townSubMode = ''; // '' = hub cards, 'materials' = crafting materials, 'boss' = boss crafting, 'shop' = shop

  globalThis.currentTownSubMode = () => townSubMode;

  globalThis.openTownHub = function (mode = '') {
    townSubMode = mode || '';
    if (mode === 'boss' && globalThis.EmberwildStages && !EmberwildStages.isUnlocked('bossCraft')) {
      toast(EmberwildStages.requirementText('bossCraft'));
      return false;
    }
    if (mode === 'materials' && typeof setCraftingSection === 'function') {
      tab = 'town';
      setCraftingSection('materials');
      return true;
    }
    if (mode === 'boss' && typeof setCraftingSection === 'function') {
      tab = 'town';
      setCraftingSection('boss');
      return true;
    }
    tab = 'town';
    render();
    return true;
  };

  function townHubCardsHTML() {
    const stages = globalThis.EmberwildStages;
    const h = playerHero();
    const bossUnlocked = stages ? stages.isUnlocked('bossCraft') : true;
    const lakeUnlocked = stages ? stages.isUnlocked('wishingLake') : !!party?.wishingLake?.unlocked;
    const lakeRem = globalThis.__EMBERWILD_WISHING_LAKE?.remaining?.() ?? 0;
    const dust = typeof materialCount === 'function' ? materialCount('粉塵') : Number(h?.dust || 0);
    const ore = typeof materialCount === 'function' ? materialCount('鍛鐵') : Number(h?.ore || 0);
    const ether = typeof materialCount === 'function' ? materialCount('以太鍛鐵') : 0;

    const enhanceUnlocked = stages ? stages.isUnlocked('enhance') : true;
    const cards = [
      {
        id: 'enhance',
        icon: 'hammer',
        title: '強化工坊',
        desc: '裝備強化、洗鍊、寶石鑲嵌、信物萃取與女神恩賜都在同一個視窗完成。',
        meta: enhanceUnlocked ? '點擊中央裝備格選擇要改造的道具' : '可先進行洗鍊、鑲嵌、萃取與女神恩賜',
        locked: false,
        lockFeature: null,
        action: `openEnhanceWindow()`,
        btnLabel: '開啟強化工坊'
      },
      {
        id: 'shop',
        icon: 'store',
        title: '城鎮商店',
        desc: '使用金幣購買探索藥水與戰鬥補給，裝備強化、洗鍊與鑲嵌請到強化工坊。',
        meta: `目前金幣 ${(h?.gold || 0).toLocaleString()}`,
        locked: false,
        lockFeature: null,
        action: `openTownHub('shop')`,
        btnLabel: '進入商店'
      },
      {
        id: 'materials',
        icon: 'anvil',
        title: '素材製作',
        desc: '將戰鬥與探索獲得的粉塵、鍛鐵與荒野素材製成進階鍛造材料與女神恩賜。',
        meta: `持有：粉塵 ${dust.toLocaleString()} · 鍛鐵 ${ore.toLocaleString()} · 以太鍛鐵 ${ether.toLocaleString()}`,
        locked: false,
        lockFeature: null,
        action: `openTownHub('materials')`,
        btnLabel: '開啟素材製作'
      },
      {
        id: 'boss',
        icon: 'hammer',
        title: 'BOSS 素材鍛造',
        desc: '使用區域 BOSS 素材鍛造指定的怪物專屬裝備。',
        meta: bossUnlocked ? '已解鎖 · 保底打造 BOSS 專屬裝備' : '',
        locked: !bossUnlocked,
        lockFeature: 'bossCraft',
        action: `openTownHub('boss')`,
        btnLabel: '開啟 BOSS 鍛造'
      },
      {
        id: 'wishingLake',
        icon: 'waves',
        title: '許願湖',
        desc: '每日投入多餘素材與道具，轉換為金幣、資源或裝備。',
        meta: lakeUnlocked ? `今日剩餘 ${lakeRem} 次投入` : '',
        locked: !lakeUnlocked,
        lockFeature: 'wishingLake',
        action: `openWishingLake()`,
        btnLabel: '前往許願湖'
      }
    ];
    const lakeReady = lakeUnlocked ? Math.max(0, Number(globalThis.wishingLakeReminder?.()?.ready) || 0) : 0;
    const cardBadge = card => card.id === 'wishingLake' && !card.locked && lakeReady ? `<span class="number-badge town-card-badge" aria-label="許願湖提醒 ${lakeReady}">${lakeReady}</span>` : '';
    // Place unlocked features first and not-yet-unlocked features at the end.
    cards.sort((a, b) => Number(a.locked) - Number(b.locked));

    return heading('TOWN / 城鎮', '城鎮') +
      `<section class="town-hub-grid" aria-label="城鎮入口">${cards.map(card => `
        <article class="town-hub-card ${card.locked ? 'is-stage-locked' : ''}" data-town-card="${card.id}">
          <div>
            ${cardArt(card.id)}
            <div class="town-hub-card-head">
              <h2 class="town-hub-card-title">${svg(card.icon, 18)}${esc(card.title)}${cardBadge(card)}</h2>
            </div>
            <p class="town-hub-card-desc">${esc(card.desc)}</p>
          </div>
          <div>
            ${card.locked && stages ? stages.lockBadgeHTML(card.lockFeature) : `<div class="town-hub-card-meta">${esc(card.meta)}</div>`}
            <div style="margin-top:10px">
              <button type="button" class="${card.id === 'wishingLake' && !card.locked && lakeReady ? 'primary main-action' : ''}" onclick="${card.action}" ${card.locked ? 'disabled' : ''}>${card.locked ? '尚未解鎖' : esc(card.btnLabel)}</button>
            </div>
          </div>
        </article>
      `).join('')}</section>`;
  }

  // v0.349: the facilities are tabs, so one opens straight from another. 強化工坊 and 許願湖 are windows and open over the
  // current page. A locked facility has no tab; its card on the 城鎮 page shows the requirement.
  function townTabsHTML(current) {
    const unlocked = feature => globalThis.EmberwildStages ? EmberwildStages.isUnlocked(feature) : true;
    const tabs = [
      ['town', 'house', '城鎮', "openTownHub('')"],
      ['enhance', 'hammer', '強化工坊', 'openEnhanceWindow()'],
      ['shop', 'store', '商店', "openTownHub('shop')"],
      ['materials', 'anvil', '素材製作', "openTownHub('materials')"],
      unlocked('bossCraft') && ['boss', 'skull', 'BOSS 鍛造', "openTownHub('boss')"],
      unlocked('wishingLake') && ['wishingLake', 'waves', '許願湖', 'openWishingLake()']
    ].filter(Boolean);
    return `<nav class="game-subtabs town-tabs" aria-label="城鎮設施">${tabs.map(([id, icon, label, action]) => `<button type="button" data-town-tab="${id}" class="${id === current ? 'active' : ''}" onclick="${action}" ${id === current ? 'aria-current="page"' : ''}><span class="game-nav-label">${svg(icon, 18)}${label}</span>${id === 'wishingLake' ? globalThis.taskReminderHTML?.('wishingLake') || '' : ''}</button>`).join('')}</nav>`;
  }

  globalThis.townView = function () {
    if (!party || !state) return '';
    if (townSubMode === 'materials' || townSubMode === 'boss') {
      let inner = typeof craftingView === 'function' ? craftingView() : '';
      inner = inner.replace(/<div class="actions" role="group" aria-label="製作分類">[\s\S]*?<\/div>/g, '');
      return inner;
    }
    if (townSubMode === 'shop') {
      return typeof shopView === 'function' ? shopView() : '';
    }
    return townHubCardsHTML();
  };

  // === Battlefield Top-Right Statistics & Contribution Modal ===
  let statsModalHTML = '';
  const isStatsModalOpen = () => !!($('modal')?.open && $('modal').dataset.view === 'battle-statistics');

  function buildBattleStatisticsModalHTML() {
    const statsPart = typeof globalThis.statisticsView === 'function' ? globalThis.statisticsView() : '';
    // The 戰鬥數據 section of statisticsView already lists damage / taken / healing / mitigation per member, so the
    // contribution meter is no longer repeated above it (v0.305.01).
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

  globalThis.openBattleStatisticsModal = function () {
    if (!party || !state || globalThis.isEmberwildTitleOpen?.()) return false;
    const modal = $('modal');
    modal.dataset.view = 'battle-statistics';
    modal.classList.add('utility-dialog', 'battle-stats-modal');
    modal.setAttribute('aria-label', '戰鬥統計與貢獻度');
    statsModalHTML = '';
    if (!modal.open) modal.showModal();
    refreshBattleStatisticsModal();
    return true;
  };

  // Hook into render() so tab === 'town' renders townView() and crafting/shop get a return-to-town bar.
  // shownMode: the facility on screen after the last render. Redrawing it (a purchase, a craft) keeps the scroll position;
  // opening another one starts at its top.
  const baseRender = render;
  let shownMode = null;
  render = function (...args) {
    if (tab === 'town' && state) {
      const prevTab = tab;
      const top = shownMode === townSubMode ? document.querySelector('#app > .layout > main')?.scrollTop || 0 : 0;
      // Render shell cleanly using existing layout while substituting <main> content
      const out = baseRender(...args);
      const main = document.querySelector('#app > .layout > main');
      if (main && prevTab === 'town') {
        const subtabs = globalThis.gameSubtabsHTML?.(tab) || '';
        const tut = typeof tutorial === 'function' ? tutorial() : '';
        main.innerHTML = subtabs + townTabsHTML(townSubMode || 'town') + tut + townView();
        main.scrollTop = top;
      }
      shownMode = townSubMode;
      refreshBattleStatisticsModal();
      return out;
    }
    shownMode = null;
    const out = baseRender(...args);
    if ((tab === 'crafting' || tab === 'shop') && state) {
      const main = document.querySelector('#app > .layout > main');
      if (main && !main.querySelector('.town-tabs')) {
        main.insertAdjacentHTML('afterbegin', townTabsHTML(tab === 'shop' ? 'shop' : 'materials'));
      }
    }
    refreshBattleStatisticsModal();
    return out;
  };

  // Hook setTab so 'statistics' opens the battlefield statistics modal and 'town' resets submode.
  const baseSetTab = setTab;
  setTab = function (id, ...rest) {
    if (id === 'statistics') return openBattleStatisticsModal();
    if (id === 'town') townSubMode = '';
    return baseSetTab(id, ...rest);
  };

  // Inject top-right "戰鬥統計" button in the battlefield toolbar & remove duplicate battlefield controls
  // (difficulty lives in destination bar; guide lives in header; auto-heal settings live in 冒險配置).
  if (typeof battleView === 'function') {
    const baseBattleView = battleView;
    battleView = function (...args) {
      let html = baseBattleView(...args);
      if (html) {
        if (!html.includes('data-battle-stats-btn')) {
          const statsBtn = `<button type="button" data-battle-stats-btn onclick="openBattleStatisticsModal()" title="查看傷害貢獻度、戰鬥統計與戰利品紀錄">${svg('chart-no-axes-combined', 16)}戰鬥統計</button>`;
          html = html.replace(
            /(<button[^>]*data-adventure-config[^>]*>[\s\S]*?<\/button>)/,
            statsBtn + '$1'
          );
        }
        html = html.replace(/<section class="panel difficulty-panel">[\s\S]*?<\/section>/g, '');
        html = html.replace(/<div class="panel pace-controls">[\s\S]*?<\/div>/g, '');
        html = html.replace(/<section class="panel heal-auto-panel"[\s\S]*?<\/section>/g, '');
      }
      return html;
    };
  }

  // Hide inline combatContributionPanel inside expedition controls (it now lives cleanly inside the top-right 戰鬥統計 modal).
  if (typeof combatContributionPanel === 'function') {
    const rawContribPanel = combatContributionPanel;
    globalThis.__EMBERWILD_RAW_CONTRIBUTION_PANEL = rawContribPanel;
    combatContributionPanel = function () {
      if (isStatsModalOpen() || globalThis.__EMBERWILD_ALLOW_CONTRIB_MODAL) {
        return rawContribPanel();
      }
      return '';
    };
    const origBuild = buildBattleStatisticsModalHTML;
    globalThis.openBattleStatisticsModal = function () {
      if (!party || !state || globalThis.isEmberwildTitleOpen?.()) return false;
      const modal = $('modal');
      modal.dataset.view = 'battle-statistics';
      modal.classList.add('utility-dialog', 'battle-stats-modal');
      modal.setAttribute('aria-label', '戰鬥統計與貢獻度');
      statsModalHTML = '';
      if (!modal.open) modal.showModal();
      globalThis.__EMBERWILD_ALLOW_CONTRIB_MODAL = true;
      try {
        const html = origBuild();
        modal.innerHTML = html;
        statsModalHTML = html;
      } finally {
        globalThis.__EMBERWILD_ALLOW_CONTRIB_MODAL = false;
      }
      return true;
    };
  }

  const baseCloseModal = closeModal;
  closeModal = function (...args) {
    const modal = $('modal');
    if (modal?.dataset?.view === 'battle-statistics') {
      delete modal.dataset.view;
      modal.classList.remove('battle-stats-modal');
      statsModalHTML = '';
    }
    return baseCloseModal(...args);
  };

  const baseAfter = globalThis.__EMBERWILD_AFTER_RENDER;
  globalThis.__EMBERWILD_AFTER_RENDER = function (...args) {
    baseAfter?.(...args);
    if (isStatsModalOpen()) {
      globalThis.__EMBERWILD_ALLOW_CONTRIB_MODAL = true;
      try { refreshBattleStatisticsModal(); } finally { globalThis.__EMBERWILD_ALLOW_CONTRIB_MODAL = false; }
    }
  };
})();
