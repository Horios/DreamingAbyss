/* Single-Window Contextual Gear Modal:
   Handles Wear/Unequip, Equipment Skill Slot toggle, Lock, Sell/Salvage,
   Enhance (+5 cap, Stage 3), Single-Affix Reforge (Stage 4), Gem Socketing (Stage 4),
   and Cross-Class Companion Token Extraction (Stage 2) inside ONE dialog.
   Secondary drawers stay muted/collapsed when required materials are 0 and light up when ready. */
(() => {
  'use strict';

  let activeGearId = null;
  let activeSocketIndex = 0;
  let lastRenderedHTML = '';

  const isToken = g => !!g && !!globalThis.EmberwildTokens?.isToken?.(g);
  const isModalOpen = () => !!($('modal')?.open && $('modal').dataset.view === 'unified-gear');

  function stageUnlocked(feature) {
    return globalThis.EmberwildStages ? EmberwildStages.isUnlocked(feature) : true;
  }

  function lockBadge(feature) {
    return globalThis.EmberwildStages ? EmberwildStages.lockBadgeHTML(feature, { compact: true }) : '';
  }

  function isUnique(g) {
    return globalThis.EmberwildStages ? EmberwildStages.isUniqueSkillGear(g) : !!g?.skillId;
  }

  function skillOfGear(g) {
    if (!g || isToken(g) || !g.skillId) return null;
    return globalThis.__EMBERWILD_SKILLS?.byId?.(g.skillId) || null;
  }

  function isExtracted(skillId) {
    return !!globalThis.EmberwildStages?.isSkillExtractedToToken?.(skillId) ||
      !!globalThis.__EMBERWILD_SKILL_EXTRACTION?.isSkillExtracted?.(skillId);
  }

  function primaryActionsHTML(g) {
    const h = playerHero();
    const wearer = gearWearer(g.id);
    const token = isToken(g);
    const actions = [];

    if (g.unidentified) {
      actions.push(`<button type="button" class="primary" onclick="unifiedGearAction(()=>identifyGear('${esc(g.id)}'))">鑑定裝備</button>`);
    } else if (token) {
      const companions = party.members.slice(1);
      if (wearer) {
        actions.push(`<button type="button" onclick="unifiedGearAction(()=>unequipCompanionToken(${memberKey(wearer)}))">從 ${esc(characterName(wearer))} 卸下</button>`);
      } else if (companions.length) {
        const firstComp = companions[0];
        actions.push(`<button type="button" class="primary" onclick="unifiedGearAction(()=>equipCompanionToken('${esc(g.id)}',${memberKey(firstComp)}))">穿戴給 ${esc(characterName(firstComp))}</button>`);
      }
    } else {
      if (wearer) {
        actions.push(`<button type="button" onclick="unifiedGearAction(()=>unequipSharedGear('${esc(g.id)}'))">卸下裝備</button>`);
      } else if (eligibleWearers(g).includes(h)) {
        actions.push(`<button type="button" class="primary" onclick="unifiedGearWear('${esc(g.id)}')">穿戴裝備</button>`);
      }
    }

    actions.push(`<button type="button" onclick="unifiedGearAction(()=>toggleGearLock('${esc(g.id)}'))">${g.locked ? '解除鎖定' : '鎖定保護'}</button>`);

    const canDispose = !wearer && !g.locked && !g.lock && !globalThis.__EMBERWILD_STORY?.protectedGear?.(g);
    if (!g.unidentified) {
      const price = typeof equipmentSellPrice === 'function' ? equipmentSellPrice(g) : 0;
      actions.push(`<button type="button" onclick="unifiedGearDispose('sell','${esc(g.id)}')" ${canDispose ? '' : 'disabled'}>出售 ${price}◈</button>`);
      actions.push(`<button type="button" class="danger" onclick="unifiedGearDispose('salvage','${esc(g.id)}')" ${canDispose ? '' : 'disabled'}>分解</button>`);
    }

    return `<div class="gear-modal-primary-actions">${actions.join('')}</div>`;
  }

  function gearSkillBlockHTML(g) {
    const sk = skillOfGear(g);
    if (!sk) return '';
    const h = playerHero();
    const extracted = isExtracted(sk.id);
    const unlocked = stageUnlocked('gearSkillSlot');
    const S = globalThis.__EMBERWILD_SKILLS;
    const slots = S?.gearSkillSlots?.(h) || [];
    const cap = globalThis.EmberwildStages?.equipmentSkillSlotCap?.(h) || 1;
    const isSlotted = slots.includes(sk.id);
    const isWorn = !!gearWearer(g.id);
    const kindLabel = ({ active: '主動', proc: '觸發', support: '輔助', passive: '被動' })[sk.type] || sk.type;

    let slotControl = '';
    if (!unlocked) {
      slotControl = lockBadge('gearSkillSlot');
    } else if (!isWorn) {
      slotControl = `<span class="small">穿戴後可裝載至裝備技能格（目前上限 ${cap} 格）</span>`;
    } else {
      slotControl = `<button type="button" class="${isSlotted ? '' : 'primary'}" onclick="unifiedGearAction(()=>toggleGearSkillSlot('${esc(sk.id)}'))">${isSlotted ? '從裝備技能格卸下' : `裝載至裝備技能格（${slots.length}/${cap}）`}</button>`;
    }

    return `<section class="gear-modal-skill-box">
      <div class="gear-modal-skill-box-head">
        <b>怪物專屬技能：${esc(sk.name)}（${esc(kindLabel)}）</b>
        <span class="gear-extract-badge ${extracted ? 'is-extracted' : 'is-unextracted'}">${extracted ? '已萃取至夥伴信物' : '未萃取'}</span>
      </div>
      <p class="small" style="margin:6px 0">${esc(sk.description || '')}</p>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <span class="small">裝備技能格：${slots.length} / ${cap}（Lv.1→1格、Lv.10→2格、Lv.20→3格）</span>
        ${slotControl}
      </div>
    </section>`;
  }

  function enhanceDrawerHTML(g) {
    if (g.unidentified) return '';
    const E = globalThis.__EMBERWILD_ENHANCE;
    if (!E) return '';
    if (!isToken(g) && (g.slot === E.ACCESSORY_SLOT || g.canEnhance === false)) return '';
    const unlocked = stageUnlocked('enhance');
    const plus = g.plus || 0;
    const max = E.max;
    const ready = unlocked && plus < max && (typeof canEnhance === 'function' ? canEnhance(g) : false);
    const statusText = !unlocked ? '未解鎖' : plus >= max ? `已達上限 +${max}` : ready ? `可強化至 +${plus + 1}` : '材料不足';
    const cls = !unlocked ? 'is-locked' : ready ? 'is-ready' : 'is-muted';

    let body = '';
    if (!unlocked) {
      body = `<p class="small">${lockBadge('enhance')}</p>`;
    } else if (plus >= max) {
      body = `<p class="gold">已達 +${max} 強化上限（100% 確定性強化，基礎能力 +${Math.round(E.bonusAt(plus) * 100)}%）。</p>`;
    } else {
      const target = plus + 1;
      const r = E.row(target);
      const costStr = typeof itemCostHTML === 'function' ? itemCostHTML(g) : (typeof upgradeCostText === 'function' ? upgradeCostText(g) : '');
      body = `<p class="small">目標：+${plus} → <b>+${target}</b>（上限 +${max} · 成功率 ${Math.round((r?.rate ?? 1) * 100)}%，無降級損毀）</p>
        <p class="small">消耗：${costStr}</p>
        <div><button type="button" class="${ready ? 'primary' : ''}" onclick="unifiedGearAction(()=>enhance('${esc(g.id)}'))" ${ready ? '' : 'disabled'}>強化至 +${target}</button></div>`;
    }

    return `<details class="gear-op-drawer ${cls}" data-gear-drawer="enhance" ${ready ? 'open' : ''}>
      <summary><span>裝備強化（+${plus} / +${max}）</span><span class="gear-op-status">${esc(statusText)}</span></summary>
      <div class="gear-op-body">${body}</div>
    </details>`;
  }

  function reforgeDrawerHTML(g) {
    if (g.unidentified || isToken(g)) return '';
    const unlocked = stageUnlocked('reforge');
    const key = typeof affixDraftKey === 'function' ? affixDraftKey(g) : ('shared:' + g.id);
    const draft = typeof inlineAffixDrafts !== 'undefined' ? inlineAffixDrafts.get(key) : null;
    const cost = typeof rerollCostFor === 'function' ? rerollCostFor(g) : { gold: 0, dust: 0 };
    const h = playerHero();
    const canAfford = (h?.gold || 0) >= (cost.gold || 0) && (h?.dust || 0) >= (cost.dust || 0);
    const ready = unlocked && (!!draft || canAfford);
    const statusText = !unlocked ? '未解鎖' : draft ? '有待確認結果' : canAfford ? '可洗鍊' : '材料不足';
    const cls = !unlocked ? 'is-locked' : ready ? 'is-ready' : 'is-muted';

    const curAffix = Array.isArray(g.affix) && g.affix[0] ? g.affix[0] : null;
    const curLabel = curAffix ? `[${AFFIX_RANK[curAffix.rank ?? 0] || '普通'}] ${affixLabel(curAffix, g)}` : '無附加能力';

    let body = '';
    if (!unlocked) {
      body = `<p class="small">${lockBadge('reforge')}</p>`;
    } else {
      body = `<p class="small">目前單條附加能力：<b>${esc(curLabel)}</b></p>`;
      if (draft && draft[0]) {
        const nextLabel = `[${AFFIX_RANK[draft[0].rank ?? 0] || '普通'}] ${affixLabel(draft[0], g)}`;
        body += `<div class="gear-modal-reforge-compare">
          <div>新洗鍊能力：<b>${esc(nextLabel)}</b></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="primary" onclick="unifiedGearAction(()=>resolveInlineAffix('${esc(g.id)}',true))">採用新能力</button>
            <button type="button" onclick="unifiedGearAction(()=>resolveInlineAffix('${esc(g.id)}',false))">保留原能力</button>
          </div>
        </div>`;
      } else {
        body += `<p class="small">每次洗鍊消耗：金幣 ${cost.gold.toLocaleString()} ◈ ＋ 粉塵 ${cost.dust.toLocaleString()}（持有：金幣 ${(h?.gold || 0).toLocaleString()}、粉塵 ${(h?.dust || 0).toLocaleString()}）</p>
          <div><button type="button" class="${canAfford ? 'primary' : ''}" onclick="unifiedGearAction(()=>reroll('${esc(g.id)}'))" ${canAfford ? '' : 'disabled'}>單條洗鍊</button></div>`;
      }
    }

    return `<details class="gear-op-drawer ${cls}" data-gear-drawer="reforge" ${draft ? 'open' : ''}>
      <summary><span>單條屬性洗鍊</span><span class="gear-op-status">${esc(statusText)}</span></summary>
      <div class="gear-op-body">${body}</div>
    </details>`;
  }

  function socketDrawerHTML(g) {
    if (g.unidentified || isToken(g)) return '';
    const sock = g.skillSockets;
    if (!sock || !sock.count) return '';
    const unlocked = stageUnlocked('socket');
    const h = playerHero();
    const ownedGems = GEMS.map((gem, idx) => ({ gem, idx, count: h?.gems?.[idx] || 0 })).filter(x => x.count > 0);
    const filledCount = (sock.gems || []).filter(x => x !== null && x !== undefined).length;
    const ready = unlocked && (ownedGems.length > 0 || filledCount > 0);
    const statusText = !unlocked ? '未解鎖' : ownedGems.length > 0 ? `${filledCount}/${sock.count} 孔 · 有可用寶石` : filledCount > 0 ? `${filledCount}/${sock.count} 孔` : '尚未持有寶石';
    const cls = !unlocked ? 'is-locked' : ready ? 'is-ready' : 'is-muted';

    let body = '';
    if (!unlocked) {
      body = `<p class="small">${lockBadge('socket')}</p>`;
    } else {
      if (activeSocketIndex < 0 || activeSocketIndex >= sock.count) activeSocketIndex = 0;
      const currentGemId = sock.gems[activeSocketIndex];
      const slotBtns = sock.gems.map((gemId, n) => {
        const label = gemId === null || gemId === undefined ? '空孔' : (GEMS[gemId]?.name || '寶石');
        return `<button type="button" class="${activeSocketIndex === n ? 'primary' : ''}" onclick="unifiedGearSelectSocket(${n})">第 ${n + 1} 孔：${esc(label)}</button>`;
      }).join('');
      const gemChoices = ownedGems.map(({ gem, idx, count }) =>
        `<button type="button" onclick="unifiedGearAction(()=>socketEquipmentGem('${esc(g.id)}',${activeSocketIndex},${idx}))" ${currentGemId === idx ? 'disabled' : ''}>${esc(gem.name)} ×${count}</button>`
      ).join('') || '<span class="small">目前背包沒有可鑲嵌的寶石。</span>';
      const removeBtn = currentGemId !== null && currentGemId !== undefined
        ? `<button type="button" onclick="unifiedGearAction(()=>socketEquipmentGem('${esc(g.id)}',${activeSocketIndex},-1))">免費拆除第 ${activeSocketIndex + 1} 孔寶石</button>`
        : '';
      body = `<div class="gear-modal-socket-row">${slotBtns}</div>
        <div class="gear-modal-socket-row">${gemChoices}</div>
        ${removeBtn ? `<div>${removeBtn}</div>` : ''}`;
    }

    return `<details class="gear-op-drawer ${cls}" data-gear-drawer="socket" ${ready && ownedGems.length > 0 && filledCount < sock.count ? 'open' : ''}>
      <summary><span>寶石鑲嵌（${filledCount} / ${sock.count}）</span><span class="gear-op-status">${esc(statusText)}</span></summary>
      <div class="gear-op-body">${body}</div>
    </details>`;
  }

  function extractDrawerHTML(g) {
    if (g.unidentified) return '';
    const token = isToken(g);
    const sk = skillOfGear(g);
    if (!token && !sk) return '';

    const unlocked = stageUnlocked('tokenExtraction');
    const bag = party?.sharedGear?.items || state?.bag || [];
    const tokens = bag.filter(isToken);
    const skillGears = bag.filter(item => !!skillOfGear(item));
    const hasPartnerItem = token ? skillGears.length > 0 : tokens.length > 0;
    const ready = unlocked && hasPartnerItem;
    const statusText = !unlocked ? '未解鎖' : ready ? '可跨職業萃取' : (token ? '無技能裝備' : '尚未持有夥伴信物');
    const cls = !unlocked ? 'is-locked' : ready ? 'is-ready' : 'is-muted';

    let body = '';
    if (!unlocked) {
      body = `<p class="small">${lockBadge('tokenExtraction')}</p>`;
    } else if (token) {
      const cur = g.extractedSkillId && globalThis.__EMBERWILD_SKILLS?.byId?.(g.extractedSkillId);
      body = `<p class="small">夥伴信物固定 1 格跨職業萃取技能：${cur ? `<b>${esc(cur.name)}</b>` : '尚未萃取'}</p>` +
        (skillGears.length
          ? skillGears.map(item => {
              const isk = skillOfGear(item);
              return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 0;border-top:1px solid rgba(255,255,255,0.06)">
                <span><b>${esc(equipmentDisplayName(item))}</b> · ${esc(isk.name)}</span>
                <button type="button" onclick="unifiedGearExtract('${esc(item.id)}','${esc(g.id)}')">萃入此信物</button>
              </div>`;
            }).join('')
          : '<p class="small">目前背包沒有附帶技能的怪物專屬裝備。</p>');
    } else {
      body = `<p class="small">將「<b>${esc(sk.name)}</b>」永久萃取至任一夥伴信物（跨職業無限制；原裝備將消耗）。</p>` +
        (tokens.length
          ? tokens.map(t => {
              const cur = t.extractedSkillId && globalThis.__EMBERWILD_SKILLS?.byId?.(t.extractedSkillId);
              const wearer = gearWearer(t.id);
              return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 0;border-top:1px solid rgba(255,255,255,0.06)">
                <span><b>${esc(equipmentDisplayName(t))}</b>${wearer ? `（${esc(characterName(wearer))}穿戴）` : ''} · ${cur ? `目前：${esc(cur.name)}` : '空槽'}</span>
                <button type="button" class="primary" onclick="unifiedGearExtract('${esc(g.id)}','${esc(t.id)}')">萃取給此信物</button>
              </div>`;
            }).join('')
          : '<p class="small">尚未持有夥伴信物，招募或獲得信物後即可在此萃取。</p>');
    }

    return `<details class="gear-op-drawer ${cls}" data-gear-drawer="extract">
      <summary><span>夥伴信物萃取（跨職業）</span><span class="gear-op-status">${esc(statusText)}</span></summary>
      <div class="gear-op-body">${body}</div>
    </details>`;
  }

  function buildModalHTML(g) {
    const token = isToken(g);
    const wearer = gearWearer(g.id);
    const unique = isUnique(g);
    const sk = skillOfGear(g);
    const extracted = sk ? isExtracted(sk.id) : false;
    const summaryHTML = g.unidentified
      ? '<p class="small">尚未鑑定，鑑定後可檢視完整屬性、附加能力與專屬技能。</p>'
      : (token
        ? (globalThis.__EMBERWILD_TOKEN_INVENTORY?.detail?.(g) || `<p class="small">${esc(equipmentDisplayName(g))}</p>`)
        : `<p class="equipment-total-summary">${globalThis.equipmentTotalSummaryHTML?.(g) || ''}</p>${globalThis.equipmentAttributeDetailsHTML?.(g) || ''}`);

    const iconHTML = g.unidentified
      ? ''
      : (globalThis.__EMBERWILD_ITEM_PRESENTATION?.icon?.(
          token ? 'token' : 'equipment',
          token ? g.tokenId : (globalThis.__EMBERWILD_GEAR_CATALOGUE_KEY?.(g)?.key || ''),
          g
        ) || '');

    return `<div class="gear-modal-head">
        <div class="gear-modal-title-group">
          ${iconHTML ? `<span style="flex:0 0 auto">${iconHTML}</span>` : ''}
          <div>
            <h2>${g.unidentified ? '未鑑定裝備' : equipmentNameHTML(g)}</h2>
            <div class="gear-modal-meta">
              <span>${token ? '夥伴信物' : `${esc(gearWearableJobsText(g))} · 裝等 ${gearRequiredLevel(g)}`}</span>
              ${wearer ? `<span class="gold">· ${esc(characterName(wearer))}穿戴中</span>` : ''}
              ${g.locked ? '<span>· 已鎖定</span>' : ''}
            </div>
          </div>
        </div>
        <button type="button" onclick="closeModal()" aria-label="關閉裝備視窗">關閉</button>
      </div>
      ${unique || sk ? `<div class="gear-modal-badges">
        <span class="gear-unique-badge">怪物專屬裝備（預設保護）</span>
        ${sk ? `<span class="gear-extract-badge ${extracted ? 'is-extracted' : 'is-unextracted'}">${extracted ? '已萃取至夥伴信物' : '未萃取'}</span>` : ''}
      </div>` : ''}
      ${primaryActionsHTML(g)}
      ${gearSkillBlockHTML(g)}
      <section class="gear-modal-section">
        <h3>裝備屬性與能力</h3>
        ${summaryHTML}
      </section>
      ${[
        { html: enhanceDrawerHTML(g), locked: !stageUnlocked('enhance') },
        { html: reforgeDrawerHTML(g), locked: !stageUnlocked('reforge') },
        { html: socketDrawerHTML(g), locked: !stageUnlocked('socket') },
        { html: extractDrawerHTML(g), locked: !stageUnlocked('tokenExtraction') }
      ].filter(d => d.html).sort((a, b) => Number(a.locked) - Number(b.locked)).map(d => d.html).join('')}`;
  }

  function refreshModal() {
    if (!isModalOpen() || !activeGearId) return;
    const g = findGear(activeGearId);
    if (!g) {
      closeModal();
      return;
    }
    const modal = $('modal');
    const openDrawers = new Set([...modal.querySelectorAll('details[data-gear-drawer][open]')].map(d => d.dataset.gearDrawer));
    const scrollTop = modal.scrollTop;
    const html = buildModalHTML(g);
    if (html === lastRenderedHTML) return;
    modal.innerHTML = html;
    lastRenderedHTML = html;
    for (const d of modal.querySelectorAll('details[data-gear-drawer]')) {
      if (openDrawers.has(d.dataset.gearDrawer)) d.open = true;
    }
    modal.scrollTop = scrollTop;
  }

  globalThis.openUnifiedGearModal = function (gearId) {
    const g = findGear(gearId);
    if (!g) return false;
    activeGearId = g.id;
    activeSocketIndex = 0;
    lastRenderedHTML = '';
    const modal = $('modal');
    modal.dataset.view = 'unified-gear';
    modal.classList.remove('utility-dialog', 'battle-stats-modal');
    modal.classList.add('gear-unified-dialog');
    modal.setAttribute('aria-label', equipmentDisplayName(g) + ' 詳情與操作');
    if (!modal.open) modal.showModal();
    refreshModal();
    return true;
  };

  globalThis.unifiedGearSelectSocket = function (idx) {
    activeSocketIndex = Number(idx) || 0;
    lastRenderedHTML = '';
    refreshModal();
  };

  globalThis.unifiedGearAction = function (fn) {
    try { fn(); } catch (e) { console.warn(e); }
    lastRenderedHTML = '';
    refreshModal();
  };

  globalThis.unifiedGearWear = function (gearId) {
    const h = playerHero();
    if (!h) return;
    const g = findGear(gearId);
    if (!g) return;
    const positions = gearEquipPositions(g);
    const hasEmpty = positions.some(p => !h.equipped[p]);
    if (hasEmpty) {
      equipSharedGear(gearId, memberKey(h));
      lastRenderedHTML = '';
      refreshModal();
    } else {
      closeModal();
      previewEquip(gearId, memberKey(h));
    }
  };

  globalThis.unifiedGearDispose = function (kind, gearId) {
    const g = findGear(gearId);
    if (!g) return;
    closeModal();
    if (kind === 'sell') sellGear(gearId);
    else salvage(gearId);
  };

  globalThis.unifiedGearExtract = function (gearId, tokenId) {
    if (!stageUnlocked('tokenExtraction')) {
      toast(globalThis.EmberwildStages?.requirementText?.('tokenExtraction') || '尚未解鎖信物萃取');
      return false;
    }
    const ok = extractSkillToToken(gearId, tokenId);
    if (ok && findGear(activeGearId)) {
      lastRenderedHTML = '';
      refreshModal();
    }
    return ok;
  };

  // Override showWornEquipmentDetail so clicking worn gear opens the unified contextual gear modal!
  globalThis.showWornEquipmentDetail = function (id) {
    const g = findGear(id);
    if (!g) return false;
    return openUnifiedGearModal(id);
  };

  // Enhance inventoryGearDetail to show extracted-to-token badge & open unified modal button (replacing separate workshop jump).
  if (typeof globalThis.inventoryGearDetail === 'function') {
    const baseInvDetail = globalThis.inventoryGearDetail;
    globalThis.inventoryGearDetail = function (g) {
      let html = baseInvDetail(g);
      if (!g || g.unidentified) return html;
      const sk = skillOfGear(g);
      if (sk) {
        const extracted = isExtracted(sk.id);
        const badge = `<p style="margin:6px 0"><span class="gear-extract-badge ${extracted ? 'is-extracted' : 'is-unextracted'}">${extracted ? '已萃取至夥伴信物' : '未萃取'}</span></p>`;
        html = html.replace(/(<div class="inventory-detail-heading">[\s\S]*?<\/div>)/, '$1' + badge);
      }
      if (!html.includes('openUnifiedGearModal')) {
        const modalBtn = `<button type="button" class="primary" onclick="openUnifiedGearModal('${esc(g.id)}')">裝備改造</button>`;
        if (html.includes('moveToWorkshop(')) {
          html = html.replace(/<button[^>]*onclick="moveToWorkshop\([^)]*\)"[^>]*>[\s\S]*?<\/button>/, modalBtn);
        } else {
          html += `<div class="actions" style="margin-top:8px">${modalBtn}</div>`;
        }
      }
      return html;
    };
  }

  const baseCloseModal = closeModal;
  closeModal = function (...args) {
    const modal = $('modal');
    if (modal?.dataset?.view === 'unified-gear') {
      delete modal.dataset.view;
      modal.classList.remove('gear-unified-dialog');
      activeGearId = null;
      lastRenderedHTML = '';
    }
    return baseCloseModal(...args);
  };

  const baseAfter = globalThis.__EMBERWILD_AFTER_RENDER;
  globalThis.__EMBERWILD_AFTER_RENDER = function (...args) {
    baseAfter?.(...args);
    if (isModalOpen()) refreshModal();
  };

  globalThis.EmberwildGearModal = Object.freeze({
    open: globalThis.openUnifiedGearModal,
    isOpen: isModalOpen,
    refresh: refreshModal
  });
})();
