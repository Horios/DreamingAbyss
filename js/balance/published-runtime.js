/* Installed last: one import/export boundary for published design documents. */
(()=>{
 const M=EmberwildBalanceDocument;
 let extras={schemaVersion:1,crafting:{etherIron:{dust:100,ore:3,quantity:1}}};
 globalThis.currentCraftingRecipe=()=>structuredClone(extras.crafting.etherIron);
 // 舊文件缺少欄位時的補值基準：啟動時第一次套用完成的正式平衡資料。
 let defaults=null;
 let validationDepth=0;
 EmberwildSteps.wrap('exportableBalance','published-runtime',baseExport=>()=>({...baseExport(),...structuredClone(extras)}));
 EmberwildSteps.wrap('validateBalanceConfig','published-runtime',baseValidate=>input=>{
  if(validationDepth)return baseValidate(input);
  const d=M.validate(input,null,defaults);validationDepth++;
  try{return {...baseValidate(d),schemaVersion:1,crafting:d.crafting};}finally{validationDepth--;}
 });
 EmberwildSteps.wrap('applyBalanceConfig','published-runtime',baseApply=>(input)=>{
  const d=validateBalanceConfig(input);validationDepth++;
  try{const result=baseApply(d);extras={schemaVersion:1,crafting:structuredClone(d.crafting)};defaults??={...EmberwildSteps.below('exportableBalance','published-runtime')(),...structuredClone(extras)};
   return result;}finally{validationDepth--;}
 });
 const designKeys=['balance','balanceSettings','balanceConfig','gameBalance'];
 function stripDesign(save){const d=structuredClone(save);for(const obj of [d,...(d?.members||[])])for(const key of designKeys)delete obj?.[key];return d;}
 EmberwildSteps.wrap('loadParty','published-runtime',loadBase=>(input,...args)=>loadBase(stripDesign(input),...args));
 EmberwildSteps.wrap('packParty','published-runtime',packBase=>(...args)=>{const p=packBase(...args);for(const obj of [p,...(p?.members||[])])for(const key of designKeys)delete obj?.[key];return p;});
})();
