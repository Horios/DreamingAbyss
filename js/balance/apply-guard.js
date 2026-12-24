/* Loaded last. A balance update that is turned down (the team is exploring or fighting) must change nothing.
   The refusal comes from deep inside the applyBalanceConfig chain, after the outer modules have already taken the new
   document. When that happens the document that was running is offered again: the outer modules take it back and the
   inner ones, which never changed, refuse it the same way. An invalid document still throws from its own validator. */
(()=>{
 /* Saves and documents written before the speed rule name the stat attackSpeedPct (普攻速度): gear and gem
    effects, token effects, passives, statuses and the haste skill. They are converted to speedPct (速度) with the same
    value before validation, so an old save or document loads without errors and is written back in the new form. */
 const LEGACY=/"attackSpeedPct"|"attackSpeed"\s*:/;
 const migrate=input=>{try{if(!input||typeof input!=='object'||!LEGACY.test(JSON.stringify(input)))return input;}catch{return input;}const out=JSON.parse(JSON.stringify(input));EmberwildActionSpeed.migrateDeep(out);const sec=out?.balanceSettings?.combat?.seconds;if(sec)EmberwildActionSpeed.migrateSecondsConfig(sec);return out;};
 EmberwildSteps.wrap('validateParty','apply-guard',baseValidateParty=>function(data,...rest){const m=migrate(data);if(m!==data&&data&&typeof data==='object'){for(const k of Object.keys(data))delete data[k];Object.assign(data,m);}return baseValidateParty(data,...rest);});
 EmberwildSteps.wrap('validateBalanceConfig','apply-guard-speed',baseValidate=>function(input,...rest){return baseValidate(migrate(input),...rest);});
 EmberwildSteps.wrap('applyBalanceConfig','apply-guard-speed',base0=>function(input,...rest){return base0(migrate(input),...rest);});
 EmberwildSteps.wrap('applyBalanceConfig','apply-guard-rollback',base=>function(input){
  const unsafe=!!party&&!!globalThis.__EMBERWILD_TEAMS?.busy?.(),running=unsafe?exportableBalance():null;
  const out=base(input);
  if(out===false&&running)base(running);
  return out;
 });
 /* 套用成功後才把完整的平衡資料寫入瀏覽器，只寫一次；寫入失敗時換回原本的資料。persist:false 只套用不寫入。 */
 EmberwildSteps.wrap('applyBalanceConfig','balance-storage',base=>function(input,{persist=true}={}){
  if(!persist)return base(input);
  const before=exportableBalance(),out=base(input);if(out===false)return out;
  try{
   localStorage.setItem(BALANCE_KEY,JSON.stringify(exportableBalance()));
   if(globalThis.__EMBERWILD_PUBLISHED_BALANCE&&IS_PREVIEW)localStorage.setItem(BALANCE_KEY+'-published-base',JSON.stringify(globalThis.__EMBERWILD_PUBLISHED_BALANCE));
  }catch(e){base(before);throw e;}
  return out;
 });
 /* Every module in the applyBalanceConfig chain validates the document again before passing it on, so one apply
    validated the full document about 14 times. During one apply, a document returned by validation is passed back
    unchanged instead of being validated again. Each apply starts with an empty record, and a document a module copies
    or changes is a new object, so it is still validated.
    A module that only copies the validated document passes on the same content: compare each top-level block with the
    documents validation returned during this apply, and accept an equal copy without running the whole chain again. */
 let seen=null,returned=[],current=null;
 /** 目前生效的平衡資料（執行期格式，只供讀取）。匯出一次要十多毫秒，所以保留到下次套用平衡為止。 */
 globalThis.currentBalance=()=>{
  if(seen)return EmberwildClassRefs.runtimeView(exportableBalance());
  return current??=EmberwildClassRefs.runtimeView(exportableBalance());
 };
 const blocks=doc=>{const out=new Map();for(const k of Object.keys(doc)){const text=JSON.stringify(doc[k]);if(text!==undefined)out.set(k,text);}return out;};
 const same=(a,b)=>{if(a.size!==b.size)return false;for(const [k,text] of a)if(b.get(k)!==text)return false;return true;};
 // export-finalize.js 之後才載入並複製輸入；它用這個查詢略過已驗證的文件，否則每一層都會重新驗證。
 globalThis.__EMBERWILD_VALIDATED_THIS_APPLY=doc=>!!(seen&&doc&&typeof doc==='object'&&seen.has(doc));
 EmberwildSteps.wrap('validateBalanceConfig','apply-guard-once',validateOnce=>function(input,...rest){
  if(seen&&input&&typeof input==='object'){
   if(seen.has(input))return input;
   if(returned.length){const now=blocks(input);if(returned.some(r=>same(r,now))){seen.add(input);return input;}}
  }
  const out=validateOnce(input,...rest);
  if(seen&&out&&typeof out==='object'){seen.add(out);returned.push(blocks(out));}
  return out;
 });
 EmberwildSteps.wrap('applyBalanceConfig','apply-guard-once',applyOnce=>function(...args){
  const outer=!seen;if(outer)seen=new WeakSet();
  try{return applyOnce.apply(this,args);}finally{if(outer){seen=null;returned=[];}current=null;}
 });
})();
