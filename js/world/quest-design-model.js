/* Shared, versioned quest contract. The standalone editor embeds this file verbatim. */
(function(root){
  'use strict';
  const copy=v=>JSON.parse(JSON.stringify(v)),ID=/^[a-zA-Z0-9_-]{1,80}$/,TYPES=['material','potion','item','kill','totalKills','region','bossKill','eliteKill','nearKill','salvage','enhance'];
  const int=(v,min=0,max=1e9)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
  const text=(v,max=80)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[<>\u0000-\u001f]/.test(v)&&!['__proto__','constructor','prototype'].includes(v);
  const reward=()=>({gold:0,goldPerTier:0,ore:0,orePerTier:0,dust:0,randomGems:0,gemCounts:{},materials:[],potions:[],items:[],gear:[],choice:'all',gearChance:.5});
  const objective=(type='material',key='黏稠凝膠',quantity=1)=>({type,key,quantity,quantityMax:quantity,perTier:0,consume:['material','potion','item'].includes(type)});
  const entry=(id,title)=>({id,title,description:'',enabled:true,weight:1,mapIndices:[],prerequisites:[],objectives:[objective()],rewards:reward()});
  function defaults(legacy={}){
    const mkSide=(id,title,npc,description,acceptDialogue,completeDialogue,objectives,rewards,prerequisites=[])=>{
      const q=entry(id,title);q.npc=npc;q.description=description;q.acceptDialogue=acceptDialogue;q.completeDialogue=completeDialogue;q.prerequisites=prerequisites;q.objectives=objectives;q.rewards={...reward(),...rewards};return q;
    };
    const side=[
      mkSide('slime_gel','滲水的藥膏罐','營地藥師','在無名密林收集 5 份黏稠凝膠，交給營地藥師調配防水藥膏。','林子這陣子濕氣重，大夥身上的擦傷老是好不了。幫我弄五份苔原史萊姆的凝膠回來吧，混進草藥裡能敷得牢些。','這幾份夠清亮，也沒混進爛葉子。拿去，這點工錢和料子你收好。',[objective('material','黏稠凝膠',5)],{gold:Math.round(legacy.side?.[0]?.gold??60),ore:Math.round(legacy.side?.[0]?.ore??3),dust:3,randomGems:Math.round(legacy.side?.[0]?.gem??1)}),
      mkSide('wolves','林道巡夜的隱患','巡林老獵手','擊敗 8 頭林間野狼，並帶回 4 顆完整狼牙交給巡林老獵手。','昨晚狼群都摸到營地柵欄外頭了，膽子越來越大。順路幫我教訓幾頭林間野狼，再挑四顆沒崩口的狼牙帶回來，我好掛在路口鎮一鎮。','牙口夠利，看來這回真是把領頭的幾頭都打怕了。夜裡總算能少點一根火把，謝啦。',[objective('kill','完整狼牙',8),objective('material','完整狼牙',4)],{gold:Math.round(legacy.side?.[1]?.gold??90),ore:Math.round(legacy.side?.[1]?.ore??5),dust:5,randomGems:Math.round(legacy.side?.[1]?.gem??1)}),
      mkSide('treant_core','枯枝與新芽','營地木匠','收集 3 塊活性樹芯與 2 瓶治療藥水(小)，送去給趕工修車的營地木匠。','前兩天修補貨車軸心，才發現尋常木料撐不住林裡的爛泥路。替我找三塊迷路樹精的活性樹芯，再順手帶兩瓶小瓶治療藥水來，我手背被木刺劃得實在使不上勁。','好傢伙，這樹芯裡頭還帶著生氣呢，車軸這回肯定結實。藥水也來得正好，總算不用單手敲釘子了。',[objective('material','活性樹芯',3),objective('potion','heal_small',2)],{gold:Math.round(legacy.side?.[2]?.gold??130),ore:Math.round(legacy.side?.[2]?.ore??8),dust:8,randomGems:Math.round(legacy.side?.[2]?.gem??1)}),
      mkSide('forest_elite','霧裡的不速之客','商隊哨兵','在無名密林擊敗 2 頭菁英魔物，替營地哨兵排除林道威脅。','林子深處最近老有幾頭體格特別壯的傢伙四處晃悠，尋常哨兵根本攔不住。要是你在探索時撞上了，幫大夥兒放倒兩頭吧。','那幾頭棘手的傢伙真被你解決了？怪不得今早巡邏的人回來說林道安靜了不少。這份謝禮你一定得收下。',[objective('eliteKill','map-nameless-forest',2)],{gold:180,ore:10,dust:10,randomGems:1},['wolves']),
      mkSide('ancient_ring','古木的低語','老伐木工','擊敗無名密林首領古木守望者，並帶回 1 片古木年輪交給老伐木工。','林子最裡頭那棵古木守望者活了不知多少年，最近連它的根系都在發狂。你若真有本事放倒它，替我取一片古木年輪回來，我想親眼看看這片林子到底變了多少。','紋路竟然在最外圈全扭成一團了……看來這場異變比大夥想的還要深。辛苦你跑這一趟，這些東西留在我這老頭子手裡也沒用，全交給你吧。',[objective('bossKill','map-nameless-forest',1),objective('material','古木年輪',1)],{gold:300,ore:15,dust:15,randomGems:2},['treant_core'])
    ];
    const make=(id,title,description,type,key,n,max=n)=>{const q=entry(id,title);q.objectives=[{...objective(type,key,n),quantityMax:max}];q.rewards=reward();q.description=description;return q;};
    const expanded=[
      make('daily_hunt','清理林間魔物','最近巡邏路線上魔物出沒頻繁，順路清除幾頭替大夥減輕壓力。','nearKill','@nearLevel',12,20),
      make('daily_salvage','拆解舊裝備','把用不上的裝備送去分解，回收鍛鐵與粉塵補齊營地庫存。','salvage','',3,5),
      make('daily_enhance','打磨趁手兵器','進工坊幫裝備做幾次強化，戰前先把傢伙打理利索。','enhance','',1,2),
      make('daily_explore','募集在地材料','營地雜務正缺目前探索區域的魔物素材，有多餘的就交過來換酬勞吧。','material','@currentMap',6,10),
      make('daily_potion','補充傷藥庫存','醫療帳棚的基礎治療藥水見底了，勻幾瓶小瓶藥水給傷員備用。','potion','heal_small',2,3)
    ];
    return {version:1,daily:{version:2,enabled:true,entries:expanded,materialRewards:materialRewards()},side};
  }
  function materialRewards(){return [{key:'鍛鐵',min:4,max:8},{key:'粉塵',min:3,max:6}];}
  function migrate(d){const out=copy(d);if(!out||!out.daily||!Array.isArray(out.daily.entries))return out;if(out.daily.version!==2){const def=defaults();const builtin=new Set(['daily_explore','daily_potion']);out.daily.entries=[...def.daily.entries,...out.daily.entries.filter(q=>!builtin.has(q.id))];out.daily.version=2;out.daily.materialRewards=materialRewards();}
    // Quests have no level range, level objectives or XP rewards; those fields in older documents are dropped.
    for(const q of [...out.daily.entries,...(Array.isArray(out.side)?out.side:[])]){if(!q||typeof q!=='object')continue;delete q.minLevel;delete q.maxLevel;if(q.rewards&&typeof q.rewards==='object')delete q.rewards.xp;if(Array.isArray(q.objectives))q.objectives=q.objectives.filter(o=>o?.type!=='level');}
    return out;}
  function objectivesIssues(rows,{daily=false,resolved=false,mapCount=1000,mapIds,items}={}){
    // 地圖引用可寫地圖 id，或舊的位置數字；-1 表示全部地區（不適用於開放地圖）。
    const mapOk=k=>int(k,0,mapCount-1)||typeof k==='string'&&(Array.isArray(mapIds)?mapIds.includes(k):/^[a-z][a-z0-9-]{0,59}$/.test(k));
    const errors=[];
    if(!Array.isArray(rows)||!rows.length||rows.length>16)return ['需求必須有 1～16 項'];
    const seen=new Set();
    for(const o of rows){
      if(!o||!TYPES.includes(o.type)||!int(o.quantity,1,1000000)||!int(o.quantityMax,o.quantity,1000000)||!int(o.perTier,0,10000)||typeof o.consume!=='boolean'){errors.push('需求類型、數量或消耗設定無效');continue;}
      const inventory=['material','potion','item'].includes(o.type);
      if(!inventory&&o.consume)errors.push('進度型需求不能消耗');
      if((!daily||resolved)&&(o.quantityMax!==o.quantity||o.perTier!==0))errors.push('支線或已抽取需求使用固定數量');
      if(o.type==='region'&&o.quantity!==1)errors.push('開放地圖需求數量固定為 1');
      if(['region','bossKill','eliteKill'].includes(o.type)&&!(mapOk(o.key)||o.key===-1&&o.type!=='region'))errors.push('需求地圖不存在');
      if(['material','potion','item','kill'].includes(o.type)&&!text(o.key))errors.push('需求名稱或 ID 無效');
      if(['totalKills','salvage','enhance'].includes(o.type)&&o.key!=='')errors.push('全怪擊殺與作業需求不指定品項');
      if(o.type==='nearKill'&&(!text(o.key)||(!resolved&&o.key!=='@nearLevel')))errors.push('附近怪物需求必須使用 @nearLevel');
      if(o.type==='nearKill'&&resolved&&(!int(o.levelMin,1,1000)||!int(o.levelMax,o.levelMin,1000)||o.key==='@nearLevel'))errors.push('附近怪物等級快照無效');
      if(o.progress!==undefined&&(!['nearKill','salvage','enhance'].includes(o.type)||!int(o.progress,0,1000000)))errors.push('任務進度無效');
      if(['nearKill','salvage','enhance'].includes(o.type)&&!daily)errors.push('作業與附近怪物需求只支援每日委託');
      if(o.key==='@currentMap'&&(o.type!=='material'||!daily||resolved))errors.push('本地素材只支援每日委託範本');
      if(items&&['potion','item'].includes(o.type)){const item=items.find(i=>i.id===o.key);if(!item||o.type==='potion'&&item.type!=='healPotion'||o.type==='item'&&item.type==='healPotion')errors.push('需求道具引用不存在或類型不符');}
      const key=o.type+':'+o.key;if(seen.has(key))errors.push('同一需求不可重複');seen.add(key);
    }return errors;
  }
  function rewardIssues(r,{items}={}){
    if(!r||typeof r!=='object')return ['獎勵設定無效'];const errors=[];
    for(const k of ['gold','goldPerTier','ore','orePerTier','dust','randomGems'])if(!int(r[k],0,k==='randomGems'?1000:['gold','ore','dust'].includes(k)?1e12:1e9))errors.push('獎勵 '+k+' 必須為非負整數');
    if(Array.isArray(r.gemCounts))r.gemCounts=Object.fromEntries(r.gemCounts.map((n,i)=>[(globalThis.EmberwildGemIds||require('../items/gem-ids.js')).idOf(i),n]).filter(([,n])=>n>0)); // index-ok: 舊資料的寶石位置轉 id
  if(!r.gemCounts||typeof r.gemCounts!=='object'||Array.isArray(r.gemCounts)||Object.entries(r.gemCounts).some(([k,n])=>!(globalThis.EmberwildGemIds||require('../items/gem-ids.js')).isId(k)||!int(n,0,1000)))errors.push('指定寶石獎勵無效');
    if(!['all','gearOrGems'].includes(r.choice)||!Number.isFinite(r.gearChance)||r.gearChance<0||r.gearChance>1)errors.push('獎勵抽選機率無效');
    for(const kind of ['materials','potions','items']){
      const rows=r[kind];if(!Array.isArray(rows)||rows.length>16){errors.push('獎勵清單無效：'+kind);continue;}
      const seen=new Set();for(const x of rows){if(!x||!text(x.key)||!int(x.quantity,1,1000000)||seen.has(x.key))errors.push('獎勵數量、名稱或重複引用無效：'+kind);seen.add(x?.key);
        if(items&&kind!=='materials'){const item=items.find(i=>i.id===x?.key);if(!item||(kind==='potions')!==(item.type==='healPotion'))errors.push('獎勵道具不存在或類型不符：'+x?.key);}}
    }
    if(!Array.isArray(r.gear)||r.gear.length>8)errors.push('裝備獎勵清單無效');else for(const g of r.gear)if(!g||!int(g.quantity,1,10)||!int(g.slot,-1,3)||!int(g.rar,0,3)||!int(g.job,-1,3)||!Number.isFinite(g.legendaryChance)||g.legendaryChance<0||g.legendaryChance>1)errors.push('裝備獎勵無效');
    if(r.choice==='gearOrGems'&&(!r.gear?.length||!(r.randomGems>0||Object.values(r.gemCounts||{}).some(n=>n>0))))errors.push('裝備／寶石二選一需同時設計兩種獎勵');
    return errors;
  }
  function issues(d,context={}){
    const errors=[];if(!d||d.version!==1||!d.daily||typeof d.daily.enabled!=='boolean'||!Array.isArray(d.daily.entries)||d.daily.entries.length>150||!Array.isArray(d.side)||d.side.length>120)return ['委託設計版本或清單無效'];
    if(d.daily.version!==2||!Array.isArray(d.daily.materialRewards)||!d.daily.materialRewards.length||d.daily.materialRewards.length>16||d.daily.materialRewards.some(x=>!text(x.key)||!int(x.min,1,1000)||!int(x.max,x.min,1000)))errors.push('每日隨機素材獎勵無效');
    const ids=new Set(),sideIds=new Set(d.side.map(q=>q?.id));
    for(const [kind,rows] of [['每日委託',d.daily.entries],['支線',d.side]])for(const q of rows){
      const prefix=kind+' '+(q?.id||'未命名')+'：',add=s=>errors.push(prefix+s);
      if(!q||typeof q.id!=='string'||!ID.test(q.id)||ids.has(q.id)){add('ID 無效或重複');continue;}ids.add(q.id);
      if(!text(q.title,80)||typeof q.description!=='string'||q.description.length>2000||/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(q.description)||typeof q.enabled!=='boolean')add('名稱、說明或啟用設定無效');
      if(q.npc!==undefined&&(typeof q.npc!=='string'||q.npc.length>40||/[<>\u0000-\u001f]/.test(q.npc)))add('委託人名稱無效');
      for(const [field,label] of [['acceptDialogue','委託對白'],['completeDialogue','交付對白']])if(q[field]!==undefined&&(typeof q[field]!=='string'||q[field].length>600||/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(q[field])))add(label+'無效');
      if(!Number.isFinite(q.weight)||q.weight<=0||q.weight>1000000)add('抽選權重無效');
      if(!Array.isArray(q.mapIndices)||q.mapIndices.length>100||new Set(q.mapIndices).size!==q.mapIndices.length||q.mapIndices.some(i=>!(int(i,0,(context.mapCount??1000)-1)||typeof i==='string'&&(Array.isArray(context.mapIds)?context.mapIds.includes(i):/^[a-z][a-z0-9-]{0,59}$/.test(i)))))add('出現地圖無效');
      if(!Array.isArray(q.prerequisites)||q.prerequisites.length>32||new Set(q.prerequisites).size!==q.prerequisites.length||q.prerequisites.some(id=>!sideIds.has(id)||id===q.id))add('前置支線不存在、自我引用或重複');
      for(const e of objectivesIssues(q.objectives,{...context,daily:kind==='每日委託'}))add(e);
      for(const e of rewardIssues(q.rewards,context))add(e);
    }
    const byId=new Map(d.side.map(q=>[q?.id,q])),visited=new Set(),active=new Set();
    function visit(id){if(active.has(id)){errors.push('支線前置條件形成循環：'+id);return;}if(visited.has(id))return;visited.add(id);active.add(id);const deps=byId.get(id)?.prerequisites;for(const p of Array.isArray(deps)?deps:[])if(byId.has(p))visit(p);active.delete(id);}
    for(const id of byId.keys())visit(id);return [...new Set(errors)];
  }
  function validate(d,context={}){d=migrate(d);const e=issues(d,context);if(e.length)throw Error(e.join('；'));return copy(d);}
  function eligible(q,{map,claimed}){return q.enabled&&(!q.mapIndices.length||q.mapIndices.includes(map))&&q.prerequisites.every(id=>claimed.includes(id));}
  function weighted(rows,rng=Math.random){const total=rows.reduce((n,q)=>n+q.weight,0);if(!total)return null;let roll=rng()*total;for(const q of rows){roll-=q.weight;if(roll<0)return q;}return rows.at(-1);}
  function validSnapshot(q){return !!q&&q.designVersion===1&&typeof q.templateId==='string'&&ID.test(q.templateId)&&text(q.title,80)&&typeof q.description==='string'&&q.description.length<=2000&&!/[<>]/.test(q.description)&&typeof q.done==='boolean'&&objectivesIssues(q.objectives,{daily:true,resolved:true}).length===0&&rewardIssues(q.rewards).length===0&&q.rewards.choice==='all'&&q.rewards.goldPerTier===0&&q.rewards.orePerTier===0&&q.rewards.gear.every(g=>g.tier>0&&g.slot>=0&&g.job>=0&&g.legendaryChance===0);}
  const api={copy,TYPES,ID,reward,objective,entry,defaults,migrate,materialRewards,issues,validate,eligible,weighted,validSnapshot};root.EmberwildQuestDesign=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
