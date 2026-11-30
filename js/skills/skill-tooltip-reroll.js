
(()=>{

  const autoRerollJobs=new Map();
  const autoRerollDelay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  function autoRerollJobKey(id){const g=findGear(id);return g?affixDraftKey(g):'shared:'+id;}
  function autoRerollTitle(meta){
    if(!meta)return '費用已扣除';
    const spent=`共花費 ${meta.gold} 金幣／${meta.dust} 粉塵`;
    if(meta.running)return `自動洗鍊第 ${meta.attempts} 次 · 未達${AFFIX_RANK[meta.target]}以上 · 1 秒後繼續 · ${spent}`;
    if(meta.reached)return `自動洗鍊 ${meta.attempts} 次 · 已達${AFFIX_RANK[meta.target]}以上 · ${spent}`;
    if(meta.stopped)return `自動洗鍊 ${meta.attempts} 次 · 已手動停止 · ${spent}`;
    if(meta.saveFailed)return `自動洗鍊 ${meta.attempts} 次 · 儲存失敗，已停止 · ${spent}`;
    return `自動洗鍊 ${meta.attempts} 次 · 資源不足，未達${AFFIX_RANK[meta.target]} · ${spent}`;
  }

  inlineAffixComparison=function(g){
    const key=affixDraftKey(g),draft=inlineAffixDrafts.get(key);if(!draft)return affixLockControls(g);
    const meta=autoRerollMeta.get(key),job=autoRerollJobs.get(key),running=!!job&&!job.stopped;
    const actions=running
      ?`<button class="danger" onclick="stopAutoReroll('${g.id}')">停止自動洗鍊</button><span class="small">目前結果會保留；停止後可選擇採用或保留原詞條。</span>`
      :`<button class="primary" onclick="resolveInlineAffix('${g.id}',true)">採用新詞條</button><button onclick="resolveInlineAffix('${g.id}',false)">保留原詞條</button>`;
    return `<section class="inline-affix-comparison${running?' auto-reroll-running':''}"><h3>洗鍊結果${meta?` <span class="auto-reroll-status">${esc(autoRerollTitle(meta))}</span>`:''}</h3><div class="affix-compare-columns"><div><b>目前詞條</b>${g.affix.map(a=>affixHTML(a,g)).join('')||'<p>無詞條</p>'}</div><div><b>${running?'本次結果':'新詞條'}</b>${draft.map(a=>affixHTML(a,g)).join('')}</div></div><div class="actions">${actions}</div></section>`;
  };

  function stopAutoReroll(id){
    const g=findGear(id);if(!g)return;
    const key=affixDraftKey(g),job=autoRerollJobs.get(key);if(!job)return toast('這件裝備目前沒有自動洗鍊');
    job.stopped=true;autoRerollJobs.delete(key);
    const meta=autoRerollMeta.get(key);if(meta){meta.running=false;meta.stopped=true;}
    render();toast(`已停止自動洗鍊；目前保留第 ${meta?.attempts||0} 次結果`);
  }
  globalThis.stopAutoReroll=stopAutoReroll;

  async function runAutoReroll(job){
    const {id,targetRank,hero,key}=job;
    while(!job.stopped){
      if(!party?.members?.includes(hero)){job.stopped=true;break;}
      const g=withHero(hero,()=>findGear(id));if(!g){job.stopped=true;break;}
      const cost=withHero(hero,()=>rerollCostFor(g));
      if(hero.gold<cost.gold||hero.dust<cost.dust)break;
      const previous={gold:hero.gold,dust:hero.dust,rerolled:g.rerolled,draft:inlineAffixDrafts.get(key),meta:autoRerollMeta.get(key)};
      const draft=withHero(hero,()=>rollAffixes(g));
      job.attempts++;
      job.gold+=cost.gold;job.dust+=cost.dust;
      hero.gold-=cost.gold;hero.dust-=cost.dust;g.rerolled=true;
      inlineAffixDrafts.set(key,draft);
      const reached=draft.some(a=>(a.rank??0)>=targetRank);
      autoRerollMeta.set(key,{attempts:job.attempts,target:targetRank,reached,running:!reached,stopped:false,gold:job.gold,dust:job.dust});
      const saved=withHero(hero,()=>save());
      if(!saved){
        hero.gold=previous.gold;hero.dust=previous.dust;
        if(previous.rerolled===undefined)delete g.rerolled;else g.rerolled=previous.rerolled;
        if(previous.draft===undefined)inlineAffixDrafts.delete(key);else inlineAffixDrafts.set(key,previous.draft);
        if(previous.meta===undefined)autoRerollMeta.delete(key);else autoRerollMeta.set(key,previous.meta);
        job.gold-=cost.gold;job.dust-=cost.dust;job.attempts--;
        autoRerollMeta.set(key,{attempts:job.attempts,target:targetRank,reached:false,running:false,stopped:false,saveFailed:true,gold:job.gold,dust:job.dust});
        autoRerollJobs.delete(key);render();return;
      }
      render();
      if(reached){
        autoRerollJobs.delete(key);
        const meta=autoRerollMeta.get(key);if(meta)meta.running=false;
        render();toast(`自動洗鍊 ${job.attempts} 次，已出現${AFFIX_RANK[targetRank]}以上詞條`);return;
      }
      await autoRerollDelay(1000);
    }
    if(job.stopped)return;
    autoRerollJobs.delete(key);
    const meta=autoRerollMeta.get(key);
    if(meta){meta.running=false;meta.stopped=false;}
    render();toast(job.attempts?`資源不足：已洗鍊 ${job.attempts} 次，尚未出現${AFFIX_RANK[targetRank]}以上詞條`:'金幣或粉塵不足');
  }

  autoReroll=function(id,targetRank){
    const g=findGear(id);if(!g)return;targetRank=Number(targetRank);if(![2,3].includes(targetRank))return;
    const key=affixDraftKey(g);if(autoRerollJobs.has(key))return toast('這件裝備正在自動洗鍊');
    if(inlineAffixDrafts.has(key))return toast('請先採用或保留這件裝備的詞條');
    if(g.affixLock!==undefined)return toast('自動洗鍊不支援鎖定詞條，請先取消鎖定');
    const cost=rerollCostFor(g);if(state.gold<cost.gold||state.dust<cost.dust)return toast('金幣或粉塵不足');
    const job={id,targetRank,hero:state,key,attempts:0,gold:0,dust:0,stopped:false};
    autoRerollJobs.set(key,job);
    setTimeout(()=>{if(autoRerollJobs.get(key)===job)void runAutoReroll(job);},0);
  };

  const skillRerollResolveBase=resolveInlineAffix;
  resolveInlineAffix=function(id,accept){
    const key=autoRerollJobKey(id);if(autoRerollJobs.has(key))return toast('請先停止自動洗鍊');
    return skillRerollResolveBase(id,accept);
  };
  if(typeof resetSession==='function'){
    const skillRerollResetBase=resetSession;
    resetSession=function(...args){for(const job of autoRerollJobs.values())job.stopped=true;autoRerollJobs.clear();return skillRerollResetBase(...args);};
  }
  if(state)render();
})();
