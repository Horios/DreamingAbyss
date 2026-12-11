/* Unified Town Hub (【城鎮】) & Battlefield Top-Right Statistics Modal. */
(() => {
  'use strict';

  const svg = (name, size = 18) => globalThis.__EMBERWILD_SKILL_ICONS?.svgFor?.('lucide:' + name, [], { size }) || '';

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
    const mailUnread = (party?.mailbox?.messages || []).filter(m => !m.read || !m.claimed).length;
    const dust = typeof materialCount === 'function' ? materialCount('粉塵') : Number(h?.dust || 0);
    const ore = typeof materialCount === 'function' ? materialCount('鍛鐵') : Number(h?.ore || 0);
    const ether = typeof materialCount === 'function' ? materialCount('以太鍛鐵') : 0;

    const enhanceUnlocked = stages ? stages.isUnlocked('enhance') : true;
    const cards = [
      {
        id: 'enhance',
        icon: 'hammer',
        title: '強化工坊',
        desc: '裝備強化、單條洗鍊、寶石鑲嵌與信物萃取都在同一個視窗完成。',
        meta: enhanceUnlocked ? '點擊中央裝備格選擇要改造的道具' : '可先進行洗鍊、鑲嵌與萃取',
        locked: false,
        lockFeature: null,
        action: `openEnhanceWindow()`,
        btnLabel: '開啟強化工坊'
      },
      {
        id: 'materials',
        icon: 'anvil',
        title: '素材製作',
        desc: '零體力被動累積，隨時將戰鬥與探索獲得的粉塵、鍛鐵凝聚為進階鍛造材料。',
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
        desc: '確定性保底兌換：使用累積的區域 BOSS 素材直接鍛造指定怪物專屬裝備，不耗體力。',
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
        desc: '每日免費投入多餘素材與道具的確定性保底水池，穩定轉換為金幣、資源或裝備。',
        meta: lakeUnlocked ? `今日剩餘 ${lakeRem} 次免費投入` : '',
        locked: !lakeUnlocked,
        lockFeature: 'wishingLake',
        action: `openWishingLake()`,
        btnLabel: '前往許願湖'
      },
      {
        id: 'shop',
        icon: 'store',
        title: '城鎮商店',
        desc: '使用金幣購買探索藥水與戰鬥補給，裝備強化、洗鍊與鑲嵌請到強化工坊。',
        meta: `目前金幣 ${(h?.gold || 0).toLocaleString()} ◈`,
        locked: false,
        lockFeature: null,
        action: `openTownHub('shop')`,
        btnLabel: '進入商店'
      },
      {
        id: 'mailbox',
        icon: 'mail',
        title: '冒險信箱',
        desc: '領取系統獎勵、首通賀禮與保護中的溢出專屬裝備。',
        meta: mailUnread > 0 ? `尚有 ${mailUnread} 封未領取／未讀信件` : '目前沒有未領取信件',
        locked: false,
        lockFeature: null,
        action: `openUtilityPanel('mailbox')`,
        btnLabel: mailUnread > 0 ? `開啟信箱（${mailUnread}）` : '開啟信箱'
      }
    ];
    // Place unlocked features first and not-yet-unlocked features at the end.
    cards.sort((a, b) => Number(a.locked) - Number(b.locked));

    const stageInfo = stages ? stages.status() : { currentStage: 1 };
    const stageNames = ['', '階段一・開局掛機期', '階段二・首次構築期', '階段三・鍛造過渡期', '階段四・深度微調期'];

    return heading('TOWN / 城鎮', '城鎮', `<span class="tag">${esc(stageNames[stageInfo.currentStage] || '')}</span>`) +
      `<p class="small">所有副系統皆為零體力、單向收斂至裝備與角色成長。裝備強化、洗鍊、鑲嵌與夥伴信物萃取都在強化工坊進行。</p>` +
      `<section class="town-hub-grid" aria-label="城鎮入口">${cards.map(card => `
        <article class="town-hub-card ${card.locked ? 'is-stage-locked' : ''}" data-town-card="${card.id}">
          <div>
            <div class="town-hub-card-head">
              <h2 class="town-hub-card-title">${svg(card.icon, 18)}${esc(card.title)}</h2>
            </div>
            <p class="town-hub-card-desc">${esc(card.desc)}</p>
          </div>
          <div>
            ${card.locked && stages ? stages.lockBadgeHTML(card.lockFeature) : `<div class="town-hub-card-meta">${esc(card.meta)}</div>`}
            <div style="margin-top:10px">
              <button type="button" class="${card.locked ? '' : 'primary'}" onclick="${card.action}" ${card.locked ? 'disabled' : ''}>${card.locked ? '尚未解鎖' : esc(card.btnLabel)}</button>
            </div>
          </div>
        </article>
      `).join('')}</section>`;
  }

  globalThis.townView = function () {
    if (!party || !state) return '';
    if (townSubMode === 'materials' || townSubMode === 'boss') {
      const backBar = `<div class="town-subview-bar"><button type="button" onclick="openTownHub('')">← 返回城鎮</button><span class="small">${townSubMode === 'boss' ? 'BOSS 素材保底鍛造' : '零體力素材製作'}</span></div>`;
      let inner = typeof craftingView === 'function' ? craftingView() : '';
      inner = inner.replace(/<div class="actions" role="group" aria-label="製作分類">[\s\S]*?<\/div>/g, '');
      return backBar + inner;
    }
    if (townSubMode === 'shop') {
      const backBar = `<div class="town-subview-bar"><button type="button" onclick="openTownHub('')">← 返回城鎮</button><span class="small">城鎮補給商店</span></div>`;
      return backBar + (typeof shopView === 'function' ? shopView() : '');
    }
    return townHubCardsHTML();
  };

  // === Battlefield Top-Right Statistics & Contribution Modal ===
  let statsModalHTML = '';
  const isStatsModalOpen = () => !!($('modal')?.open && $('modal').dataset.view === 'battle-statistics');

  function buildBattleStatisticsModalHTML() {
    const statsPart = typeof globalThis.statisticsView === 'function' ? globalThis.statisticsView() : '';
    const contribPart = typeof globalThis.combatContributionPanel === 'function' ? globalThis.combatContributionPanel() : '';
    return `<div class="utility-dialog-controls"><button type="button" onclick="closeModal()" aria-label="關閉戰鬥統計">關閉</button></div>` +
      `<div class="battle-stats-modal-stack">${contribPart}${statsPart}</div>`;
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
  const baseRender = render;
  render = function (...args) {
    if (tab === 'town' && state) {
      const prevTab = tab;
      // Render shell cleanly using existing layout while substituting <main> content
      const out = baseRender(...args);
      const main = document.querySelector('#app > .layout > main');
      if (main && prevTab === 'town') {
        const subtabs = globalThis.gameSubtabsHTML?.(tab) || '';
        const tut = typeof tutorial === 'function' ? tutorial() : '';
        main.innerHTML = subtabs + tut + townView();
      }
      refreshBattleStatisticsModal();
      return out;
    }
    const out = baseRender(...args);
    if ((tab === 'crafting' || tab === 'shop') && state) {
      const main = document.querySelector('#app > .layout > main');
      if (main && !main.querySelector('.town-subview-bar')) {
        main.insertAdjacentHTML('afterbegin', `<div class="town-subview-bar"><button type="button" onclick="openTownHub('')">← 返回城鎮</button><span class="small">城鎮</span></div>`);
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
