/* Loaded last. A balance update that is turned down (the team is exploring or fighting) must change nothing.
   The refusal comes from deep inside the applyBalanceConfig chain, after the outer modules have already taken the new
   document. When that happens the document that was running is offered again: the outer modules take it back and the
   inner ones, which never changed, refuse it the same way. An invalid document still throws from its own validator. */
(()=>{
 /* v0.264: saves and documents written before the speed rule name the stat attackSpeedPct (普攻速度): gear and gem
    effects, token effects, passives, statuses and the haste skill. They are converted to speedPct (速度) with the same
    value before validation, so an old save or document loads without errors and is written back in the new form. */
 const LEGACY=/"attackSpeedPct"|"attackSpeed"\s*:/;
 const migrate=input=>{try{if(!input||typeof input!=='object'||!LEGACY.test(JSON.stringify(input)))return input;}catch{return input;}const out=JSON.parse(JSON.stringify(input));EmberwildActionSpeed.migrateDeep(out);const sec=out?.balanceSettings?.combat?.seconds;if(sec)EmberwildActionSpeed.migrateSecondsConfig(sec);return out;};
 globalThis.__EMBERWILD_MIGRATE_SPEED=migrate;
 const baseValidateParty=validateParty;validateParty=function(data,...rest){const m=migrate(data);if(m!==data&&data&&typeof data==='object'){for(const k of Object.keys(data))delete data[k];Object.assign(data,m);}return baseValidateParty(data,...rest);};
 const baseValidate=validateBalanceConfig;validateBalanceConfig=function(input,...rest){return baseValidate(migrate(input),...rest);};
 const base0=applyBalanceConfig;applyBalanceConfig=function(input,...rest){return base0(migrate(input),...rest);};
 const base=applyBalanceConfig;
 applyBalanceConfig=function(input,options){
  const unsafe=!!party&&!!globalThis.__EMBERWILD_TEAMS?.busy?.(),running=unsafe?exportableBalance():null;
  const out=base(input,options);
  if(out===false&&running)base(running,{persist:false});
  return out;
 };
 /* v0.303: every module in the applyBalanceConfig chain validates the document again before passing it on, so one apply
    validated the full document about 14 times. During one apply, a document returned by validation is passed back
    unchanged instead of being validated again. Each apply starts with an empty record, and a document a module copies
    or changes is a new object, so it is still validated.
    Each module also copied the whole document before reading it. A validation now copies the caller's document once;
    while it runs, the copy helpers return that private copy as it is (see __EMBERWILD_OWNED_DOC in each module). */
 let seen=null;
 const validateOnce=validateBalanceConfig;
 validateBalanceConfig=function(input,...rest){
  if(seen&&input&&typeof input==='object'&&seen.has(input))return input;
  // One private copy for the whole chain: each module's copy helper hands this object back instead of copying it again.
  let out;
  if(globalThis.__EMBERWILD_OWNED_DOC||!input||typeof input!=='object')out=validateOnce(input,...rest);
  else{const own=JSON.parse(JSON.stringify(input));globalThis.__EMBERWILD_OWNED_DOC=own;try{out=validateOnce(own,...rest);}finally{globalThis.__EMBERWILD_OWNED_DOC=null;}}
  if(seen&&out&&typeof out==='object')seen.add(out);
  return out;
 };
 const applyOnce=applyBalanceConfig;
 applyBalanceConfig=function(...args){
  const outer=!seen;if(outer)seen=new WeakSet();
  try{return applyOnce.apply(this,args);}finally{if(outer)seen=null;}
 };
})();
