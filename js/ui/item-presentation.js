/* Shared SVG item slots. Backpack details use their existing panel/dialog;
   references stay passive and shops expose purchase actions inline. */
(()=>{
  let selection=null,hovered=null;
  const attr=value=>esc(String(value??''));
  const displayStorageKey='emberwild-item-display';
  const displayModes=[
    {id:'icon-name',name:'圖示＋名稱',description:'左側顯示圖示，右側顯示完整名稱。'},
    {id:'name',name:'僅顯示名稱',description:'隱藏道具圖示，使用純文字條列。'}
  ];
  const validDisplayMode=id=>displayModes.some(mode=>mode.id===id);
  let displayMode='icon-name';
  try{const saved=localStorage.getItem(displayStorageKey);if(validDisplayMode(saved))displayMode=saved;}catch{}
  document.documentElement.dataset.itemDisplay=displayMode;
  function refreshDisplayChoices(){
    document.querySelectorAll('[data-item-display-choice]').forEach(button=>{
      const active=button.dataset.itemDisplayChoice===displayMode;
      button.setAttribute('aria-pressed',String(active));
      const state=button.querySelector('.item-display-choice-state');if(state)state.textContent=active?'使用中':'選擇方式';
    });
  }
  globalThis.setItemDisplayMode=function(id){
    if(!validDisplayMode(id))return false;
    displayMode=id;document.documentElement.dataset.itemDisplay=id;refreshDisplayChoices();
    try{localStorage.setItem(displayStorageKey,id);}catch{globalThis.toast?.('顯示方式已套用，但瀏覽器無法保存，下次開啟需重新選擇。');}
    return true;
  };
  globalThis.itemDisplayOptionsView=function(){
    return `<section class="panel item-display-options"><h2>道具顯示</h2><p class="small">套用於商店、信箱、強化與製作等道具清單。背包固定使用圖示格子。</p><div class="item-display-choices" role="group" aria-label="道具顯示方式">${displayModes.map(mode=>`<button type="button" class="item-display-choice" data-item-display-choice="${mode.id}" aria-pressed="${displayMode===mode.id}" onclick="setItemDisplayMode('${mode.id}')"><strong>${mode.name}</strong><span>${mode.description}</span><span class="item-display-choice-state">${displayMode===mode.id?'使用中':'選擇方式'}</span></button>`).join('')}</div></section>`;
  };
  addEventListener('storage',event=>{
    if(event.key!==displayStorageKey&&event.key!==null)return;
    displayMode=validDisplayMode(event.newValue)?event.newValue:'icon-name';
    document.documentElement.dataset.itemDisplay=displayMode;refreshDisplayChoices();
  });
  const fallback='<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m3 7 9-4 9 4v10l-9 4-9-4Zm0 0 9 4 9-4M12 11v10"/></svg>';
  function gearIdentity(g){return globalThis.__EMBERWILD_GEAR_CATALOGUE_KEY?.(g)||(globalThis.EmberwildTokens?.isToken(g)?{kind:'token',key:g.tokenId}:{kind:'equipment',key:g.boss!==undefined?'boss:'+(GAMEPLAY_SETTINGS?.maps?.catalog?.[g.region]?.id??g.region)+':'+(CLASSES[g.job]?.id??g.job):(EmberwildDropRework.formKey(typeof equipmentFormGroup==='function'?equipmentFormGroup(g):(g.formJob??g.job),g.slot,g.form||0)||'form:'+(g.formJob??g.job)+':'+g.slot+':'+(g.form||0))});}
  function definition(kind,key){
    if(kind==='item')return globalThis.__EMBERWILD_INVENTORY_STOCK?.item(key);
    if(kind==='token')return exportableBalance().companionTokens?.catalog?.find(t=>t.id===key);
    return null;
  }
  // Items kept outside the shared stock (for example region vouchers) register name, icon, text and actions here.
  const virtualItem=(kind,key)=>kind==='item'&&typeof key==='string'&&globalThis.__EMBERWILD_VIRTUAL_ITEM?.(key)||null;
  const mailIdentity=a=>a.gear?gearIdentity(a.gear):a.type==='companionTicket'?{kind:'item',key:'companion-ticket-'+a.companionId}:globalThis.__EMBERWILD_VIRTUAL_MAIL_KEY?.(a)?{kind:'item',key:globalThis.__EMBERWILD_VIRTUAL_MAIL_KEY(a)}:{kind:a.kind,key:a.key};
  function rawName(kind,key){
    const virtual=virtualItem(kind,key);if(virtual)return virtual.name;
    if(kind==='gem')return GEMS[gemIndex(key)]?.name||key;
    if(kind==='item'&&key.startsWith('companion-ticket-'))return '夥伴招募券 - '+(exportableBalance().companions?.find(p=>p.id===key.slice(17))?.name||'夥伴');
    if(kind==='equipment'){
      const ref=globalThis.EmberwildMonsterDesign?.equipmentRef(key,exportableBalance());
      if(ref?.form)return ref.form.name;
    }
    return definition(kind,key)?.name||key;
  }
  function name(kind,key,g){return g?equipmentDisplayName(g):globalThis.__EMBERWILD_ITEM_NAME?.(kind,key,rawName(kind,key))||rawName(kind,key);}
  function icon(kind,key,g){
    let glyph=kind==='material'?(/牙|骨/.test(key)?'bone':/翼|羽/.test(key)?'feather':'package'):kind==='gem'?'gem':kind==='token'?'medal':kind==='equipment'?['sword','shirt','shield','gem'][g?.slot??globalThis.EmberwildMonsterDesign?.equipmentRef(key,exportableBalance())?.slot??0]:'package';
    const item=kind==='item'?definition(kind,key):null;
    if(kind==='equipment'&&g?.slot===0)glyph=({staff:'wand-sparkles',holyStaff:'wand-sparkles',bow:'bow-arrow',crossbow:'crosshair',axe:'axe',hammer:'hammer',grimoire:'book-open'}[g.weaponType]||glyph);
    if(kind==='item')glyph=key==='level_scroll'||key.startsWith('companion-ticket-')||item?.type==='timedBoost'?'ticket':['healPotion','imbue','ward','elementTonic'].includes(item?.type)?'flask-round':item?.type==='gearTierReroll'?'sparkles':glyph;
    const virtual=virtualItem(kind,key);if(virtual)glyph=virtual.glyph||glyph;
    if(kind==='material')glyph=({'鍛鐵':'anvil','粉塵':'sparkles','以太鍛鐵':'anvil','光輝碎塊':'sparkles',})[key]||glyph;
    const svg=globalThis.__EMBERWILD_INVENTORY_ICON?.(kind,key,'lucide:'+glyph,{size:32})||globalThis.__EMBERWILD_SKILL_ICONS?.svgFor('lucide:'+glyph,[],{size:32})||fallback;
    return globalThis.__EMBERWILD_GEAR_SKILL_ICON?.(g,svg)||svg;
  }
  function refFromNode(node){
    const d=node.dataset,mail=d.itemMail?party?.mailbox?.messages.find(m=>m.id===Number(d.itemMail))?.attachments[Number(d.itemIndex)]:null;
    if(mail){const g=mail.gear,id=mailIdentity(mail);return {...id,g,context:'mail',quantity:mail.quantity,quantityLabel:'附件數量'};}
    const number=value=>value===undefined?undefined:Number(value);
    return {kind:d.itemKind,key:d.itemKey,g:d.itemPreview?JSON.parse(d.itemPreview):d.itemGear?findGear(d.itemGear):null,extra:d.itemExtra,displayName:d.itemDisplayName,context:d.itemContext||'reference',quantity:number(d.itemQuantity),quantityLabel:d.itemQuantityLabel,price:number(d.itemPrice),priceLabel:d.itemPriceLabel,shopType:d.itemShopType,shopId:d.itemShopId,sold:d.itemSold==='true',soldLabel:d.itemSoldLabel};
  }
  globalThis.itemSlotHTML=function(kind,key,options={}){
    key=String(key);const g=options.gear;
    if(g)({kind,key}=gearIdentity(g));
    // A shop rule may give its offer a custom display name (商店顯示名稱).
    // v0.206: an unidentified item shows its slot only (neutral frame, darkened slot icon with a question mark).
    const unknown=!!g?.unidentified;
    const n=unknown?unidentifiedGearName(g):options.displayName||name(kind,key,g),label=n+(options.count!==undefined?' ×'+options.count:'');
    const context=options.context||(options.mailId?'mail':'reference'),quantity=options.detailQuantity??options.count;
    const data=`data-item-kind="${attr(kind)}" data-item-key="${attr(key)}" data-item-context="${attr(context)}"${g?.id?` data-item-gear="${attr(g.id)}"`:''}${options.preview?` data-item-preview="${attr(JSON.stringify(options.preview))}"`:''}${options.mailId?` data-item-mail="${options.mailId}" data-item-index="${options.mailIndex}"`:''}${options.extra?` data-item-extra="${attr(options.extra)}"`:''}${options.displayName?` data-item-display-name="${attr(options.displayName)}"`:''}${quantity!==undefined?` data-item-quantity="${attr(quantity)}"`:''}${options.detailLabel?` data-item-quantity-label="${attr(options.detailLabel)}"`:''}${options.price!==undefined?` data-item-price="${attr(options.price)}"`:''}${options.priceLabel?` data-item-price-label="${attr(options.priceLabel)}"`:''}${options.shopType?` data-item-shop-type="${attr(options.shopType)}"`:''}${options.shopId!==undefined?` data-item-shop-id="${attr(options.shopId)}"`:''}${options.sold?` data-item-sold="true"`:''}${options.soldLabel?` data-item-sold-label="${attr(options.soldLabel)}"`:''}`;
    const token=globalThis.EmberwildTokens?.isToken(g),wearer=g&&typeof gearWearer==='function'?gearWearer(g.id):null;
    const content=unknown?`<span class="item-slot-art gear-unidentified-art" aria-hidden="true">${icon(kind,key,{slot:g.unidentified.slot??g.slot})}<span class="gear-unidentified-mark">?</span></span><span class="item-slot-name">${attr(n)} <span class="tag gear-unidentified-tag">未鑑定</span></span>`:`<span class="item-slot-art" aria-hidden="true">${icon(kind,key,g)}</span><span class="item-slot-name">${attr(n)}${token?`<span class="token-slot-meta"><span class="tag token-job-tag">${attr(companionTokenJobLabel(g))}</span>${g.extractedSkillId?'<span class="tag token-skill-tag" title="擁有萃取技能">技</span>':''}${wearer?` <span class="token-wearer">${attr(characterName(wearer))} · 已裝備</span>`:''}</span>`:''}</span>${options.count!==undefined?`<span class="item-slot-count" aria-label="數量 ${attr(options.count)}">×${attr(options.count)}</span>`:''}${g?.plus?`<span class="item-slot-plus" aria-hidden="true">+${g.plus}</span>`:''}${g&&typeof gearWearer==='function'&&gearWearer(g.id)?'<span class="item-slot-worn" aria-label="已穿戴"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8 3 3 7-7"/></svg></span>':''}`;
    const tag=!options.contentOnly&&(options.onclick||context==='inventory')?'button':'span';
    const slot=`<${tag} ${tag==='button'?'type="button" ':''}class="item-slot ${options.className||''}${options.selected?' selected':''}${unknown?' item-unidentified':g?' item-quality-'+gearTierKey(g):''}" ${data} aria-label="${attr(label)}"${tag==='button'?` onclick="${options.onclick||'openItemSlotDetails(this)'}"`:''}${options.selected?' aria-pressed="true"':''}>${content}</${tag}>`;
    return slot+(context==='shop'&&!options.contentOnly?shopInlineControls(options):'');
  };
  function shopInlineControls(o){
    const id=attr(JSON.stringify(o.shopId)),price=Number(o.price)||0,poor=!o.sold&&state.gold<price,disabled=o.sold||poor,off=disabled?(poor?'disabled title="金幣不足"':'disabled'):'';
    if(o.lockedReason)return `<span class="shop-inline-controls"><span class="small">${price.toLocaleString()} 金幣 · ${attr(o.lockedReason)}</span></span>`;
    let action='';
    if(o.shopType==='equipment')action=`<input type="number" min="1" max="100" step="1" value="1" aria-label="購買份數"><button onclick="buyEquipmentShopOffer(${id},Number(this.previousElementSibling.value))" ${off}>購買</button>`;
    else if(o.shopType==='fixed'&&!o.sold)action=`<input type="number" min="1" max="100" step="1" value="1" aria-label="購買份數"><button onclick="buyFixedShopOffer(${id},Number(this.previousElementSibling.value))" ${off}>購買</button>`;
    else if(['market','fixed'].includes(o.shopType))action=`<button onclick="${o.shopType==='market'?'buyMarketOffer':'buyFixedShopOffer'}(${id})" ${off}>${o.sold?attr(o.soldLabel||'已售完'):'購買'}</button>`;
    return `<span class="shop-inline-controls"><span class="small">${attr(o.detailLabel||'商品數量')} ${attr(o.detailQuantity??o.count??1)} · ${price.toLocaleString()} 金幣${poor?' · <span class="shop-poor">金幣不足</span>':''}</span><span class="shop-inline-actions">${action}</span></span>`;
  }
  globalThis.gearSlotHTML=(g,options={})=>itemSlotHTML('equipment','',{...options,gear:g});
  globalThis.itemCostHTML=function(g){const c=upgradeMaterials(g),x=c.exclusive;return '<span class="item-cost-line">'+[['鍛鐵',c.ore],['粉塵',c.dust],['以太鍛鐵',c.ether],...(x?[[x.material,x.quantity]]:[])].filter(([,n])=>n>0).map(([key,count])=>itemSlotHTML('material',key,{count,detailLabel:'所需數量'})).join(' ＋ ')+'</span>'+(x?`<span class="small exclusive-enhance-note">專屬素材「${attr(x.material)}」本次需要 ${x.quantity}，持有 ${state.materials[x.material]||0}；來源：${attr(globalThis.monsterCatalogEntry?.(x.monster)?.name||x.monster)}</span>`:'');};
  globalThis.mailAttachmentSlot=function(mailId,index){
    const a=party.mailbox.messages.find(m=>m.id===mailId)?.attachments[index];if(!a)return '';
    const id=mailIdentity(a);
    return itemSlotHTML(id.kind,id.key,{gear:a.gear,count:a.quantity,mailId,mailIndex:index,className:'mailbox-attachment',detailLabel:'附件數量'});
  };
  // Icon only (no name, count or button) for the first attachment shown before a mail title.
  globalThis.mailAttachmentIcon=function(mailId,index=0){
    const a=party.mailbox.messages.find(m=>m.id===mailId)?.attachments?.[index];if(!a)return '';
    const id=mailIdentity(a);
    return `<span class="mail-title-icon" aria-hidden="true">${icon(id.kind,id.key,a.gear)}</span>`;
  };
  // Shared gear detail body (tier, wearers/level, total stats, attribute sources). Also used by the offline receipt.
  function gearInfoDetail(g,full){return `${globalThis.EmberwildTokens?.isToken?.(g)?'':`<p><b class="effect-quality-${gearTierKey(g)}">${esc(gearTierName(g))}</b>${full?' · '+(g.affix?.length?'已附詞綴':'尚未洗鍊／無隨機詞綴'):''}</p>`}<p>${globalThis.EmberwildTokens?.isToken(g)?esc(gearDesc(g)):esc((['武器','護甲','副手','飾品'][g.slot]?'部位 '+['武器','護甲','副手','飾品'][g.slot]+' · ':'')+gearWearableJobsText(g)+' · 裝等 '+gearRequiredLevel(g))}</p><p class="equipment-total-summary">${globalThis.equipmentTotalSummaryHTML?.(g)||esc(gearDesc(g))}</p>${full?globalThis.equipmentAttributeDetailsHTML?.(g)||'':(globalThis.equipmentAttributeDetailsHTML?.(g)||'').replace(/<details class="equipment-attribute-details">[\s\S]*<\/details>/,'')}${g.starterPack?'<p>可強化；不可洗鍊詞綴或重鑄基底。</p>':''}`;}
  // Full read-only detail for one gear object (tokens add description, job tag and ability), as in the backpack.
  globalThis.gearInfoHTML=g=>info({kind:'equipment',key:'',g,context:'preview',full:true});
  function info(ref){
    const virtual=virtualItem(ref.kind,ref.key);if(virtual)return `<h3>${esc(virtual.name)}</h3><p>${esc(virtual.description||'')}</p>${virtual.detail?.(ref)||''}`;
    const {kind,key,g}=ref,item=definition(kind,key),description=globalThis.EmberwildTokens?.isToken(g)?companionTokenDescription(g):globalThis.__EMBERWILD_ITEM_DESCRIPTION?.(kind,key)||'';
    let detail='';
    // Tokens show three lines only: base stats, special effect and wearer.
    if(g&&globalThis.EmberwildTokens?.isToken(g)){const wearer=gearWearer(g.id);return `<h3>${esc(ref.displayName||name(kind,key,g))}</h3><p>基礎屬性：${esc(gearDesc(g))}</p><p>特殊屬性：${esc(globalThis.companionTokenAbilityText?.(g)||'')}</p><p>${esc(companionTokenJobLabel(g))}：${wearer?esc(characterName(wearer))+'已裝備':'未裝備'}</p>${globalThis.companionTokenExtractedSkillHTML?.(g)||''}${ref.extra?'<p>'+esc(ref.extra)+'</p>':''}`;}
    if(g)detail=gearInfoDetail(g,ref.full);
    else if(kind==='item'&&key.startsWith('companion-ticket-')){const id=key.slice(17),p=exportableBalance().companions?.find(p=>p.id===id);detail=(p?`<p class="ticket-companion"><b>${esc(p.name)}</b> · ${esc(CLASSES[p.job]?.name||'')}</p><p>${esc(p.description||'')}</p>`:'')+`<p>使用後${esc(p?.name||'夥伴')}直接加入隊伍；已在隊伍中時轉換為金幣。</p>`;}
    else if(item&&key!=='level_scroll'&&ref.context!=='shop')detail='<p>'+esc(supplyDetail(item))+'</p>';
    else if(kind==='gem'&&!description)detail='<p>'+esc(GEMS[gemIndex(key)]?.desc||'技能鑲嵌寶石')+'</p>';
    if(ref.context==='inventory'){
      if(item)detail+='<p>持有 '+(state?__EMBERWILD_INVENTORY_STOCK.count(key):0)+' · 售價 '+(key==='level_scroll'?materialSellPrice('升級卷軸'):typeof itemSellPrice==='function'?itemSellPrice(key):0)+' 金幣／個</p>';
      else if(kind==='item'&&key.startsWith('companion-ticket-'))detail+='<p>持有 '+(Number.isFinite(ref.quantity)?ref.quantity.toLocaleString():'0')+'</p>';
      else if(kind==='gem')detail+='<p>持有 '+(state?state.gems[gemIndex(key)]||0:0)+' · 售價 '+(typeof inventoryGemSellPrice==='function'?inventoryGemSellPrice(gemIndex(key)):0)+' 金幣／個</p>';
      else if(kind==='material'){const sellable=key!=='粉塵'&&globalThis.__EMBERWILD_CAN_SELL?.('material',key)!==false;detail+='<p>材料庫存：'+(state?materialCount(key).toLocaleString():'0')+(sellable?' · 售價 '+(typeof materialSellPrice==='function'?materialSellPrice(key):0)+' 金幣／個':' · 不可販售')+'</p>';}
    }
    if(ref.context==='shop')detail+=`<p>${esc(ref.quantityLabel||'商品數量')}：${Number.isFinite(ref.quantity)?ref.quantity.toLocaleString():'1'} · ${esc(ref.priceLabel||'價格')}：${Number.isFinite(ref.price)?ref.price.toLocaleString():'0'} 金幣</p>`;
    else if(ref.context!=='inventory'&&ref.quantity!==undefined&&Number.isFinite(ref.quantity))detail+=`<p>${esc(ref.quantityLabel||'數量')}：${ref.quantity.toLocaleString()}</p>`;
    if(g&&globalThis.EmberwildTokens?.isToken(g)){const wearer=gearWearer(g.id);detail+='<p><span class="tag token-job-tag">'+esc(companionTokenJobLabel(g))+'</span>'+ (wearer?' '+esc(characterName(wearer))+' · 已裝備':'')+'</p>';}
    if(g&&globalThis.EmberwildTokens?.isToken(g))detail+='<p>'+esc(globalThis.companionTokenAbilityText?.(g)||'')+'</p>';
    return `<h3>${esc(ref.displayName||name(kind,key,g))}</h3>${ref.displayName&&ref.displayName!==name(kind,key,g)?'<p class="small">'+esc(name(kind,key,g))+'</p>':''}${description?'<p>'+esc(description)+'</p>':''}${detail}${ref.extra?'<p>'+esc(ref.extra)+'</p>':''}`;
  }
  function controls(ref){
    const {kind,key,g}=ref;
    if(!g&&ref.context!=='inventory')return '';
    if(g){
      if(!findGear(g.id))return '';
      if(globalThis.EmberwildTokens?.isToken(g)){
        const h=gearWearer(g.id),list=party.members.filter(x=>EmberwildTokens.canEquip(g,x));
        return `<div class="actions"><select id="item-detail-token-target" aria-label="信物穿戴對象">${list.map(x=>`<option value="${memberKey(x)}" ${h===x?'selected':''}>${esc(characterName(x))}</option>`).join('')}</select><button onclick="itemDetailsAction(()=>equipCompanionToken('${g.id}',parseMemberKey(document.getElementById('item-detail-token-target').value)))" ${list.length?'':'disabled'}>穿戴</button>${h?`<button onclick="itemDetailsAction(()=>unequipCompanionToken(${keyArg(h)}))">卸下</button>`:''}<button class="primary" onclick="closeItemDetails();openUnifiedGearModal('${g.id}')">信物改造</button><button onclick="itemDetailsAction(()=>toggleGearLock('${g.id}'))">${g.locked?'解除鎖定':'鎖定'}</button><button class="danger" onclick="closeItemDetails();salvage('${g.id}')" ${h||g.locked?'disabled':''}>分解</button></div>`;
      }
      return `<button class="primary" onclick="closeItemDetails();openUnifiedGearModal('${g.id}')">裝備改造</button>`;
    }
    const virtual=virtualItem(kind,key);if(virtual)return virtual.actions?.(ref)||'';
    const k=attr(JSON.stringify(key)),hero=memberKey(pageHero('equipment')||playerHero());
    // v0.277: unsellable materials (粉塵) show no sell controls.
    if(kind==='material'&&(key==='粉塵'||globalThis.__EMBERWILD_CAN_SELL?.('material',key)===false))return '';
    if(kind==='material')return sellRow('material',key,materialCount(key));
    if(kind==='gem')return globalThis.__EMBERWILD_CAN_SELL?.('gem',key)?sellRow('gem',key,state.gems[gemIndex(key)]||0):'';
    if(kind==='item'&&key.startsWith('companion-ticket-'))return `<div class="actions"><button onclick="closeItemDetails();useCompanionRecruitmentTicket(${keyLiteral(key.slice(17))})">使用招募券</button>${globalThis.__EMBERWILD_CAN_SELL?.('item',key)?`<button onclick="itemDetailsAction(()=>sellCatalogueRecruitTicket(${keyLiteral(key.slice(17))},1))">賣出 1 張</button>`:''}</div>`;
    if(kind==='item'&&definition(kind,key)){
      const def=definition(kind,key);
      const useBtn=isHealPotion(def)?'':`<button onclick="closeItemDetails();useInventoryItem(${k},${hero})">使用</button>`;
      return `<div class="actions">${useBtn}</div>${globalThis.__EMBERWILD_CAN_SELL?.('item',key)===false?'':sellRow('item',key,__EMBERWILD_INVENTORY_STOCK.count(key))}`;
    }
    return '';
  }
  /* v0.286: one sell row for stacks: 最小 / quantity / 最大 / 賣出; 賣出 asks for confirmation with the quantity and gold. */
  function unitPrice(kind,key){
    if(kind==='material')return typeof materialSellPrice==='function'?materialSellPrice(key):0;
    if(kind==='gem')return typeof inventoryGemSellPrice==='function'?inventoryGemSellPrice(gemIndex(key)):0;
    if(key==='level_scroll')return typeof materialSellPrice==='function'?materialSellPrice('升級卷軸'):0;
    return typeof itemSellPrice==='function'?itemSellPrice(key):0;
  }
  function sellRow(kind,key,have){
    const k=attr(JSON.stringify(key)),max=Math.max(1,Number(have)||0);
    return `<div class="actions item-sell-row"><button type="button" class="item-qty-step" onclick="setItemSellQuantity('min')">最小</button><input id="item-detail-quantity" type="number" min="1" value="1" max="${max}" aria-label="賣出數量"><button type="button" class="item-qty-step" onclick="setItemSellQuantity('max')">最大</button><button type="button" onclick="confirmItemSell('${kind}',${k})" ${have>0?'':'disabled'}>賣出</button></div>`;
  }
  globalThis.setItemSellQuantity=function(which){
    const input=document.getElementById('item-detail-quantity');if(!input)return false;
    input.value=which==='max'?input.max:input.min;return true;
  };
  globalThis.confirmItemSell=function(kind,key){
    const input=document.getElementById('item-detail-quantity');
    const have=kind==='material'?materialCount(key):kind==='gem'?(state.gems[gemIndex(key)]||0):__EMBERWILD_INVENTORY_STOCK.count(key);
    const qty=Math.max(0,Math.min(have,Math.floor(Number(input?.value)||0)));
    if(qty<1){toast('請輸入要販售的數量');return false;}
    const unit=unitPrice(kind,key),total=unit*qty;
    let d=document.getElementById('item-sell-confirm');
    if(!d){d=document.createElement('dialog');d.id='item-sell-confirm';document.body.appendChild(d);}
    d.innerHTML=`<h2>確認賣出</h2><p><b>${esc(name(kind,key))}</b> × ${qty.toLocaleString()}</p><p>單價 ${unit.toLocaleString()} 金幣 · 共獲得 <b class="gold">${total.toLocaleString()} 金幣</b></p><div class="actions"><button type="button" data-sell-cancel>取消</button><button type="button" class="primary" data-sell-ok>確認賣出</button></div>`;
    d.querySelector('[data-sell-cancel]').onclick=()=>d.close();
    d.querySelector('[data-sell-ok]').onclick=()=>{d.close();itemDetailsAction(()=>kind==='material'?sellMaterial(key,qty):kind==='gem'?sellCatalogueGem(gemIndex(key),qty):sellInventoryItem(key,qty));};
    if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','');
    return true;
  };
  // v0.211 grid bag: the bag's detail pane reuses the same icon, information and actions as the item dialog.
  globalThis.__EMBERWILD_ITEM_PRESENTATION={icon,info,controls,name};
  function dialog(){let d=document.getElementById('item-detail-dialog');if(!d){d=document.createElement('dialog');d.id='item-detail-dialog';document.body.appendChild(d);}return d;}
  function renderDetail(){const d=dialog();if(selection)d.innerHTML=`<div class="item-detail-top"><span class="item-detail-art">${icon(selection.kind,selection.key,selection.g)}</span><button onclick="closeItemDetails()" aria-label="關閉道具詳細資料">關閉</button></div>${info(selection)}${controls(selection)}`;}
  globalThis.openItemSlotDetails=function(node){const ref=refFromNode(node);if(ref.context!=='inventory'||!ref.kind)return false;selection=ref;hideTooltip();renderDetail();const d=dialog();if(!d.open)d.showModal();};
  globalThis.closeItemDetails=function(){dialog().close();selection=null;};
  globalThis.itemDetailsAction=function(action){action();if(selection)renderDetail();};
  let tooltip, pointerHover=false, lastPointer=null, hoverCheckQueued=false;
  function hideTooltip(){
    if(tooltip){if(typeof tooltip.hidePopover==='function'&&tooltip.matches(':popover-open'))tooltip.hidePopover();tooltip.hidden=true;}
    hovered=null;pointerHover=false;
  }
  function showTooltip(node,fromPointer=false){
    if(!node)return;
    hovered=node;pointerHover=fromPointer;
    if(!tooltip){tooltip=document.createElement('div');tooltip.id='item-hover-tooltip';tooltip.className='item-hover-tooltip';tooltip.setAttribute('role','tooltip');document.body.appendChild(tooltip);}
    tooltip.innerHTML=info(refFromNode(node));tooltip.hidden=false;
    if(typeof tooltip.showPopover==='function'&&!tooltip.matches(':popover-open')){tooltip.setAttribute('popover','manual');tooltip.showPopover();}
    const rect=node.getBoundingClientRect(),tip=tooltip.getBoundingClientRect();
    const left=rect.right+10+tip.width<=innerWidth-8?rect.right+10:rect.left-tip.width-10;
    // 寶石製作區：說明放在圖示下方（不足時放上方），避免蓋住右側的選擇寶石按鈕。
    if(node.closest?.('.crafting-gems')){const below=rect.bottom+8+tip.height<=innerHeight-8;tooltip.style.left=Math.max(8,Math.min(rect.left,innerWidth-tip.width-8))+'px';tooltip.style.top=(below?rect.bottom+8:Math.max(8,rect.top-tip.height-8))+'px';return;}
    tooltip.style.left=Math.max(8,Math.min(left,innerWidth-tip.width-8))+'px';
    tooltip.style.top=Math.max(8,Math.min(rect.top,innerHeight-tip.height-8))+'px';
  }
  function itemAtPointer(){
    return lastPointer?document.elementFromPoint(lastPointer.x,lastPointer.y)?.closest?.('[data-item-kind]'):null;
  }
  function syncPointerHover(){
    if(!pointerHover)return;
    const node=itemAtPointer();
    // A live render can replace the hovered element without moving the mouse.
    if(node&&node!==hovered)showTooltip(node,true);
    else if(!node)hideTooltip();
  }
  function queuePointerCheck(){
    if(hoverCheckQueued||!pointerHover)return;
    hoverCheckQueued=true;
    requestAnimationFrame(()=>{hoverCheckQueued=false;syncPointerHover();});
  }
  function trackPointer(e){lastPointer={x:e.clientX,y:e.clientY};}
  document.addEventListener('pointerover',e=>{
    if(e.pointerType==='touch')return;
    trackPointer(e);
    const node=e.target.closest?.('[data-item-kind]');
    if(node&&node!==hovered)showTooltip(node,true);
    else if(node)pointerHover=true;
    else queuePointerCheck();
  });
  document.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch')return;
    trackPointer(e);
    const node=e.target.closest?.('[data-item-kind]');
    if(node&&node!==hovered)showTooltip(node,true);
    else if(node)pointerHover=true;
    else if(pointerHover)hideTooltip();
  });
  document.addEventListener('pointerout',e=>{
    if(pointerHover&&hovered?.contains?.(e.target)&&!hovered.contains(e.relatedTarget))queuePointerCheck();
  });
  document.addEventListener('focusin',e=>{
    const node=e.target.closest?.('[data-item-kind]');
    if(node&&node!==hovered)showTooltip(node,false);
  });
  document.addEventListener('focusout',()=>{if(!pointerHover)hideTooltip();});
  // v0.276 touch: a long press (0.45 s) shows the same details card; the tap that ends it does not open the item.
  let pressTimer=null,pressStart=null,swallowClick=false;
  const cancelPress=()=>{clearTimeout(pressTimer);pressTimer=null;};
  document.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch')return;
    const node=e.target.closest?.('[data-item-kind]');
    if(hovered&&!tooltip?.contains(e.target)&&node!==hovered)hideTooltip();
    cancelPress();if(!node)return;
    pressStart={x:e.clientX,y:e.clientY};
    pressTimer=setTimeout(()=>{pressTimer=null;swallowClick=true;showTooltip(node,false);},450);
  },true);
  document.addEventListener('pointermove',e=>{if(pressTimer&&pressStart&&Math.hypot(e.clientX-pressStart.x,e.clientY-pressStart.y)>10)cancelPress();},true);
  for(const type of ['pointerup','pointercancel'])document.addEventListener(type,cancelPress,true);
  document.addEventListener('click',e=>{if(swallowClick){swallowClick=false;e.preventDefault();e.stopPropagation();}},true);
  document.addEventListener('contextmenu',e=>{if(e.target.closest?.('.bag-cell[data-item-kind]'))e.preventDefault();});

  // Battle journal auto-scroll and unrelated panel scrolls must not close an item tooltip.
  document.addEventListener('scroll',queuePointerCheck,true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTooltip();});
})();
