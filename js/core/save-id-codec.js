'use strict';
// 存檔以技能 id 為 key（見 CLAUDE.md R5）。
// 執行期仍以陣列保存技能狀態；寫入存檔時 encode，讀取時 decode。
// tables = { core: [[每職業核心技能 id]], support: [[每職業輔助技能 id]] }，陣列位置只在這裡對應。
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;root.EmberwildSaveIds=api;})(globalThis,(root)=>{
  const FORMAT=1;
  const isHero=v=>v&&typeof v==='object'&&!Array.isArray(v)&&Number.isInteger(v.job)&&('skills' in v||'supportLevels' in v);
  const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);

  function idsFor(tables,kind,job){
    const list=tables?.[kind]?.[job];
    if(!Array.isArray(list))throw Error('技能表不存在：'+kind+' '+job);
    return list;
  }
  function toLevels(arr,ids){
    if(!Array.isArray(arr))return arr;
    const out={};
    arr.forEach((n,i)=>{if(n>0&&ids[i])out[ids[i]]=n;}); // index-ok: 執行期陣列轉 id
    return out;
  }
  function toRefs(arr,ids){
    if(!Array.isArray(arr))return arr;
    return arr.map(i=>i===null||i===undefined?null:(ids[i]??null)); // index-ok: 執行期陣列轉 id
  }
  function toMap(arr,ids){
    if(!Array.isArray(arr))return arr;
    const out={};
    arr.forEach((v,i)=>{if(v!==null&&v!==undefined&&ids[i])out[ids[i]]=v;}); // index-ok: 執行期陣列轉 id
    return out;
  }
  function position(ids,id,what){
    if(typeof id!=='string')throw Error(what+'必須是技能 id：'+JSON.stringify(id));
    const i=ids.indexOf(id);
    if(i<0)throw Error(what+'的技能 id 不存在：'+id);
    return i;
  }
  function fromLevels(obj,ids,what){
    if(Array.isArray(obj))throw Error(what+'不可使用陣列');
    if(!plain(obj))return obj;
    const out=Array(ids.length).fill(0);
    for(const [id,n] of Object.entries(obj))out[position(ids,id,what)]=n;
    return out;
  }
  function fromRefs(arr,ids,what){
    if(!Array.isArray(arr))return arr;
    return arr.map(id=>id===null?null:position(ids,id,what));
  }
  function fromMap(obj,ids,what){
    if(Array.isArray(obj))throw Error(what+'不可使用陣列');
    if(!plain(obj))return obj;
    const out=Array(ids.length).fill(null);
    for(const [id,v] of Object.entries(obj))out[position(ids,id,what)]=v;
    return out;
  }

  function encodeHero(h,tables){
    const core=idsFor(tables,'core',h.job),support=idsFor(tables,'support',h.job);
    if('skills' in h&&Array.isArray(h.skills))h.skills=toLevels(h.skills,core);
    // 槽位已存技能 id

    if('sockets' in h&&Array.isArray(h.sockets))h.sockets=toMap(h.sockets,core); // 執行期已是 {技能id: 值}
    if('supportLevels' in h&&Array.isArray(h.supportLevels))h.supportLevels=toLevels(h.supportLevels,support);
    const off=h.disabledCompanionSkills;if(plain(off)){if(Array.isArray(off.core))off.core=toRefs(off.core,core).filter(Boolean);if(Array.isArray(off.support))off.support=toRefs(off.support,support).filter(Boolean);}
    return h;
  }
  function decodeHero(h,tables){
    const core=idsFor(tables,'core',h.job),support=idsFor(tables,'support',h.job);
    if('skills' in h){if(!plain(h.skills))throw Error('技能等級必須是物件');for(const id of Object.keys(h.skills))position(core,id,'技能等級');}
    for(const [field,ids,what] of [['active',core,'主動槽'],['procSlots',core,'觸發槽'],['supportSlots',support,'輔助槽']])if(field in h){if(!Array.isArray(h[field]))throw Error(what+'必須是陣列');for(const id of h[field])if(id!==null)position(ids,id,what);}
    if('sockets' in h){if(!plain(h.sockets))throw Error('寶石插槽必須是物件');for(const id of Object.keys(h.sockets))position(core,id,'寶石插槽');}
    if('supportLevels' in h){if(!plain(h.supportLevels))throw Error('輔助技能等級必須是物件');for(const id of Object.keys(h.supportLevels))position(support,id,'輔助技能等級');}
    const off=h.disabledCompanionSkills;if(plain(off)){if(Array.isArray(off.core))off.core=fromRefs(off.core,core,'夥伴停用技能');if(Array.isArray(off.support))off.support=fromRefs(off.support,support,'夥伴停用輔助技能');}
    return h;
  }
  function eachHero(data,fn){
    const seen=new Set();
    (function walk(v,depth){
      if(!v||typeof v!=='object'||depth>6||seen.has(v))return;
      seen.add(v);
      if(isHero(v))fn(v);
      for(const x of Array.isArray(v)?v:Object.values(v))walk(x,depth+1);
    })(data,0);
    return data;
  }
  // 永久解鎖與付款紀錄的 key：`職業:core|support:技能id`。
  const UNLOCK_KEY=/^(\d+):(core|support):(.+)$/;
  function rekey(obj,fn){
    if(!plain(obj))return obj;
    const out={};
    for(const [k,v] of Object.entries(obj)){const m=UNLOCK_KEY.exec(k),key=m?fn(+m[1],m[2],m[3]):k;if(key!==null)out[key]=v;}
    return out;
  }
  // 執行期核心技能 key 已是技能 id；舊的位置 key 在 encode／decode 時一律換成 id。
  function coreUnlockId(tables,job,ref){
    // 已是 id 的 key 原樣保留：除了職業技能表，裝備、教學、怪物技能也會寫入永久解鎖。
    if(!/^\d+$/.test(ref))return ref;
    const id=idsFor(tables,'core',job)[+ref]; // index-ok: 舊位置 key 轉技能 id
    if(!id)throw Error('解鎖紀錄的技能位置不存在：'+job+':core:'+ref);
    return id;
  }
  function eachUnlockMap(data,fn){
    const perm=data?.buildSystem?.permanent;
    if(!plain(perm))return;
    for(const field of ['unlocks','payments'])if(plain(perm[field]))perm[field]=rekey(perm[field],fn);
  }
  // 存檔裡的夥伴模板（companionProfiles）：core/active/proc 與 support 改存技能 id。
  function eachProfile(data,fn){const box=data?.companionProfiles;if(plain(box))for(const p of Object.values(box))if(plain(p)&&Number.isInteger(p.job))fn(p);}
  function encodeProfile(p,tables){
    const core=idsFor(tables,'core',p.job),support=idsFor(tables,'support',p.job);
    for(const k of ['core','active','proc'])if(Array.isArray(p[k]))p[k]=p[k].map(i=>typeof i==='number'?core[i]??null:i).filter(x=>x!==null); // index-ok: 執行期位置轉 id
    if(Array.isArray(p.support))p.support=p.support.map(i=>typeof i==='number'?support[i]??null:i).filter(x=>x!==null); // index-ok: 執行期位置轉 id
  }
  function decodeProfile(p,tables){
    const core=idsFor(tables,'core',p.job),support=idsFor(tables,'support',p.job);
    for(const k of ['core','active','proc'])if(Array.isArray(p[k]))p[k]=p[k].map(id=>position(core,id,'夥伴模板技能'));
    if(Array.isArray(p.support))p.support=p.support.map(id=>position(support,id,'夥伴模板輔助技能'));
  }

  // 怪物 id 改名（v0.337）：舊存檔裡的位置型怪物 id 與由它組成的掉落 id 一律換成新 id。
  const LEGACY_MONSTER_IDS={map0_mob0:'moss-slime',map0_mob1:'forest-wolf',map0_mob2:'lost-treant',map0_boss:'ancient-warden',map1_mob0:'desert-viper',map1_mob1:'road-bandit',map1_mob2:'sand-vulture',map1_boss:'ruin-golem'};
  const LEGACY_MONSTER_RE=/(^|[^A-Za-z0-9-])(map[01]_(?:mob[0-2]|boss))(?![0-9])/g;
  const renameText=t=>typeof t==='string'&&t.includes('map')?t.replace(LEGACY_MONSTER_RE,(_,pre,id)=>pre+LEGACY_MONSTER_IDS[id]):t;
  function renameLegacyIds(v){
    if(typeof v==='string')return renameText(v);
    if(Array.isArray(v))return v.map(renameLegacyIds);
    if(!plain(v))return v;
    const out={};for(const [k,x] of Object.entries(v))out[renameText(k)]=renameLegacyIds(x);
    return out;
  }
  // 存檔的地圖引用（R5）：party.map、成員 map、委託 map、裝備 region、地區券 map 存地圖 id；執行期仍是位置。
  const isGear=v=>plain(v)&&Number.isInteger(v.slot)&&'region' in v&&'boss' in v;
  const isVoucher=v=>plain(v)&&typeof v.snapshotId==='string'&&'map' in v;
  function eachMapRef(data,fn){
    if(!plain(data))return;
    if('map' in data)data.map=fn(data.map,'party');
    for(const h of Array.isArray(data.members)?data.members:[plain(data)&&Number.isInteger(data.job)?data:null]){
      if(!plain(h))continue;
      if(h!==data&&'map' in h)h.map=fn(h.map,'member');
      for(const q of Array.isArray(h.board?.tasks)?h.board.tasks:[])if(plain(q)&&'map' in q)q.map=fn(q.map,'task');
    }
    (function walk(v){
      if(Array.isArray(v)){v.forEach(walk);return;}
      if(!plain(v))return;
      if(isGear(v)&&v.region!==undefined)v.region=fn(v.region,'gear');
      if(isVoucher(v))v.map=fn(v.map,'voucher');
      for(const x of Object.values(v))if(x&&typeof x==='object')walk(x);
    })(data);
    if(plain(data.bossChallenge)&&typeof data.bossChallenge.mapId==='string'){const i=fn(data.bossChallenge.mapId,'boss');if(Number.isInteger(i))data.bossChallenge.mapIndex=i;}
  }

  // 以地圖為 key 的進度：成就擊殺數、夥伴解鎖的地區與菁英數、以太首殺紀錄（「地圖:難度」）。
  // conv(值) 把位置轉 id（寫入）或 id 轉位置（讀取）；undefined 表示原樣保留，-1 表示地圖已不存在、移除該筆。
  function eachMapKeyed(data,conv){
    if(!plain(data))return;
    const rekey=o=>{if(!plain(o))return o;const out={};for(const [k,v] of Object.entries(o)){const n=/^\d+$/.test(k)?Number(k):k,c=conv(n);if(c===-1)continue;out[c===undefined?k:String(c)]=v;}return out;};
    if(plain(data.achievements)){for(const f of ['eliteKills','bossKills'])if(plain(data.achievements[f]))data.achievements[f]=rekey(data.achievements[f]);}
    const cu=data.companionUnlocks;
    if(plain(cu)){if(plain(cu.eliteKills))cu.eliteKills=rekey(cu.eliteKills);if(Array.isArray(cu.regions))cu.regions=cu.regions.map(v=>{const c=conv(v);return c===undefined?v:c;}).filter(v=>v!==-1);}
    // 「地圖:難度」字串：地圖換成 id（寫入）或位置（讀取）；null 表示地圖已不存在。
    const pair=k=>{const m=typeof k==='string'&&k.match(/^(.+):(\d)$/);if(!m)return k;const n=/^\d+$/.test(m[1])?Number(m[1]):m[1],c=conv(n);return c===undefined?k:c===-1?null:c+':'+m[2];};
    if(Array.isArray(data.etherBossClaims))data.etherBossClaims=data.etherBossClaims.map(pair).filter(k=>k!==null);
    // 劇情永久統計：造訪與探索次數以地圖為 key。
    const ps=data.progressStats;
    if(plain(ps))for(const f of ['visits','explore'])if(plain(ps[f]))ps[f]=rekey(ps[f]);
    // 掛機統計：地區 key 與進行中的取樣都是「地圖:難度」，地區紀錄內的 map 欄位跟著 key 走。
    // 地區收益券的時間餘數：key 為「地圖:難度」。
    const rv=data.regionVouchers;
    if(plain(rv)&&plain(rv.remainders)){const out={};for(const [k,v] of Object.entries(rv.remainders)){const nk=pair(k);if(nk!==null)out[nk]=v;}rv.remainders=out;}
    const idle=data.idleStatistics;
    if(plain(idle)){
      if(plain(idle.regions)){const out={};for(const [k,r] of Object.entries(idle.regions)){const nk=pair(k);if(nk===null)continue;if(plain(r)&&nk!==k){const m=String(nk).match(/^(.+):\d$/);r.map=/^\d+$/.test(m[1])?Number(m[1]):m[1];}out[nk]=r;}idle.regions=out;}
      if(plain(idle.progress))for(const f of ['current','pending','run'])if(plain(idle.progress[f])&&typeof idle.progress[f].region==='string'){const nk=pair(idle.progress[f].region);if(nk===null)idle.progress[f]=null;else idle.progress[f].region=nk;}
    }
  }
  // 舊成就 id（region-0-boss-1000）換成地圖 id（region-map-nameless-forest-boss-1000）。
  function renameAchievementIds(data,maps){
    const a=data?.achievements;if(!plain(a)||!Array.isArray(maps))return false;let changed=false;
    // 對不到地圖（地圖已刪除）的舊成就移除，否則整份存檔驗證失敗。
    const fix=x=>{const m=typeof x==='string'&&x.match(/^region-(\d+)-(open|elite|boss)(-\d+)?$/);if(!m)return x;changed=true;return maps[+m[1]]?'region-'+maps[+m[1]]+'-'+m[2]+(m[3]||''):null;}; // index-ok: 舊成就 id 的地圖位置
    for(const f of ['completed','readCompleted'])if(Array.isArray(a[f]))a[f]=[...new Set(a[f].map(fix).filter(x=>x!==null))];
    return changed;
  }

  // 寶石（v0.339）：存檔用寶石 id（gem-attack-1），執行期用位置。
  // 成員 gems 陣列 ↔ {寶石id: 數量}；寶石實例、裝備插槽、委託寶石、{kind|type:'gem',key}、'gem:位置' 字串。
  const gemIds=()=>root.EmberwildGemIds||(typeof require==='function'?require('../items/gem-ids.js'):null);
  function convertGems(data,toId){
    const GemIds=gemIds();
    if(!plain(data)||!GemIds)throw Error('寶石 id 模組未載入');
    const one=v=>{if(toId){const i=typeof v==='string'&&/^\d+$/.test(v)?Number(v):v;return Number.isInteger(i)?GemIds.idOf(i)??v:v;}const i=GemIds.index(v);return typeof v==='string'&&!/^\d+$/.test(v)&&i>=0?i:v;};
    const oneKey=k=>{const v=one(k);return typeof v==='number'?String(v):v;};
    const str=t=>{if(typeof t!=='string')return t;const m=/^gem:(.+)$/.exec(t);return m?'gem:'+oneKey(m[1]):t;};
    const heroes=Array.isArray(data.members)?data.members:[Number.isInteger(data.job)?data:null];
    for(const h of heroes){
      if(!plain(h))continue;
      if(toId&&Array.isArray(h.gems)){const o={};h.gems.forEach((n,i)=>{if(n>0&&GemIds.idOf(i))o[GemIds.idOf(i)]=n;});h.gems=o;} // index-ok: 執行期陣列轉 id
      else if(!toId&&plain(h.gems)){const a=Array(GemIds.COUNT).fill(0);for(const [k,n] of Object.entries(h.gems)){const i=GemIds.index(k);if(i>=0)a[i]=n;}h.gems=a;} // index-ok: id 轉執行期陣列
      for(const q of Array.isArray(h.board?.tasks)?h.board.tasks:[]){if(!plain(q))continue;if('gem' in q&&q.gem!==undefined)q.gem=one(q.gem);}
    }
    const inst=data.buildSystem?.permanent?.gemInstances;
    if(plain(inst))for(const k of Object.keys(inst))inst[k]=one(inst[k]);
    (function walk(v){
      if(Array.isArray(v)){v.forEach(walk);return;}
      if(!plain(v))return;
      if(plain(v.skillSockets)&&Array.isArray(v.skillSockets.gems))v.skillSockets.gems=v.skillSockets.gems.map(x=>x===null?null:one(x));
      if((v.kind==='gem'||v.type==='gem')&&typeof v.key==='string'&&v.key!=='random')v.key=oneKey(v.key);
      for(const [k,x] of Object.entries(v)){
        const nk=str(k);if(nk!==k){delete v[k];v[nk]=x;}
        if(typeof x==='string'){const s2=str(x);if(s2!==x)v[nk]=s2;}
        else if(Array.isArray(x)&&x.some(y=>typeof y==='string'&&y.startsWith('gem:')))v[nk]=x.map(str);
        if(x&&typeof x==='object')walk(v[nk]);
      }
    })(data);
  }

  // 職業（v0.340）：存檔裡的 job／formJob 存職業 id（warrior），永久解鎖 key 的職業前綴與職業成長紀錄的 key 也是。
  // 執行期仍用 CLASSES 的位置。玩家識別 playerId 不是職業引用，不轉換。
  function convertJobs(data,jobs,toId){
    if(!plain(data)||!Array.isArray(jobs)||!jobs.length||jobs.some(id=>typeof id!=='string'))return false;
    const one=v=>toId?(Number.isInteger(v)&&jobs[v]?jobs[v]:v):(typeof v==='string'&&jobs.includes(v)?jobs.indexOf(v):v); // index-ok: 職業位置與 id 互轉
    const seen=new Set();
    (function walk(v){
      if(!v||typeof v!=='object'||seen.has(v))return;seen.add(v);
      if(Array.isArray(v)){v.forEach(walk);return;}
      for(const f of ['job','formJob'])if(f in v&&v[f]!==null)v[f]=one(v[f]);
      for(const x of Object.values(v))walk(x);
    })(data);
    const perm=data.buildSystem?.permanent;
    if(plain(perm)){
      for(const f of ['unlocks','payments'])if(plain(perm[f])){const out={};for(const [k,x] of Object.entries(perm[f])){const m=/^([^:]+):(core|support):(.+)$/.exec(k);out[m?one(/^\d+$/.test(m[1])?Number(m[1]):m[1])+':'+m[2]+':'+m[3]:k]=x;}perm[f]=out;}
      if(plain(perm.classes)){const out={};for(const [k,x] of Object.entries(perm.classes))out[one(/^\d+$/.test(k)?Number(k):k)]=x;perm.classes=out;}
    }
    return true;
  }

  // 裝備外型（v0.341）：裝備存外型 id（formId），不存外型在表內的序號（form）。
  // forms = [群組][部位][序號] → 外型 id；群組取 formJob，沒有時取 job（與 equipmentFormGroup 相同）。
  const isFormGear=v=>plain(v)&&Number.isInteger(v.slot)&&('form' in v||'formId' in v)&&!('boss' in v&&v.boss!==undefined&&!('form' in v));
  function convertForms(data,forms,toId){
    if(!plain(data)||!Array.isArray(forms)||!forms.length)return false;
    const group=g=>Number.isInteger(g.formJob)?g.formJob:Number.isInteger(g.job)?g.job:0;
    const seen=new Set();
    (function walk(v){
      if(!v||typeof v!=='object'||seen.has(v))return;seen.add(v);
      if(Array.isArray(v)){v.forEach(walk);return;}
      if(isFormGear(v)){
        if(toId&&Number.isInteger(v.form)){const id=forms[group(v)]?.[v.slot]?.[v.form];if(id){v.formId=id;delete v.form;}} // index-ok: 執行期序號轉外型 id
        else if(!toId&&typeof v.formId==='string'){
          let hit=null;const own=forms[group(v)]?.[v.slot];
          if(Array.isArray(own)&&own.includes(v.formId))hit=[group(v),v.slot,own.indexOf(v.formId)];
          else for(const [gi,slots] of forms.entries())for(const [si,list] of (slots||[]).entries()){const i=(list||[]).indexOf(v.formId);if(i>=0&&!hit)hit=[gi,si,i];}
          if(hit){if(hit[0]!==group(v))v.formJob=hit[0];v.form=hit[2];delete v.formId;}
          else{v.form=0;delete v.formId;} // 外型已刪除：改用該部位第一個外型
        }
      }
      for(const x of Object.values(v))walk(x);
    })(data);
    return true;
  }

  // BOSS 裝備家族（v0.342）：裝備的 boss 存家族 id（ancient-oath），執行期用位置。
  const bossFamilies=()=>root.EmberwildBossFamilies||(typeof require==='function'?require('../equipment/boss-families.js'):null);
  function convertBoss(data,toId){
    const F=bossFamilies();if(!plain(data)||!F)return false;
    const seen=new Set();
    (function walk(v){
      if(!v||typeof v!=='object'||seen.has(v))return;seen.add(v);
      if(Array.isArray(v)){v.forEach(walk);return;}
      if(Number.isInteger(v.slot)&&'boss' in v&&v.boss!==undefined&&v.boss!==null){if(toId&&Number.isInteger(v.boss))v.boss=F.idOf(v.boss)??v.boss;else if(!toId&&typeof v.boss==='string'){const i=F.index(v.boss);if(i>=0)v.boss=i;}}
      for(const x of Object.values(v))walk(x);
    })(data);
    return true;
  }
  function encodeMaps(data,maps){
    if(!Array.isArray(maps)||!maps.length||maps.some(id=>typeof id!=='string'))return false;
    eachMapRef(data,(v,what)=>{if(!Number.isInteger(v))return v;const id=maps[v];if(!id)throw Error('地圖位置不存在：'+what+' '+v);return id;}); // index-ok: 執行期位置轉 id
    eachMapKeyed(data,v=>Number.isInteger(v)?maps[v]:undefined); // index-ok: 執行期位置轉 id
    return true;
  }
  // 讀檔第一步：怪物 id 改名、地圖 id 換回位置。可重複呼叫。
  function prepareLegacy(data,maps,jobs,forms){
    if(!plain(data))return data;
    let text=JSON.stringify(data);
    // 共用技能在各職業的複本 id 舊為「技能id-job職業位置」，改為「技能id-job-職業id」（含組合 key 結尾）。
    let jobRenamed=false;
    if(Array.isArray(jobs)&&/-job\d+"/.test(text)){text=text.replace(/-job(\d+)"/g,(m,n)=>{const id=jobs[+n];if(typeof id!=='string')return m;jobRenamed=true;return '-job-'+id+'"';});if(jobRenamed)data=JSON.parse(text);}
    LEGACY_MONSTER_RE.lastIndex=0;
    const legacy=LEGACY_MONSTER_RE.test(text);LEGACY_MONSTER_RE.lastIndex=0;
    const copy=legacy?renameLegacyIds(data):JSON.parse(text);
    let changed=legacy||jobRenamed||'mapSaveFormat' in copy;
    if(Array.isArray(maps))eachMapRef(copy,(v,what)=>{if(typeof v!=='string')return v;if(what!=='boss')changed=true;return maps.indexOf(v);});
    if(Array.isArray(maps)){if(renameAchievementIds(copy,maps))changed=true;eachMapKeyed(copy,v=>{if(typeof v!=='string')return undefined;changed=true;return maps.indexOf(v);});}
    if('gemSaveFormat' in copy){convertGems(copy,false);delete copy.gemSaveFormat;changed=true;}
    if('jobSaveFormat' in copy){if(!convertJobs(copy,jobs,false))throw Error('職業表未載入，無法讀取職業 id 存檔');delete copy.jobSaveFormat;changed=true;}
    if('bossSaveFormat' in copy){convertBoss(copy,false);delete copy.bossSaveFormat;changed=true;}
    if('formSaveFormat' in copy){if(!convertForms(copy,forms,false))throw Error('裝備外型表未載入，無法讀取外型 id 存檔');delete copy.formSaveFormat;changed=true;}
    if(!changed)return data;
    delete copy.mapSaveFormat;
    return copy;
  }
  function encodeSave(data,tables){
    const copy=JSON.parse(JSON.stringify(data));
    eachHero(copy,h=>encodeHero(h,tables));
    eachProfile(copy,p=>encodeProfile(p,tables));
    eachUnlockMap(copy,(job,kind,i)=>{
      if(kind==='core')return `${job}:core:${coreUnlockId(tables,job,i)}`;
      if(!/^\d+$/.test(i))return `${job}:${kind}:${i}`;
      const id=idsFor(tables,kind,job)[+i];
      if(!id)throw Error('解鎖紀錄的技能位置不存在：'+job+':'+kind+':'+i);
      return `${job}:${kind}:${id}`;
    });
    if(copy&&typeof copy==='object'){copy.skillSaveFormat=FORMAT;if(encodeMaps(copy,tables?.maps))copy.mapSaveFormat=1;convertGems(copy,true);copy.gemSaveFormat=1;if(convertForms(copy,tables?.forms,true))copy.formSaveFormat=1;if(convertBoss(copy,true))copy.bossSaveFormat=1;if(convertJobs(copy,tables?.jobs,true))copy.jobSaveFormat=1;}
    return copy;
  }
  // 執行期物件（無 skillSaveFormat）原樣通過，只有舊的核心解鎖位置 key 會換成 id；存檔位元組一律要求 id 格式。
  function decodeSave(data,tables){
    if(!plain(data))return data;
    data=prepareLegacy(data,tables?.maps,tables?.jobs,tables?.forms);
    if(data.skillSaveFormat!==FORMAT){
      // 沒有格式標記的舊資料：只把核心技能的位置 key 換成 id，其餘原樣。
      const perm=data?.buildSystem?.permanent;
      if(!plain(perm)||!['unlocks','payments'].some(f=>plain(perm[f])&&Object.keys(perm[f]).some(k=>/^\d+:core:\d+$/.test(k))))return data;
      const copy=JSON.parse(JSON.stringify(data));
      eachUnlockMap(copy,(job,kind,ref)=>kind==='core'?`${job}:core:${coreUnlockId(tables,job,ref)}`:`${job}:${kind}:${ref}`);
      return copy;
    }
    const copy=JSON.parse(JSON.stringify(data));
    delete copy.skillSaveFormat;
    eachHero(copy,h=>decodeHero(h,tables));
    eachProfile(copy,p=>decodeProfile(p,tables));
    // 對不到的輔助技能 id（技能已刪除）移除該筆。
    eachUnlockMap(copy,(job,kind,id)=>kind==='core'?`${job}:core:${coreUnlockId(tables,job,id)}`:(idsFor(tables,kind,job).includes(id)?`${job}:${kind}:${idsFor(tables,kind,job).indexOf(id)}`:null));
    return copy;
  }
  return {FORMAT,encodeHero,decodeHero,encodeSave,decodeSave,prepareLegacy,renameLegacyIds,LEGACY_MONSTER_IDS};
});
