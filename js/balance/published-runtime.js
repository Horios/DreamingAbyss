/* Installed last: one import/export boundary for published design documents. */
(()=>{
 const M=EmberwildBalanceDocument;
 let extras={schemaVersion:1,crafting:JSON.parse(balanceSourceText()||'null')?.crafting||{etherIron:{dust:100,ore:3,quantity:1}}};
 globalThis.currentCraftingRecipe=()=>structuredClone(extras.crafting.etherIron);
 const defaults={...exportableBalance(),...structuredClone(extras)};
 let validationDepth=0;
 EmberwildSteps.wrap('exportableBalance','published-runtime',baseExport=>()=>({...baseExport(),...structuredClone(extras)}));
 EmberwildSteps.wrap('validateBalanceConfig','published-runtime',baseValidate=>input=>{
  if(validationDepth)return baseValidate(input);
  const d=M.validate(input,null,defaults);validationDepth++;
  try{return {...baseValidate(d),schemaVersion:1,crafting:d.crafting};}finally{validationDepth--;}
 });
 EmberwildSteps.wrap('applyBalanceConfig','published-runtime',baseApply=>(input,options={})=>{
  const d=validateBalanceConfig(input);validationDepth++;
  try{const result=baseApply(d,options);extras={schemaVersion:1,crafting:structuredClone(d.crafting)};
   if(options.persist!==false)localStorage.setItem(BALANCE_KEY,JSON.stringify(exportableBalance()));
   if(options.persist!==false&&globalThis.__EMBERWILD_PUBLISHED_BALANCE&&IS_PREVIEW){globalThis.__EMBERWILD_BALANCE_SOURCE=(globalThis.EmberwildClassRefs?.toRuntime??(x=>x))(exportableBalance());localStorage.setItem(BALANCE_KEY,JSON.stringify((globalThis.EmberwildClassRefs?.toData??(x=>x))(structuredClone(globalThis.__EMBERWILD_BALANCE_SOURCE))));localStorage.setItem(BALANCE_KEY+'-published-base',JSON.stringify(globalThis.__EMBERWILD_PUBLISHED_BALANCE));}
   return result;}finally{validationDepth--;}
 });
 const resetBase=resetBalanceJSON;resetBalanceJSON=()=>resetBase(globalThis.__EMBERWILD_PUBLISHED_BALANCE||defaults);
 const designKeys=['balance','balanceSettings','balanceConfig','gameBalance'];
 function stripDesign(save){const d=structuredClone(save);for(const obj of [d,...(d?.members||[])])for(const key of designKeys)delete obj?.[key];return d;}
 EmberwildSteps.wrap('loadParty','published-runtime',loadBase=>(input,...args)=>loadBase(stripDesign(input),...args));
 EmberwildSteps.wrap('packParty','published-runtime',packBase=>(...args)=>{const p=packBase(...args);for(const obj of [p,...(p?.members||[])])for(const key of designKeys)delete obj?.[key];return p;});
})();
