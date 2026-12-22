/* Equipment enhancement rules (v0.266: fixed white values). One table holds, for each target level, the material cost,
   the success rate, what a failure does and the cumulative fixed gain to the item's BASE attack / HP / defense, per
   equipment profile: weapon (attack), armor (HP / defense), attackHp (off-hands and accessories) and defense (an off-hand
   whose base is defense). A gain only applies to base stats the item already has. Random affixes, gems, skills and fixed
   effects are not enhanced.
   The published cap is +5 (maxLevel); every level up to it always succeeds. Rows +6～+12 keep their cost, success rate
   and failure result, but their gains are null: no item can be enhanced past the last level with gains.
   Cost by item level: the listed materials × ceil(裝等 / costLevelStep).
   Companion tokens use the same fixed gains: flat attack / HP use the attackHp profile, flat defense the defense profile.
   An attempt that can destroy the item asks for confirmation first. Materials are spent on every attempt. */
(()=>{
  'use strict';
  /* The table lives in the balance data: balanceSettings.equipment.enhance.levels (one row per target level: cost
     {dust, ore, ether}, successRate, failure none/drop/destroy, failureLevel for drop, stats {weapon, armor, attackHp,
     defense} or null, tokenBonus or null), costLevelStep and maxLevel. An item or its template may lower the cap with
     maxEnhanceLevel. */
  const settings=()=>GAMEPLAY_SETTINGS.equipment?.enhance||{};
  const levels=()=>Array.isArray(settings().levels)?settings().levels:[];
  const tableRow=r=>r&&{cost:{dust:r.cost?.dust||0,ore:r.cost?.ore||0,ether:r.cost?.ether||0},rate:Number(r.successRate)||0,fail:r.failure==='destroy'?'destroy':r.failure==='drop'?Math.max(0,Math.floor(Number(r.failureLevel)||0)):null,stats:r.stats&&typeof r.stats==='object'?r.stats:null,tokenBonus:Number.isFinite(r.tokenBonus)?r.tokenBonus:null};
  const PROFILES=['weapon','armor','attackHp','defense'];
  // The global cap: maxLevel, but never past the last row with gains.
  const maxLevel=()=>{const cap=Math.max(0,Math.min(levels().length,Math.floor(Number(RULES.enhanceMax)||0)));let n=0;while(n<cap&&levels()[n]?.stats)n++;return n;};
  // An item's cap: the global cap, lowered by the item's or its template's maxEnhanceLevel.
  const itemMax=g=>{const own=[g?.maxEnhanceLevel,typeof itemForm==='function'&&g&&g.boss===undefined&&Number.isInteger(g.form)?itemForm(g)?.maxEnhanceLevel:undefined].filter(Number.isInteger);return Math.max(0,Math.min(maxLevel(),...own));};
  const validate=validateGameplaySettings;
  validateGameplaySettings=function(cfg){
    const out=validate(cfg),e=out.equipment.enhance,rows=e.levels;
    if(!Number.isInteger(e.costLevelStep)||e.costLevelStep<1||e.costLevelStep>999)throw Error('強化材料倍增的裝等間隔必須是 1 以上的整數');
    if(!Array.isArray(rows)||!rows.length)throw Error('強化表不可為空');
    if(e.maxLevel>rows.length)throw Error('強化上限不可超過強化表的列數');
    rows.forEach((r,i)=>{const at='強化表 +'+(i+1)+'：';
      if(r.level!==i+1)throw Error(at+'等級必須依序為 '+(i+1));
      for(const k of ['dust','ore','ether'])if(!Number.isInteger(r.cost?.[k])||r.cost[k]<0)throw Error(at+'材料數量必須是非負整數');
      if(!Number.isFinite(r.successRate)||r.successRate<0||r.successRate>1)throw Error(at+'成功率需介於 0～1');
      if(!['none','drop','destroy'].includes(r.failure))throw Error(at+'失敗結果必須是 none、drop 或 destroy');
      if(r.failure==='none'&&r.successRate<1)throw Error(at+'成功率低於 100% 時必須設定失敗結果');
      if(r.failure==='drop'&&(!Number.isInteger(r.failureLevel)||r.failureLevel<0||r.failureLevel>i))throw Error(at+'失敗後的等級必須介於 +0 與 +'+i);
      if(r.stats!==null&&(typeof r.stats!=='object'||Array.isArray(r.stats)||PROFILES.some(p=>typeof r.stats[p]!=='object'||!r.stats[p]||Object.entries(r.stats[p]).some(([k,v])=>!['atk','hp','def'].includes(k)||!Number.isInteger(v)||v<0))))throw Error(at+'強化白值必須是 null，或含 weapon、armor、attackHp、defense 的非負整數');
      if(i<e.maxLevel&&r.stats===null)throw Error(at+'強化上限以內的等級必須設定強化白值');
      if(r.tokenBonus!==null&&(!Number.isFinite(r.tokenBonus)||r.tokenBonus<0||r.tokenBonus>100))throw Error(at+'信物加成無效');
      if(i<e.maxLevel&&r.tokenBonus===null)throw Error(at+'強化上限以內的等級必須設定信物加成');});
    if(out.equipment.exclusiveEnhance&&out.equipment.exclusiveEnhance.quantityByLevel.length!==rows.length)throw Error('專屬素材消耗量的列數必須與強化表相同');
    return out;
  };
  const isToken=g=>!!g&&globalThis.EmberwildTokens?.isToken(g);
  const row=level=>{const n=Math.floor(Number(level)||0);return n>=1&&n<=levels().length?tableRow(levels()[n-1]):null;};
  const bonusAt=plus=>plus>0?row(plus)?.tokenBonus||0:0;
  const enhanceable=g=>!!g&&g.canEnhance!==false;
  // Cost multiplier from the item level (裝等): 1～5 ×1, 6～10 ×2, 11～15 ×3...
  const levelMultiplier=g=>Math.max(1,Math.ceil((Number(typeof gearRequiredLevel==='function'?gearRequiredLevel(g):g?.equipmentLevel)||1)/Math.max(1,Number(settings().costLevelStep)||5)));
  /* v0.206: monster-exclusive equipment (catalogue key form:4:* or a BOSS template boss:<region>) also spends the material
     bound to it in balanceSettings.equipment.exclusiveEnhance.bindings, quantityByLevel[target-1] per attempt. */
  const exclusiveKey=g=>!g||isToken(g)?null:g.boss!==undefined?'boss:'+g.boss:g.formJob===4&&Number.isInteger(g.form)?(EmberwildDropRework.formKey(4,g.slot,g.form)||'form:4:'+g.slot+':'+g.form):null;
  function exclusiveCost(g,target){
    const key=exclusiveKey(g);if(!key)return null;const cfg=GAMEPLAY_SETTINGS.equipment?.exclusiveEnhance,b=cfg?.bindings?.find(x=>x.equipment===key);if(!b)return null;
    return {material:b.material,monster:b.monster,quantity:Math.max(0,Math.floor(Number(cfg.quantityByLevel?.[target-1])||0))};
  }
  const costOf=g=>{const target=(g?.plus||0)+1,r=row(target),m=levelMultiplier(g),x=exclusiveCost(g,target);return {ore:(r?.cost.ore||0)*m,dust:(r?.cost.dust||0)*m,ether:(r?.cost.ether||0)*m,...(x&&x.quantity?{exclusive:x}:{})};};
  const failText=f=>f===null?'—':f==='destroy'?'裝備損毀':'退至 +'+f;
  const pct=n=>Math.round(n*100)+'%';

  /* Companion tokens follow the gear rule: base values × quality are rounded to whole numbers, and enhancement adds the
     table's fixed gains to the flat attack / HP / defense the token already has (attackHp profile for attack and HP,
     defense profile for defense). Other attributes and the special ability are not enhanced. */
  const TK=globalThis.EmberwildTokens;
  const tokenGain=plus=>{const s=plus>0?row(plus)?.stats:null;return {flatAttack:s?.attackHp?.atk||0,flatHp:s?.attackHp?.hp||0,flatDefense:s?.defense?.def||0};};
  const TOKEN_FIXED=['basicElement','allCooldownReduction','skillCooldownReduction'];
  if(TK?.effectsFor){const baseEffects=TK.effectsFor;TK.effectsFor=function(g){const gain=tokenGain(Number(g?.plus)||0);return baseEffects.call(this,{...g,plus:0},0).map(e=>typeof e.value!=='number'||TOKEN_FIXED.includes(e.key)?e:{...e,value:Math.round(e.value)+(gain[e.key]||0)});};}
  const tokenGainText=(g,plus)=>{const now=tokenGain(plus),next=tokenGain(plus+1),has=new Set((g.snapshot?.effects||[]).map(e=>e.key));return [['flatAttack','攻擊'],['flatHp','生命'],['flatDefense','防禦']].filter(([k])=>has.has(k)&&next[k]>now[k]).map(([k,l])=>l+' +'+(next[k]-now[k])).join(' / ')||'這一級沒有增加基礎白值';};

  upgradeMaterials=function(g){return costOf(g);};
  globalThis.upgradeMaterials=upgradeMaterials;
  const have=c=>state.dust>=c.dust&&state.ore>=c.ore&&(state.materials['以太鍛鐵']||0)>=c.ether&&(!c.exclusive||(state.materials[c.exclusive.material]||0)>=c.exclusive.quantity);
  canEnhance=function(g){return enhanceable(g)&&(g.plus||0)<itemMax(g)&&have(costOf(g));};
  globalThis.canEnhance=canEnhance;

  function destroy(g){
    const T=globalThis.__EMBERWILD_TEAMS,M=globalThis.EmberwildTeams;
    if(T&&M)M.clearReferences(T.build(),[g.id]);
    for(const x of party.members){x.equipped=(x.equipped||[]).map(id=>id===g.id?null:id);if(x.tokenId===g.id)x.tokenId=null;}
    globalThis.__EMBERWILD_EQUIPMENT_SKILLS?.refund?.(g,playerHero());
    state.bag=state.bag.filter(x=>x.id!==g.id);
    for(const x of party.members)x.hp=Math.min(x.hp,stats(x).hp);
  }
  const baseEnhance=enhance;
  enhance=function(id){
    const g=findGear(id);if(!g)return baseEnhance(id);
    if(g.canEnhance===false){toast('此裝備不可強化');return false;}
    const plus=g.plus||0,MAX=itemMax(g);if(plus>=MAX){toast('已達 +'+MAX+' 強化上限');return false;}
    const target=plus+1,r=row(target),c=costOf(g);
    if(!have(c)){toast('材料不足：'+upgradeCostText(g));return false;}
    if(r.fail==='destroy'&&!askConfirm(`強化至 +${target} 的成功率為 ${pct(r.rate)}，失敗時「${equipmentDisplayName(g)}」會損毀並消失，無法復原${gearWearer(g.id)?(isToken(g)?'（穿戴中的信物也會損毀）':'（穿戴中的裝備也會損毀）'):''}。\n確定強化？`,()=>enhance(id),{title:'強化失敗會損毀',ok:'確認強化'}))return false;
    const T=globalThis.__EMBERWILD_TEAMS,M=globalThis.EmberwildTeams;T?.capture?.();
    const snap={ore:state.ore,dust:state.dust,ether:state.materials['以太鍛鐵']||0,exclusive:c.exclusive?state.materials[c.exclusive.material]||0:0,plus,bag:state.bag,members:party.members.map(x=>({equipped:[...(x.equipped||[])],tokenId:x.tokenId,hp:x.hp})),build:T&&M?M.copy(T.build()):null,gems:[...(playerHero().gems||[])],progress:party.progressStats?JSON.parse(JSON.stringify(party.progressStats)):null,board:JSON.parse(JSON.stringify(playerHero().board||null))};
    state.dust-=c.dust;state.ore-=c.ore;if(c.ether)state.materials['以太鍛鐵']=snap.ether-c.ether;if(c.exclusive)state.materials[c.exclusive.material]=snap.exclusive-c.exclusive.quantity;
    const ok=Math.random()<r.rate;let result;
    if(ok){g.plus=target;result='success';globalThis.recordEnhancement?.(g.plus);}
    else if(r.fail==='destroy'){destroy(g);result='destroyed';}
    else{g.plus=r.fail;result='failed';}
    if(save()===false){
      state.ore=snap.ore;state.dust=snap.dust;state.materials['以太鍛鐵']=snap.ether;if(!state.materials['以太鍛鐵']&&!snap.ether)delete state.materials['以太鍛鐵'];if(c.exclusive)state.materials[c.exclusive.material]=snap.exclusive;
      g.plus=snap.plus;state.bag=snap.bag;party.members.forEach((x,i)=>{x.equipped=snap.members[i].equipped;x.tokenId=snap.members[i].tokenId;x.hp=snap.members[i].hp;});
      if(snap.build)party.buildSystem=snap.build;playerHero().gems=snap.gems;if(snap.progress)party.progressStats=snap.progress;playerHero().board=snap.board;
      return false;
    }
    if(result==='destroyed')globalThis.pruneGearSelections?.();
    render();
    // The forge effects (js/ui/enhancement-effects.js) show a success from the raised level; a committed failure or
    // destruction is announced explicitly.
    if(result!=='success'&&typeof dispatchEvent==='function'&&typeof CustomEvent==='function')dispatchEvent(new CustomEvent('emberwild:enhancement-result',{detail:{outcome:result==='failed'?'failure':'destroyed',level:target,gearId:id}}));
    toast(result==='success'?`強化成功：+${target}`:result==='destroyed'?`強化失敗：「${equipmentDisplayName(g)}」已損毀`:`強化失敗：退至 +${g.plus}`);
    return result;
  };

  // Forge page text for the selected item.
  function controlsHTML(g){
    if(!g)return '';
    if(isToken(g))return tokenControlsHTML(g);
    if(g.canEnhance===false)return '<p class="small enhance-locked">此裝備不可強化。</p>';
    const plus=g.plus||0,MAX=itemMax(g);
    if(plus>=MAX)return `<p class="gold">已達 +${MAX} 強化上限。</p>`;
    const target=plus+1,r=row(target),now=gearBaseStats(g),next=gearBaseStats({...g,plus:target});
    const gains=['atk','hp','def'].filter(k=>next[k]>now[k]).map(k=>`${{atk:'攻擊',hp:'生命',def:'防禦'}[k]} +${next[k]-now[k]}`).join(' / ')||'這一級沒有增加基礎白值';
    const fail=r.fail===null?'':r.fail==='destroy'?`<p class="enhance-danger">失敗時裝備會損毀並消失（穿戴中與任務裝備也一樣），強化前會再次確認。</p>`:`<p class="small">失敗時：退至 +${r.fail}</p>`;
    return `<p class="green">強化至 +${target}：${gains}</p><p class="small">費用：${itemCostHTML(g)}${levelMultiplier(g)>1?'（裝等 '+gearRequiredLevel(g)+'，材料 ×'+levelMultiplier(g)+'）':''} · 成功率 ${pct(r.rate)}</p>${fail}<button class="${r.fail==='destroy'?'danger':'primary'}" onclick="enhance('${g.id}')" ${canEnhance(g)?'':'disabled'}>強化至 +${target}</button>`;
  }
  // Token forge: flat attack / HP / defense gain the table's fixed values; the special ability is unchanged.
  function tokenControlsHTML(g){
    const plus=g.plus||0,MAX=itemMax(g);
    if(plus>=MAX)return `<p class="gold">已達 +${MAX} 強化上限。</p>`;
    const target=plus+1,r=row(target);
    const fail=r.fail===null?'':r.fail==='destroy'?`<p class="enhance-danger">失敗時信物會損毀並消失（穿戴中的信物也一樣），強化前會再次確認。</p>`:`<p class="small">失敗時：退至 +${r.fail}</p>`;
    return `<p class="green">強化至 +${target}：${tokenGainText(g,plus)}（特殊能力參數不變）</p><p class="small">費用：${itemCostHTML(g)} · 成功率 ${pct(r.rate)}</p>${fail}<button class="${r.fail==='destroy'?'danger':'primary'}" onclick="enhance('${g.id}')" ${canEnhance(g)?'':'disabled'}>強化至 +${target}</button>`;
  }
  function tableHTML(){
    const cost=c=>[c.dust?'粉塵 ×'+c.dust:'',c.ore?'鍛鐵 ×'+c.ore:'',c.ether?'以太鍛鐵 ×'+c.ether:''].filter(Boolean).join('、');
    const gain=(r,p)=>{const x=r.stats?.[p];return x?['atk','hp','def'].filter(k=>x[k]).map(k=>({atk:'攻',hp:'血',def:'防'}[k])+' +'+x[k]).join(' / '):'—';};
    const MAX=maxLevel();
    return `<p class="small">表中為裝等 1～${settings().costLevelStep||5} 的消耗；裝等每高 ${settings().costLevelStep||5} 級，材料增加 1 倍。白值只加在裝備原本就有的基礎屬性上；目前強化上限 +${MAX}。</p><table class="enhance-table"><thead><tr><th>強化目標</th><th>武器</th><th>防具</th><th>副手・飾品</th><th>防禦副手</th><th>每次消耗</th><th>成功率</th><th>失敗結果</th></tr></thead><tbody>${levels().slice(0,MAX).map(tableRow).map((r,i)=>`<tr${r.fail==='destroy'?' class="enhance-danger-row"':''}><td>+${i+1}</td><td>${gain(r,'weapon')}</td><td>${gain(r,'armor')}</td><td>${gain(r,'attackHp')}</td><td>${gain(r,'defense')}</td><td>${cost(r.cost)}</td><td>${pct(r.rate)}</td><td>${failText(r.fail)}</td></tr>`).join('')}</tbody></table>`;
  }
  globalThis.__EMBERWILD_ENHANCE={get table(){return levels().map(tableRow);},get max(){return maxLevel();},itemMax,row,bonusAt,tokenGain,tokenGainText,costOf,exclusiveCost,exclusiveKey,levelMultiplier,enhanceable,controlsHTML,tableHTML};
})();
