
(()=>{
  // v0.277: the equipment workshop page (裝備工坊) was removed. Enhancing, rerolling, socketing and token extraction all
  // happen in the unified gear window (gear-modal.js); the old entry points open that window instead.
  // Gear details as text (used by the gear window and the item hover card).
  inventoryGearDetail=function(g){
    if(!g)return `<div class="inventory-detail-empty"><b>沒有可顯示的裝備</b><p class="small">調整左側篩選條件後選擇裝備。</p></div>`;
    const wearer=gearWearer(g.id),worn=!!wearer,draft=inlineAffixDrafts.has(affixDraftKey(g)),locked=!!g.locked;
    const manageActions=`<button type="button" onclick="openInventoryWear('${g.id}')">穿戴</button><button onclick="toggleGearLock('${g.id}')">${locked?'解除鎖定':'鎖定'}</button><button onclick="sellGear('${g.id}')" ${worn||draft||locked||globalThis.__EMBERWILD_CAN_SELL_GEAR?.(g)===false?'disabled':''}>販賣 ${equipmentSellPrice(g)} 金幣</button><button class="danger" onclick="salvage('${g.id}')" ${worn||draft||locked?'disabled':''}>分解</button>`;
    return `<div class="inventory-detail-pane"><div class="inventory-detail-heading"><div><h2>${equipmentNameHTML(g)}</h2></div><span class="tag inventory-quality-tag item-quality-${gearQualityRank(g)}"><span class="effect-quality-${gearQualityRank(g)}">${qualityTag(g)}${locked?' · 已鎖定':''}</span></span></div><div class="inventory-detail-meta">${gearWearableJobsText(g)} · ${CLASS_GEAR[g.job][g.slot]} · LV ${gearRequiredLevel(g)}${worn?' · 目前由 '+esc(characterName(wearer))+' 穿戴':''}</div><section class="inventory-detail-section"><h3>裝備能力</h3><p class="inventory-detail-stats equipment-total-summary">${globalThis.equipmentTotalSummaryHTML(g)}</p>${globalThis.equipmentAttributeDetailsHTML(g)}</section><section class="inventory-detail-section"><div class="actions inventory-detail-actions">${manageActions}</div>${draft?'<p class="inventory-detail-forge-note">這件裝備有待確認的洗鍊結果，請在裝備詳情視窗處理。</p>':''}</section></div>`;
  };
  const openGearWindow=id=>{if(!findGear(id))return false;if(typeof globalThis.openUnifiedGearModal==='function')return globalThis.openUnifiedGearModal(id);return false;};
  globalThis.moveToWorkshop=openGearWindow;
  openForge=openGearWindow;
  chooseForge=openGearWindow;
  // Any old link to the workshop page lands on the backpack.
  const tabBase=setTab;setTab=function(id,...rest){return tabBase.call(this,id==='forge'?'equipment':id,...rest);};
})();
