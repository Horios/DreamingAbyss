/* Immediate crafting; BOSS recipes keep their existing implementation. */
(()=>{
 const LIMIT=1e9;let section='materials',amount=1,busy=false;
 const recipe=()=>currentCraftingRecipe();
 // 重繪後保留捲動位置（頁面與主欄）。
 const keepRender=()=>{const sel=()=>[document.scrollingElement,...document.querySelectorAll('.layout>main,#app main,#modal')];const tops=sel().map(e=>e?e.scrollTop:0);render();sel().forEach((e,i)=>{if(e&&tops[i]!=null&&e.scrollTop!==tops[i])e.scrollTop=tops[i];});};
 function quote(n=amount){const r=recipe(),h=playerHero(),max=Math.max(0,Math.min(Math.floor((h?.dust||0)/r.dust),Math.floor((h?.ore||0)/r.ore),Math.floor((LIMIT-(h?.materials?.['以太鍛鐵']||0))/r.quantity)));return {max,n,dust:r.dust*n,ore:r.ore*n,output:r.quantity*n,ok:Number.isSafeInteger(n)&&n>0&&n<=max};}
 globalThis.craftingQuote=quote;
 globalThis.setCraftingSection=v=>{if(!['materials','boss'].includes(v))return;if(v==='boss'&&globalThis.EmberwildStages&&!EmberwildStages.isUnlocked('bossCraft')){toast(EmberwildStages.requirementText('bossCraft'));return;}section=v;keepRender();};
 globalThis.setCraftingAmount=v=>{const n=v==='max'?quote().max:Number(v);amount=Number.isSafeInteger(n)&&n>=1?n:1;keepRender();};
 globalThis.craftEtherIron=function(n=amount){
  if(busy||!party||!state)return false;const q=quote(Number(n));if(!q.ok){toast('材料不足、製作數量無效或產物庫存已達上限');return false;}
  busy=true;const h=playerHero(),before={dust:h.dust,ore:h.ore,materials:{...h.materials},inventory:globalThis.EmberwildItems?.snapshot()};
  try{h.dust-=q.dust;h.ore-=q.ore;h.materials['以太鍛鐵']=(h.materials['以太鍛鐵']||0)+q.output;if(save()!==true)throw Error('製作結果未能儲存，材料已還原');}
  catch(e){if(before.inventory)EmberwildItems.restore(before.inventory);h.dust=before.dust;h.ore=before.ore;for(const k of Object.keys(h.materials))delete h.materials[k];Object.assign(h.materials,before.materials);toast(e.message);return false;}finally{busy=false;}
  keepRender();toast('製作完成：以太鍛鐵 ×'+q.output);return true;
 };
 /* Gem craft and salvage: pick a gem from a bag-style picker, then an amount (same layout as 以太鍛鐵). */
 const gemCraft={up:{gem:null,tier:2,amount:1},sal:{gem:null,amount:1}};
 const gemHave=i=>state.gems[i]||0;
 function gemMax(kind,i){if(kind==='up')return i===null?0:(globalThis.gemCraftQuote?.(i,gemCraft.up.tier,1)?.max||0);if(i===null||!(gemHave(i)>0))return 0;return gemHave(i);}
 function gemValid(kind,i){if(kind==='up')return i!==null&&i>=0&&i<GEM_KINDS;if(i===null||!(gemHave(i)>0))return false;return (globalThis.gemSalvageQuote?.({[i]:1})?.dust||0)>0;}
 function gemSync(kind){const c=gemCraft[kind];if(!gemValid(kind,c.gem))c.gem=null;const m=gemMax(kind,c.gem);if(c.amount>Math.max(1,m))c.amount=Math.max(1,m);}
 globalThis.openCraftGemPicker=function(kind){
  if(!gemCraft[kind])return false;const up=kind==='up',list=up?GEMS.map((g,i)=>i).filter(i=>i<GEM_KINDS):GEMS.map((g,i)=>i).filter(i=>gemValid(kind,i));
  $('modal').innerHTML=`<h2>${up?'選擇要製作的寶石種類':'選擇要分解的寶石'}</h2><div class="craft-gem-picker">${list.map(i=>{const id=up?i+(gemCraft.up.tier-1)*GEM_KINDS:i;return itemSlotHTML('gem',String(id),{count:gemHave(id),context:'inventory',onclick:`pickCraftGem('${kind}',${i})`});}).join('')||'<p class="empty">沒有可選擇的寶石。</p>'}</div><div class="actions"><button type="button" onclick="closeModal()">取消</button></div>`;
  if(!$('modal').open)$('modal').showModal();return true;
 };
 globalThis.pickCraftGem=(kind,i)=>{const c=gemCraft[kind];if(!c)return;c.gem=Number(i);c.amount=1;closeModal();keepRender();};
 globalThis.setCraftGemTier=v=>{const t=Number(v);if(t!==2&&t!==3)return;gemCraft.up.tier=t;gemCraft.up.amount=1;keepRender();};
 globalThis.setCraftGemAmount=(kind,v)=>{const c=gemCraft[kind];if(!c)return;const n=v==='max'?gemMax(kind,c.gem):Number(v);c.amount=Number.isSafeInteger(n)&&n>=1?n:1;keepRender();};
 globalThis.runCraftGem=function(kind,n){const c=gemCraft[kind];if(c?.gem===null)return false;n=Number(n??c.amount);if(kind==='up'){const ok=craftGem(c.gem,c.tier,n);gemSync('up');if(ok)keepRender();return ok;}return openGemSalvage({[c.gem]:n});};
 function gemPanel(kind){
  gemSync(kind);const c=gemCraft[kind],i=c.gem,title=kind==='up'?'寶石製作':'寶石分解',dust=materialCount('寶石粉塵');
  const pick=`<button type="button" onclick="openCraftGemPicker('${kind}')">${i===null?'選擇寶石':'更換寶石'}</button>`,tierSel=kind==='up'?`<label>製作階次 <select aria-label="製作階次" onchange="setCraftGemTier(this.value)">${[2,3].map(t=>`<option value="${t}" ${c.tier===t?'selected':''}>${t} 階</option>`).join('')}</select></label>`:'';
  if(i===null)return `<section class="panel crafting-gems crafting-gem-${kind}"><h2>${title}</h2><p>${kind==='up'?'消耗下級寶石與寶石粉塵，一次製作指定數量與階次的寶石。2 階不足時會自動用 1 階補做。':'把寶石分解成寶石粉塵，分解後無法復原。'}</p><p>持有寶石粉塵 ${dust.toLocaleString()}</p>${tierSel}<div class="actions">${pick}</div></section>`;
  const g=GEMS[kind==='up'?i+(c.tier-1)*GEM_KINDS:i],max=gemMax(kind,i),n=c.amount,ok=n>=1&&n<=max;let info,total,label;
  if(kind==='up'){const q=globalThis.gemCraftQuote(i,c.tier,n),low=GEMS[i+(c.tier-2)*GEM_KINDS],base=GEMS[i],name=x=>esc(x.name);
   info=`<p>每顆需要：${name(low)} ×1 ＋ 寶石粉塵 ×${q.each} → ${name(g)} ×1${c.tier===3?`（${name(low)} 不足時以 ${name(base)} ×1 ＋ 寶石粉塵 ×${q.eachLow} 補做）`:''}</p><p>持有寶石粉塵 ${dust.toLocaleString()} · ${q.have.slice(0,c.tier-1).map((v,t)=>`${name(GEMS[i+t*GEM_KINDS])} ${v}`).join(' · ')} · 可製作 ${max} 顆</p>`;
   const parts=[q.use[0]?`${name(base)} ×${q.use[0]}`:'',q.use[1]?`${name(GEMS[i+GEM_KINDS])} ×${q.use[1]}`:'',`寶石粉塵 ×${q.dust}`].filter(Boolean);
   total=`總消耗：${parts.join(' ＋ ')}${q.mid?`（含自動補做 2 階 ×${q.mid}）`:''} · 預計產出：${name(g)} ×${n}${q.ok?'':` · ${esc(q.reason)}`}`;label='製作';}
  else{const each=globalThis.gemSalvageQuote({[i]:1}).dust;info=`<p>每顆分解：${esc(g.name)} ×1 → 寶石粉塵 ×${each}</p><p>持有 ${esc(g.name)} ${gemHave(i)} · 寶石粉塵 ${dust.toLocaleString()}</p>`;total=`總消耗：${esc(g.name)} ×${n} · 預計產出：寶石粉塵 ×${each*n}`;label='分解';}
  const btns=n===1?`<button type="button" class="${kind==='up'?'primary':'danger'}" onclick="runCraftGem('${kind}',1)" ${max>=1?'':'disabled'}>${label} 1 個</button>`:`<button type="button" onclick="runCraftGem('${kind}',1)" ${max>=1?'':'disabled'}>${label} 1 個</button><button type="button" class="${kind==='up'?'primary':'danger'}" onclick="runCraftGem('${kind}')" ${ok?'':'disabled'}>${label} ${n} 個</button>`;
  return `<section class="panel crafting-gems crafting-gem-${kind}"><h2>${title}</h2><div class="actions">${itemSlotHTML('gem',String(kind==='up'?i+(c.tier-1)*GEM_KINDS:i),{count:gemHave(kind==='up'?i+(c.tier-1)*GEM_KINDS:i),context:'inventory'})}${pick}</div>${tierSel}${info}<label>${label}數量 <input aria-label="${label}數量" type="number" min="1" max="${Math.max(1,max)}" value="${n}" onchange="setCraftGemAmount('${kind}',this.value)"></label><button type="button" onclick="setCraftGemAmount('${kind}','max')" ${max?'':'disabled'}>最大數量</button><p aria-live="polite">${total}</p><div class="actions">${btns}</div></section>`;
 }
 function gemCraftingHTML(){return gemPanel('up')+gemPanel('sal');}
 /* 女神恩賜－荒野：城外荒野普通怪素材各 200 ＋ 廢墟石像素材（魔力石塊）×3 */
 const BLESSING_ITEM='女神恩賜－荒野';
 const BLESSING_RECIPE=[
  {material:'毒蛇之牙',qty:200},
  {material:'劫匪銅幣',qty:200},
  {material:'裹沙之羽',qty:200},
  {material:'魔力石塊',qty:3}
 ];
 let blessingAmount=1;
 function blessingQuote(n=blessingAmount){
  const have=k=>typeof materialCount==='function'?materialCount(k):Number(playerHero()?.materials?.[k])||0;
  const maxByMat=Math.min(...BLESSING_RECIPE.map(r=>Math.floor(have(r.material)/r.qty)));
  const max=Math.max(0,Math.min(maxByMat,Math.floor(LIMIT-have(BLESSING_ITEM))));
  const valid=Number.isSafeInteger(n)&&n>0&&n<=max;
  return {
   max,n,output:n,ok:valid,
   rows:BLESSING_RECIPE.map(r=>({material:r.material,needEach:r.qty,needTotal:r.qty*n,have:have(r.material)}))
  };
 }
 globalThis.goddessBlessingCraftQuote=blessingQuote;
 globalThis.setBlessingCraftingAmount=v=>{const n=v==='max'?blessingQuote().max:Number(v);blessingAmount=Number.isSafeInteger(n)&&n>=1?n:1;keepRender();};
 globalThis.craftGoddessBlessingWilderness=function(n=blessingAmount){
  if(busy||!party||!state)return false;
  const q=blessingQuote(Number(n));
  if(!q.ok){toast('荒野素材不足、製作數量無效或庫存已達上限');return false;}
  busy=true;
  const h=playerHero(),before={materials:{...h.materials},inventory:globalThis.EmberwildItems?.snapshot?.()};
  try{
   for(const r of q.rows)h.materials[r.material]=Math.max(0,(h.materials[r.material]||0)-r.needTotal);
   h.materials[BLESSING_ITEM]=(h.materials[BLESSING_ITEM]||0)+q.output;
   if(save()!==true)throw Error('製作結果未能儲存，素材已還原');
  }catch(e){
   if(before.inventory&&globalThis.EmberwildItems)EmberwildItems.restore(before.inventory);
   for(const k of Object.keys(h.materials))delete h.materials[k];
   Object.assign(h.materials,before.materials);
   toast(e.message);return false;
  }finally{busy=false;}
  keepRender();toast(`製作完成：${BLESSING_ITEM} ×${q.output}`);return true;
 };
 function blessingCraftingHTML(){
  const q=blessingQuote(),q1=blessingQuote(1),n=blessingAmount;
  const needLine=BLESSING_RECIPE.map(r=>`${r.material} ×${r.qty}`).join(' ＋ ');
  const ownedLine=q.rows.map(r=>`${esc(r.material)} ${r.have.toLocaleString()}/${r.needTotal.toLocaleString()}`).join(' · ');
  const btns=n===1
   ? `<button type="button" class="primary" onclick="craftGoddessBlessingWilderness(1)" ${q1.ok?'':'disabled'}>製作 1 個</button>`
   : `<button type="button" onclick="craftGoddessBlessingWilderness(1)" ${q1.ok?'':'disabled'}>製作 1 個</button><button type="button" class="primary" onclick="craftGoddessBlessingWilderness()" ${q.ok?'':'disabled'}>製作 ${n} 個</button>`;
  return `<section class="panel crafting-blessing"><h2>${BLESSING_ITEM}</h2>${itemSlotHTML('material',BLESSING_ITEM,{count:materialCount(BLESSING_ITEM),context:'inventory'})}<p>將無名密林（第一張地圖）的技能裝備與 BOSS 製作裝備數值升級至 Lv.10，怪物掉落的普通裝備不適用。請於強化工坊「女神恩賜」分頁使用，每次須額外消耗 50,000 金幣。</p><p>每次需要：${needLine} → ${BLESSING_ITEM} ×1</p><p>持有：${ownedLine} · 可製作 ${q.max.toLocaleString()} 個</p><label>製作數量 <input aria-label="女神恩賜製作數量" type="number" min="1" max="${Math.max(1,q.max)}" value="${n}" onchange="setBlessingCraftingAmount(this.value)"></label><button type="button" onclick="setBlessingCraftingAmount('max')" ${q.max?'':'disabled'}>最大數量</button><p aria-live="polite">預計產出：${BLESSING_ITEM} ×${q.output}</p><div class="actions">${btns}<button type="button" onclick="openEnhanceWindow(null,'blessing')">前往強化工坊</button></div></section>`;
 }
 globalThis.craftingView=function(){
  const tabs=`<div class="actions" role="group" aria-label="製作分類">${[['materials','素材製作'],['boss','BOSS 裝備製作']].map(([id,label])=>`<button type="button" aria-pressed="${section===id}" class="${section===id?'primary':''}" onclick="setCraftingSection('${id}')">${label}</button>`).join('')}</div>`;
  if(section==='boss')return tabs+bossCraftView();const r=recipe(),q=quote();
  const craftButtons=amount===1
    ? `<button type="button" class="primary" onclick="craftEtherIron(1)" ${quote(1).ok?'':'disabled'}>製作 1 次</button>`
    : `<button type="button" onclick="craftEtherIron(1)" ${quote(1).ok?'':'disabled'}>製作 1 次</button><button type="button" class="primary" onclick="craftEtherIron()" ${q.ok?'':'disabled'}>製作 ${amount} 次</button>`;
  return heading('CRAFTING / 製作','素材製作')+tabs+`<section class="panel crafting-materials"><h2>以太鍛鐵</h2>${itemSlotHTML('material','以太鍛鐵',{count:materialCount('以太鍛鐵'),context:'inventory'})}<p>將粉塵與鍛鐵凝聚為高階強化材料，即時完成。</p><p>每次需要：粉塵 ×${r.dust} ＋ 鍛鐵 ×${r.ore} → 以太鍛鐵 ×${r.quantity}</p><p>持有粉塵 ${materialCount('粉塵').toLocaleString()} · 鍛鐵 ${materialCount('鍛鐵').toLocaleString()} · 可製作 ${q.max.toLocaleString()} 次</p><label>製作數量 <input aria-label="製作數量" type="number" min="1" max="${Math.max(1,q.max)}" value="${amount}" onchange="setCraftingAmount(this.value)"></label><button type="button" onclick="setCraftingAmount('max')" ${q.max?'':'disabled'}>最大數量</button><p aria-live="polite">總消耗：粉塵 ×${q.dust} ＋ 鍛鐵 ×${q.ore} · 預計產出：以太鍛鐵 ×${q.output}</p><div class="actions">${craftButtons}</div></section>`+blessingCraftingHTML()+gemCraftingHTML();
 };
})();
