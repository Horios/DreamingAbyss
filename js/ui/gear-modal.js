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
        actions.push(`<button type="button" onclick="unifiedGearAction(()=>unequipCompanionToken(${keyArg(wearer)}))">從 ${esc(characterName(wearer))} 卸下</button>`);
      } else if (companions.length) {
        const firstComp = companions[0];
        actions.push(`<button type="button" class="primary" onclick="unifiedGearAction(()=>equipCompanionToken('${esc(g.id)}',${keyArg(firstComp)}))">穿戴給 ${esc(characterName(firstComp))}</button>`);
      }
    } else {
      if (wearer) {
        actions.push(`<button type="button" onclick="unifiedGearAction(()=>unequipSharedGear('${esc(g.id)}'))">卸下裝備</button>`);
      } else if (eligibleWearers(g).includes(h)) {
        actions.push(`<button type="button" class="primary" onclick="unifiedGearWear('${esc(g.id)}')">穿戴</button>`);
      }
      if (g.canEnhance !== false && typeof globalThis.openEnhanceWindow === 'function') {
        actions.push(`<button type="button" onclick="unifiedGearEnhance('${esc(g.id)}')" title="開啟強化工坊並直接指定此裝備為強化目標">放入強化工坊</button>`);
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
        ${extracted ? '' : '<span class="gear-extract-badge is-unextracted">未萃取</span>'}
      </div>
      <p class="small" style="margin:6px 0">${esc(sk.description || '')}</p>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <span class="small">裝備技能格：${slots.length} / ${cap}（Lv.1→1格、Lv.10→2格、Lv.20→3格）</span>
        ${slotControl}
      </div>
    </section>`;
  }

  // The enhancement window's 光輝碎塊 checkbox: the next 洗鍊 keeps the affix rarity (see reroll in core-game.js).
  function radiantShardHTML(curAffix) {
    const n = globalThis.radiantShardCount?.() || 0, on = !!globalThis.rerollKeepsRank?.() && n > 0;
    const rank = curAffix ? (AFFIX_RANK[curAffix.rank ?? 0] || '普通') : '';
    return `<label class="reforge-radiant"><input type="checkbox" ${on ? 'checked' : ''} ${n > 0 && curAffix ? '' : 'disabled'} onchange="setRerollKeepRank(this.checked)">使用光輝碎塊（持有 ${n}）：下次洗鍊稀有度不低於目前${rank ? '的「' + esc(rank) + '」' : ''}</label>`;
  }
  function reforgeDrawerHTML(g, bare) {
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
      body = `<p class="small">目前附加能力：<b>${esc(curLabel)}</b></p>`;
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
          ${bare ? radiantShardHTML(curAffix) : ''}
          <div><button type="button" class="${canAfford ? 'primary' : ''}" onclick="unifiedGearAction(()=>reroll('${esc(g.id)}'))" ${canAfford ? '' : 'disabled'}>洗鍊</button></div>`;
      }
    }

    if (bare) return body;
    return `<details class="gear-op-drawer ${cls}" data-gear-drawer="reforge" ${draft ? 'open' : ''}>
      <summary><span>洗鍊</span><span class="gear-op-status">${esc(statusText)}</span></summary>
      <div class="gear-op-body">${body}</div>
    </details>`;
  }

  function socketDrawerHTML(g, bare) {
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
        ? `<button type="button" onclick="unifiedGearAction(()=>socketEquipmentGem('${esc(g.id)}',${activeSocketIndex},-1))">拆除第 ${activeSocketIndex + 1} 孔寶石</button>`
        : '';
      body = `<div class="gear-modal-socket-row">${slotBtns}</div>
        <div class="gear-modal-socket-row">${gemChoices}</div>
        ${removeBtn ? `<div>${removeBtn}</div>` : ''}`;
    }

    if (bare) return body;
    return `<details class="gear-op-drawer ${cls}" data-gear-drawer="socket" ${ready && ownedGems.length > 0 && filledCount < sock.count ? 'open' : ''}>
      <summary><span>寶石鑲嵌（${filledCount} / ${sock.count}）</span><span class="gear-op-status">${esc(statusText)}</span></summary>
      <div class="gear-op-body">${body}</div>
    </details>`;
  }

  function extractDrawerHTML(g, bare) {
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
          : '<p class="small">尚未持有夥伴信物，取得信物後可在此萃取。</p>');
    }

    if (bare) return body;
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
        // 上方的專屬技能區已說明技能，這裡只列屬性來源。
        : `<p class="equipment-total-summary">${equipmentTotalSummaryHTML(g)}</p>${equipmentAttributeDetailsHTML(g, { skill: false })}`);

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
            <h2>${g.unidentified ? '未鑑定裝備' : (globalThis.equipmentPlainNameHTML || equipmentNameHTML)(g)}</h2>
            <div class="gear-modal-meta">
              <span>${token ? '夥伴信物' : `${g.unidentified ? '' : `<b class="effect-quality-${gearTierKey(g)}">${esc(gearTierName(g))}</b> · `}${esc(gearWearableJobsText(g))} · 裝等 ${gearRequiredLevel(g)}`}</span>
              ${wearer ? `<span class="gold">· ${esc(characterName(wearer))}穿戴中</span>` : ''}
              ${g.locked ? '<span>· 已鎖定</span>' : ''}
            </div>
          </div>
        </div>
        <button type="button" onclick="closeModal()" aria-label="關閉裝備視窗">關閉</button>
      </div>
      ${unique || sk ? `<div class="gear-modal-badges">
        <span class="gear-unique-badge">怪物專屬裝備（預設保護）</span>
        ${sk && !extracted ? `<span class="gear-extract-badge ${extracted ? 'is-extracted' : 'is-unextracted'}">未萃取</span>` : ''}
      </div>` : ''}
      ${isToken(g) ? '' : primaryActionsHTML(g)}
      ${gearSkillBlockHTML(g)}
      <section class="gear-modal-section">
        <h3>裝備屬性與能力</h3>
        ${summaryHTML}
      </section>
      ${/* The details window has no enhancement actions; 強化、洗鍊、鑲嵌、萃取 are done in the enhancement window. */''}`;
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

  // The enhancement window shows these bodies as its own tabs.
  globalThis.__EMBERWILD_GEAR_OPS = { reforge: g => reforgeDrawerHTML(g, true), socket: g => socketDrawerHTML(g, true), extract: g => extractDrawerHTML(g, true) };

  globalThis.unifiedGearSelectSocket = function (idx) {
    activeSocketIndex = Number(idx) || 0;
    globalThis.enhanceWindowRefresh?.();
    lastRenderedHTML = '';
    refreshModal();
  };

  globalThis.unifiedGearAction = function (fn) {
    try { fn(); } catch (e) { console.warn(e); }
    lastRenderedHTML = '';
    refreshModal();
    globalThis.enhanceWindowRefresh?.();
  };

  globalThis.unifiedGearEnhance = function (gearId) {
    const g = findGear(gearId);
    if (!g || g.unidentified || typeof globalThis.openEnhanceWindow !== 'function') return false;
    closeModal();
    return globalThis.openEnhanceWindow(g.id, 'enhance');
  };

  globalThis.unifiedGearWear = function (gearId) {
    const h = playerHero();
    if (!h) return false;
    const g = findGear(gearId);
    if (!g || !eligibleWearers(g).includes(h)) return false;
    if (inlineAffixDrafts.has(affixDraftKey(g))) {
      toast('此裝備有待確認詞綴，請先完成洗鍊');
      return false;
    }
    const key = memberKey(h);
    const positions = gearEquipPositions(g);
    while (h.equipped.length < 5) h.equipped.push(null);
    const emptyPos = positions.find(p => !h.equipped[p]);
    if (g.slot === 3 && emptyPos === undefined && positions.length > 1 && positions.every(p => h.equipped[p] && h.equipped[p] !== g.id)) {
      closeModal();
      const modal = $('modal');
      modal.innerHTML = `<h2>${esc(characterName(h))} · 選擇飾品欄位</h2><p>兩個飾品欄位都已裝備物品，請選擇要直接替換哪一格。</p><div class="actions">${positions.map(p => {
        const current = h.bag.find(x => x.id === h.equipped[p]);
        return `<button type="button" class="primary" onclick="confirmEquipComparison('${esc(g.id)}',${keyLiteral(key)},${p})">替換 ${esc(EQUIP_POSITION_NAMES[p])}${current ? ' · ' + esc(equipmentDisplayName(current)) : ''}</button>`;
      }).join('')}<button type="button" onclick="closeModal()">取消</button></div>`;
      if (!modal.open) modal.showModal();
      return true;
    }
    const target = emptyPos !== undefined ? emptyPos : positions[0];
    closeModal();
    equipSharedGear(g.id, key, target);
    if (gearWearer(g.id) === h) toast(`已穿戴 ${equipmentDisplayName(g)}`);
    return true;
  };

  globalThis.unifiedGearDispose = function (kind, gearId) {
    const g = findGear(gearId);
    if (!g) return;
    const plans = globalThis.gearReferenceNames?.(g.id) || [];
    // The item's window stays open under the question, so 取消 returns to it.
    if (globalThis.EmberwildGearInventory?.needsDisposeConfirm({ rank: gearQualityRank(g), plus: g.plus }) || g.boss !== undefined || plans.length) return confirmDispose(kind, g, plans);
    closeModal();
    if (kind === 'sell') sellGear(gearId);
    else salvage(gearId);
  };
  // Everything is asked once here, so the shared disposal does not ask again for BOSS gear or gear in other team plans.
  function confirmDispose(kind, g, plans) {
    const verb = kind === 'sell' ? '出售' : '分解';
    return confirmDialog(`<p>${gearTierName(g)} · <b class="effect-quality-${gearTierKey(g)}">${esc(equipmentDisplayName(g))}</b></p><p>${esc(globalThis.gearDisposeQuote(g, kind).text)}</p>${plans.length ? `<p>使用中的隊伍方案：${esc(plans.join('、'))}。${verb}後欄位會清空且不自動補裝。</p>` : ''}<p class="small">${verb}後無法復原。</p>`, () => {
      closeModal();
      globalThis.__EMBERWILD_DISPOSE_GEAR([g.id], kind, true, { reviewed: true, referencesReviewed: true });
    }, { title: `確認${verb}`, ok: `確認${verb}`, html: true });
  }

  globalThis.unifiedGearExtract = function (gearId, tokenId) {
    if (!stageUnlocked('tokenExtraction')) {
      toast(globalThis.EmberwildStages?.requirementText?.('tokenExtraction') || '尚未解鎖信物萃取');
      return false;
    }
    const ok = extractSkillToToken(gearId, tokenId, () => unifiedGearExtract(gearId, tokenId));
    if (ok) globalThis.enhanceWindowExtracted?.(gearId, tokenId);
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

  // 背包的裝備詳情。戰鬥中的隊伍正在使用時不可販售或分解；其他隊伍方案的引用可在確認後清空。
  globalThis.inventoryGearDetail = function (g) {
    if (!g) return '<div class="inventory-detail-empty"><b>沒有可顯示的裝備</b><p class="small">調整左側篩選條件後選擇裝備。</p></div>';
    const wearer = gearWearer(g.id), draft = inlineAffixDrafts.has(affixDraftKey(g)), locked = !!g.locked, sk = skillOfGear(g);
    const use = __EMBERWILD_TEAM_EQUIPMENT.usage(g), blocked = locked || draft || !!wearer && use.inCombat;
    const cannotSell = blocked || use.inCombat && globalThis.__EMBERWILD_CAN_SELL_GEAR(g) === false;
    return `<div class="inventory-detail-pane"><div class="inventory-detail-heading"><div><h2>${equipmentNameHTML(g)}</h2></div>` +
      (sk && !isExtracted(sk.id) ? '<p style="margin:6px 0"><span class="gear-extract-badge is-unextracted">未萃取</span></p>' : '') +
      `<span class="tag inventory-quality-tag item-quality-${gearTierKey(g)}"><span class="effect-quality-${gearTierKey(g)}">${qualityTag(g)}${locked ? ' · 已鎖定' : ''}</span></span></div>` +
      `<div class="inventory-detail-meta">${gearWearableJobsText(g)} · ${CLASS_GEAR[g.job][g.slot]} · LV ${gearRequiredLevel(g)}${wearer ? ' · 目前由 ' + esc(characterName(wearer)) + ' 穿戴' : ''}</div>` +
      `<section class="inventory-detail-section"><h3>裝備能力</h3><p class="inventory-detail-stats equipment-total-summary">${equipmentTotalSummaryHTML(g)}</p>${equipmentAttributeDetailsHTML(g)}</section>` +
      `<section class="inventory-detail-section"><div class="actions inventory-detail-actions"><button type="button" onclick="openInventoryWear('${g.id}')">穿戴</button><button onclick="toggleGearLock('${g.id}')">${locked ? '解除鎖定' : '鎖定'}</button><button onclick="sellGear('${g.id}')" ${cannotSell ? 'disabled' : ''}>販賣 ${equipmentSellPrice(g)} 金幣</button><button class="danger" onclick="salvage('${g.id}')" ${blocked ? 'disabled' : ''}>分解</button></div>` +
      `${draft ? '<p class="inventory-detail-forge-note">這件裝備有待確認的洗鍊結果，請在裝備詳情視窗處理。</p>' : ''}</section></div>` +
      (use.inCombat ? '<p class="small">目前戰鬥隊伍正在使用此裝備，戰鬥／遭遇結束前不可販售或分解；強化與洗鍊可進行，但能力從下一場戰鬥開始生效。</p>'
        : use.plans.length ? `<p class="small">此裝備正在其他隊伍或目前未出戰的配置中使用：${use.plans.map(p => esc(p.name)).join('、')} · 販售或分解前會再次確認，確認後清空所有引用。</p>` : '') +
      `<div class="actions" style="margin-top:8px"><button type="button" class="primary" onclick="openUnifiedGearModal('${esc(g.id)}')">裝備改造</button></div>`;
  };

  EmberwildSteps.wrap('closeModal','gear-modal',baseCloseModal=>function (...args) {
    const modal = $('modal');
    if (modal?.dataset?.view === 'unified-gear') {
      delete modal.dataset.view;
      modal.classList.remove('gear-unified-dialog');
      activeGearId = null;
      lastRenderedHTML = '';
    }
    return baseCloseModal(...args);
  });

  EmberwildSteps.wrap('__EMBERWILD_AFTER_RENDER','gear-modal',baseAfter=>function (...args) {
    baseAfter(...args);
    if (isModalOpen()) refreshModal();
  });
})();
