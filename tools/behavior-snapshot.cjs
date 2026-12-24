#!/usr/bin/env node
/* 重構用的行為比對：在 Chromium 以固定時鐘與固定亂數執行遊戲，把結果寫成 JSON，再逐項比較兩份程式。
   不屬於 npm test（見 docs/TESTING_POLICY.md），只在整理程式、不打算改變行為時手動執行。

   用法：
     git worktree add /tmp/base <基準提交>
     node tools/behavior-snapshot.cjs take /tmp/base base.json
     node tools/behavior-snapshot.cjs take . now.json
     node tools/behavior-snapshot.cjs diff base.json now.json

   內容：平衡資料的匯出／驗證／套用（含隨機改壞的文件）、存檔的打包／讀取／驗證（含隨機改壞的存檔）、
   四個職業的實際戰鬥與 BOSS 戰、重新開啟後的離線結算、各頁在桌機與手機寬度的 HTML。 */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {openRuntime}=require('../tests/runtime.cjs'),{cfg}=require('./balance-sim/presets.cjs');
const SIM=fs.readFileSync(path.join(__dirname,'balance-sim/sim.page.js'),'utf8');
const T0=new Date('2026-12-24T03:00:00Z').getTime();

// 在遊戲載入前固定亂數；reseed 讓每一段都從同一個起點開始，前一段的差異不會擴散。
const INIT=`(()=>{let s=1;globalThis.__reseed=n=>{s=n>>>0||1;};Math.random=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
let u=0;if(globalThis.crypto)crypto.randomUUID=()=>'00000000-0000-4000-8000-'+String(++u).padStart(12,'0');})();`;

const PAGE=()=>{
 const X=globalThis.__SNAP={};
 // 獨立的亂數來源，改壞資料時不動到遊戲的亂數。
 const rng=seed=>{let s=seed>>>0;return ()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};};
 const slots=(o,out=[],p=[])=>{if(o&&typeof o==='object')for(const k of Object.keys(o)){out.push([o,k,[...p,k].join('.')]);slots(o[k],out,[...p,k]);}return out;};
 X.mutate=(doc,seed)=>{
  const r=rng(seed*7919+13),out=JSON.parse(JSON.stringify(doc)),all=slots(out),[o,k,p]=all[Math.floor(r()*all.length)],v=o[k],pick=a=>a[Math.floor(r()*a.length)];
  const next=typeof v==='number'?pick([-1,0,v+1,v*2,0.5,1e15,null,String(v)]):typeof v==='string'?pick(['','no-such-id',v+'x',7,null]):typeof v==='boolean'?pick([!v,null,'yes']):Array.isArray(v)?pick([[],v.slice(1),[...v,...v.slice(0,1)],null,{}]):v===null?pick([0,'x',{}]):pick([null,[],{}]);
  if(r()<.15&&!Array.isArray(o)){delete o[k];return {out,what:'delete '+p};}
  o[k]=next;return {out,what:p+'='+String(JSON.stringify(next)).slice(0,60)};
 };
 X.attempt=fn=>{try{return fn();}catch(e){return {error:String(e?.message||e)};}};
 X.save=()=>JSON.parse(serializeParty());
 X.html=()=>{const c=document.body.cloneNode(true);c.querySelectorAll('script,style,.battle-fx,.battle-number-layer').forEach(e=>e.remove());/* 戰鬥特效與傷害數字由瀏覽器動畫結束時移除，時間不固定 */return c.innerHTML.replace(/<!--[\s\S]*?-->/g,'').replace(/\n\s*/g,'\n').trim().replace(/blob:[^"')]+/g,'blob:');};
 X.view=()=>({html:X.html(),open:[...document.querySelectorAll('details')].map(d=>d.open),scroll:[...document.querySelectorAll('body *')].filter(e=>e.scrollTop||e.scrollLeft).map(e=>[e.className,e.scrollTop,e.scrollLeft]),win:[scrollX,scrollY],focus:document.activeElement?.id||document.activeElement?.className||''});
};

const CONFIGS={
 warrior:cfg({job:0,level:10,tier:1,comp:'both',potions:20,acc:['charm','ring']}),
 mage:cfg({job:1,level:5,tier:0,comp:'irene',potions:5}),
 archer:cfg({job:2,level:10,tier:1,comp:'both',potions:0,acc:['ring','hp'],gems:[0,3]}),
 priest:cfg({job:3,level:3,tier:0,comp:'solo',plus:0}),
};
const TABS=['battle','equipment','worn','skills','talents','character','roster','partnerRoster','town','shop','crafting','bossForge','wishingLake','story-main','quests','story-side','story-npc','bestiary','statistics','achievements','guide','story'];

async function take(root){
 const out={},errors={};
 const open=async(storage={},time=T0)=>{const g=await openRuntime(root,'index.html',storage,{clockTime:time,initScript:INIT,journalFolded:false});await g.page.evaluate(PAGE);await g.page.addScriptTag({content:SIM});return g;};
 const close=async(g,name)=>{errors[name]=g.errors.slice();await g.browser.close();};
 const jobs=[],t0=Date.now(),step=(name,label)=>{if(process.env.SNAPSHOT_TIMING)console.log(((Date.now()-t0)/1000).toFixed(1)+'s '+name+' '+label);};
 // 1. 平衡資料
 jobs.push(async()=>{const g=await open();
  await g.page.evaluate(()=>{__reseed(11);});
  out.balance=await g.page.evaluate(()=>{
   const X=__SNAP,r={},base=exportableBalance();r.exported=base;r.validated=X.attempt(()=>validateBalanceConfig(exportableBalance()));
   r.applied=X.attempt(()=>applyBalanceConfig(JSON.parse(JSON.stringify(base)),{persist:false}));r.afterApply=exportableBalance();
   r.runtime={settings:GAMEPLAY_SETTINGS,classes:CLASSES,maps:MAPS,shop:SHOP,support:SUPPORT};r.runtime=JSON.parse(JSON.stringify(r.runtime));
   r.mutations=[];
   for(let i=0;i<120;i++){const {out:doc,what}=X.mutate(base,i),row={what};
    const v=X.attempt(()=>validateBalanceConfig(JSON.parse(JSON.stringify(doc))));row.validate=v?.error?v:JSON.stringify(v)===JSON.stringify(r.validated)?'same as base':JSON.stringify(v).length;
    if(i%6===0){const a=X.attempt(()=>applyBalanceConfig(doc,{persist:false}));row.apply=a?.error?a:typeof a;const after=JSON.stringify(exportableBalance());row.after=after===JSON.stringify(r.afterApply)?'same as base':after;X.attempt(()=>applyBalanceConfig(JSON.parse(JSON.stringify(base)),{persist:false}));row.restored=JSON.stringify(exportableBalance())===JSON.stringify(r.afterApply);}
    r.mutations.push(row);}
   r.reset=X.attempt(()=>{resetBalanceJSON?.();return exportableBalance();});return r;});
  step('balance','完成');await close(g,'balance');});
 // 2. 每個職業：建立隊伍、存讀檔、戰鬥、頁面、離線
 for(const [name,config] of Object.entries(CONFIGS))jobs.push(async()=>{
  const g=await open(),p=g.page,r=out[name]={};
  await p.evaluate(()=>{selectSaveSlot(1);__reseed(21);});
  r.info=await p.evaluate(c=>{const i=SIM.build(c);SIM.quietOff();delete globalThis.__EMBERWILD_OFFLINE_RULE_CACHE;closeModal();continueFromTitle?.();render();return i;},config);
  // 模擬工具把時鐘往前撥了約 17 分鐘；時鐘追上後等離線檢查結束，操作才不會被擋下。
  await p.clock.fastForward(1100000);await p.clock.runFor(3000);await p.evaluate(()=>closeModal());
  r.save=await p.evaluate(()=>__SNAP.save());
  r.roundTrip=await p.evaluate(()=>{const X=__SNAP,s=X.save();return {load:X.attempt(()=>{loadParty(JSON.parse(JSON.stringify(s)));return true;}),after:X.save(),same:JSON.stringify(X.save())===JSON.stringify(s)};});
  r.badSaves=await p.evaluate(()=>{const X=__SNAP,s=X.save(),rows=[];for(let i=0;i<150;i++){const {out,what}=X.mutate(s,i+1000);const row={what};const v=X.attempt(()=>validateParty(JSON.parse(JSON.stringify(out))));row.validate=v?.error?v:JSON.stringify(v);if(i%5===0){__reseed(i+1);const l=X.attempt(()=>{loadParty(out);return true;});row.load=l;row.after=X.attempt(()=>X.save());X.attempt(()=>loadParty(JSON.parse(JSON.stringify(s))));row.restored=X.attempt(()=>X.save());}rows.push(row);}return rows;});
  step(name,'改壞的存檔');
  // 實際操作：探索、BOSS、停止
  r.play=[];
  const shot=async label=>r.play.push({label,...await p.evaluate(()=>({view:__SNAP.view(),save:__SNAP.save(),log:typeof logs==='undefined'?null:JSON.parse(JSON.stringify(logs))}))});
  await p.evaluate(()=>{__reseed(31);setTab('battle');if(!running)toggleBattle();});
  for(const ms of [300,1000,3000,6000]){await p.clock.runFor(ms);await shot('explore '+ms);}
  await p.evaluate(()=>{const X=__SNAP;X.refused=X.attempt(()=>applyBalanceConfig(exportableBalance(),{persist:false}));});
  r.applyWhileRunning=await p.evaluate(()=>[__SNAP.refused??null,running]);
  await p.evaluate(()=>{__reseed(32);if(running)toggleBattle();bossProgressEntry(0).progress=1e6;bossProgressEntry(0).charges=1;__SNAP.attempt(()=>startBossChallenge(0));});
  for(const ms of [500,3000,6000]){await p.clock.runFor(ms);await shot('boss '+ms);}
  await p.evaluate(()=>{if(running)toggleBattle();});await p.clock.runFor(500);
  step(name,'戰鬥');
  // 頁面
  r.pages={};
  for(const width of [1440,390]){await p.setViewportSize({width,height:844});await p.clock.runFor(300);
   for(const t of TABS){await p.evaluate(t=>{__reseed(41);__SNAP.attempt(()=>{closeModal();setTab(t);});},t);await p.clock.runFor(200);
    r.pages[width+' '+t]=await p.evaluate(()=>{const X=__SNAP,first=X.view();const els=[...document.querySelectorAll('body *')].filter(e=>e.scrollHeight>e.clientHeight+40&&/auto|scroll/.test(getComputedStyle(e).overflowY));const d=document.querySelector('main details');if(d)d.open=!d.open;for(const e of els)e.scrollTop=37;render();const second=X.view();render();const third=X.view();return {first,second:{...second,html:second.html===first.html?'same':second.html},third:{...third,html:third.html===second.html?'same':third.html}};});}}
  step(name,'頁面');
  await p.evaluate(()=>{setTab('battle');__reseed(51);if(!running)toggleBattle();});await p.clock.runFor(3000);await p.evaluate(()=>save());
  const storage=await p.evaluate(()=>Object.fromEntries(Object.entries(localStorage)));r.storage=storage;
  const at=await p.evaluate(()=>Date.now());await close(g,name);
  // 三小時後重新開啟：讀檔與離線結算
  const h=await open(storage,at+3*3600e3);
  await h.page.evaluate(()=>{__reseed(61);selectSaveSlot(1);continueFromTitle?.();});
  for(let i=0;i<8;i++)await h.page.clock.runFor(1000);
  r.offline=await h.page.evaluate(()=>({view:__SNAP.view(),save:party?__SNAP.save():null}));
  step(name,'離線');await close(h,name+' offline');
 });
 // 不繪圖的長時間戰鬥：掛機與 BOSS
 for(const [name,config] of Object.entries(CONFIGS))jobs.push(async()=>{
  const g=await open();
  out['engine-'+name]=await g.page.evaluate(c=>{selectSaveSlot(1);__reseed(25);const o={};SIM.build(c);o.idle=[SIM.idle(0,600,{log:400}),SIM.idle(1,600,{log:400})];o.boss=[SIM.boss(0,3,{max:200,log:200}),SIM.boss(1,3,{max:200,log:200})];party.bossChallenge=null;running=false;o.save=__SNAP.save();return o;},config);
  step(name,'模擬戰鬥');await close(g,'engine-'+name);
 });
 // 3. 標題畫面、新角色的開場
 jobs.push(async()=>{const g=await open(),p=g.page;out.fresh={title:await p.evaluate(()=>__SNAP.view())};
  await p.evaluate(()=>{__reseed(71);selectSaveSlot(1);start(1);closeModal();continueFromTitle();});await p.clock.runFor(8000);
  out.fresh.started=await p.evaluate(()=>({view:__SNAP.view(),save:__SNAP.save()}));await close(g,'fresh');});
 for(const k of ['balance',...Object.keys(CONFIGS),...Object.keys(CONFIGS).map(k=>'engine-'+k),'fresh'])out[k]=null; // 固定欄位順序
 const workers=Math.min(jobs.length,Math.max(2,require('node:os').cpus().length+1));await Promise.all(Array.from({length:workers},async()=>{while(jobs.length)await jobs.shift()();}));
 out.errors=Object.fromEntries(Object.entries(errors).sort(([a],[b])=>a<b?-1:1));return out;
}

function diff(a,b,limit=60){
 const rows=[];
 (function walk(x,y,p){
  if(rows.length>=limit||Object.is(x,y))return;
  if(x&&y&&typeof x==='object'&&typeof y==='object'&&Array.isArray(x)===Array.isArray(y)){
   const kx=Object.keys(x),ky=Object.keys(y);if(kx.join('\n')!==ky.join('\n')&&[...kx].sort().join('\n')===[...ky].sort().join('\n'))rows.push(p+'：欄位順序不同');
   for(const k of new Set([...kx,...ky]))walk(x[k],y[k],p?p+'.'+k:k);return;}
  if(typeof x==='string'&&typeof y==='string'){let i=0;while(x[i]===y[i])i++;rows.push(`${p}\n    - ${x.slice(Math.max(0,i-60),i+120)}\n    + ${y.slice(Math.max(0,i-60),i+120)}`);return;}
  rows.push(`${p}\n    - ${String(JSON.stringify(x)).slice(0,160)}\n    + ${String(JSON.stringify(y)).slice(0,160)}`);
 })(a,b,'');
 return rows;
}

const [mode,a,b]=process.argv.slice(2);
if(mode==='take'&&b)take(path.resolve(a)).then(out=>{fs.writeFileSync(b,JSON.stringify(out));console.log('已寫入 '+b+'（'+(fs.statSync(b).size/1048576).toFixed(1)+' MB）；頁面錯誤：'+(Object.entries(out.errors).filter(([,e])=>e.length).map(([k,e])=>k+' '+e.slice(0,3).join(' | ')).join('；')||'無'));}).catch(e=>{console.error(e);process.exit(1);});
else if(mode==='diff'&&b){const rows=diff(JSON.parse(fs.readFileSync(a,'utf8')),JSON.parse(fs.readFileSync(b,'utf8')));console.log(rows.length?rows.join('\n')+'\n共 '+rows.length+' 處以上不同':'完全相同');process.exitCode=rows.length?1:0;}
else{console.log('用法：behavior-snapshot.cjs take <遊戲資料夾> <輸出.json> ｜ diff <a.json> <b.json>');process.exitCode=2;}
