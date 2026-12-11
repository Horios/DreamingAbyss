/* Shared potion definitions and one-time design migration. Player saves are untouched. */
(function(root){
 // v0.280: potions have no cooldown; drinking one takes the hero's action. heal_standard became heal_small_vip.
 const defaults=[
  {id:'heal_small',type:'healPotion',cost:20,sellPrice:2,duration:0,cooldown:0,healAmount:20,shopAvailable:true,requiredVip:0,name:'治療藥水(小)',description:''},
  {id:'heal_small_vip',type:'healPotion',cost:20,sellPrice:2,duration:0,cooldown:0,healAmount:30,shopAvailable:true,requiredVip:1,name:'精製治療藥水(小)',description:''},
  {id:'heal_greater',type:'healPotion',cost:200,sellPrice:7,duration:0,cooldown:0,healAmount:200,shopAvailable:true,requiredVip:0,name:'治療藥水(中)',description:''},
  {id:'heal_greater_vip',type:'healPotion',cost:200,sellPrice:7,duration:0,cooldown:0,healAmount:250,shopAvailable:false,requiredVip:2,name:'精製治療藥水(中)',description:''},
  {id:'heal_supreme',type:'healPotion',cost:500,sellPrice:12,duration:0,cooldown:0,healAmount:500,shopAvailable:true,requiredVip:0,name:'治療藥水(大)',description:''},
  {id:'heal_supreme_vip',type:'healPotion',cost:500,sellPrice:12,duration:0,cooldown:0,healAmount:600,shopAvailable:false,requiredVip:3,name:'精製治療藥水(大)',description:''}
 ];
 const RENAMED={heal_standard:'heal_small_vip'};
 const renameId=id=>RENAMED[id]||id;
 function migrateItems(items){if(Array.isArray(items)){for(const x of items)if(x?.type==='healPotion'&&RENAMED[x.id]){const target=RENAMED[x.id];if(items.some(y=>y?.id===target))x.__drop=true;else Object.assign(x,{...defaults.find(d=>d.id===target),description:x.description??''});}for(let i=items.length-1;i>=0;i--)if(items[i]?.__drop)items.splice(i,1);for(const d of defaults)if(items.some(x=>x?.type==='healPotion')&&!items.some(x=>x?.id===d.id))items.push(JSON.parse(JSON.stringify(d)));}for(const x of items||[]){if(x?.type!=='healPotion')continue;x.cooldown=0;if(x.timing)x.timing.cooldownSeconds=0;const d=defaults.find(d=>d.id===x.id);
  if(x.healAmount===undefined&&x.healFraction!==undefined){x.healAmount=d?.healAmount??50;if(d){x.cost=d.cost;x.shopAvailable=d.shopAvailable;x.requiredVip=d.requiredVip;}delete x.healFraction;}
  delete x.healFraction;x.shopAvailable??=d?.shopAvailable??true;x.requiredVip??=d?.requiredVip??0;
 }return items;}
 const DEFAULT_DROP_BANDS=[
  {minLevel:1,maxLevel:19,kinds:['normal','elite'],chance:0.02},
  {minLevel:20,maxLevel:39,kinds:['normal','elite'],chance:0.01},
  {minLevel:40,maxLevel:59,kinds:['normal','elite'],chance:0.01},
  {minLevel:60,maxLevel:0,kinds:['elite'],chance:0.005}
 ];
 const DIFFICULTY_COUNT=3;
 function dropDefaults(catalog){const sources=(catalog||[]).filter(m=>['normal','elite'].includes(m.kind)).map(m=>m.id);
  return defaults.slice(0,DEFAULT_DROP_BANDS.length).map((x,i)=>{const band=DEFAULT_DROP_BANDS[i];return {id:'healing_'+x.id,name:x.name,enabled:true,type:'item',key:x.id,kinds:[...band.kinds],chanceByDifficulty:Array(DIFFICULTY_COUNT).fill(band.chance),quantityMin:1,quantityMax:1,sources:[...sources],minLevel:band.minLevel,maxLevel:band.maxLevel,independent:true};});
 }
 function migrateDrops(settings){const entries=settings?.drops?.entries;if(!Array.isArray(entries))return;
  const old=entries.findIndex(x=>x.id==='potion_all'&&x.type==='potion');if(old<0)return;
  // v0.206: monsters no longer drop healing potions; the shop remains an existing source. The legacy rule is removed.
  entries.splice(old,1);
 }
 // v0.280: references to a renamed potion (shop rules, drops, icon rows) follow the new id; potions without an icon row get one.
 function migrateReferences(doc){
  if(!doc||typeof doc!=='object')return;
  const walk=o=>{if(Array.isArray(o)){for(const x of o)walk(x);return;}if(!o||typeof o!=='object')return;for(const k of ['key','id'])if(typeof o[k]==='string'&&RENAMED[o[k]]&&(k==='key'||o.key===undefined||RENAMED[o.key]||o.key===RENAMED[o[k]]))o[k]=RENAMED[o[k]];for(const v of Object.values(o))if(v&&typeof v==='object')walk(v);};
  walk(doc.shopSettings);walk(doc.balanceSettings?.drops);walk(doc.balanceSettings?.shop);
  if(Array.isArray(doc.inventoryIcons)){
   const rows=doc.inventoryIcons;for(const x of rows)if(x?.kind==='item'&&RENAMED[x.key]){const target=RENAMED[x.key];if(rows.some(y=>y?.kind==='item'&&y.key===target))x.__drop=true;else x.key=target;}
   for(let i=rows.length-1;i>=0;i--)if(rows[i]?.__drop)rows.splice(i,1);
   for(const item of doc.items||[])if(item?.type==='healPotion'&&!rows.some(y=>y?.kind==='item'&&y.key===item.id))rows.push({kind:'item',key:item.id,iconType:'auto',description:''});
  }
 }
 function migrate(doc){migrateItems(doc?.items);migrateReferences(doc);migrateDrops(doc?.balanceSettings);return doc;}
 function issues(item){const out=[];if(!Number.isSafeInteger(item.healAmount)||item.healAmount<1||item.healAmount>1e9)out.push('固定恢復 HP 必須為 1～1000000000 的整數');if(typeof item.shopAvailable!=='boolean')out.push('商店販售狀態必須為布林值');if(!Number.isSafeInteger(item.requiredVip)||item.requiredVip<0||item.requiredVip>99)out.push('VIP 等級必須為 0～99 的整數');if(item.healFraction!==undefined)out.push('請移除舊 healFraction 欄位');return out;}
 function dropIssues(rule){const out=[];if(!rule)return out;for(const k of ['minLevel','maxLevel'])if(rule[k]!==undefined&&(!Number.isSafeInteger(rule[k])||rule[k]<(k==='minLevel'?1:0)||rule[k]>1e9))out.push('怪物等級範圍無效');if(rule.minLevel!==undefined&&rule.maxLevel>0&&rule.maxLevel<rule.minLevel)out.push('最高等級不可小於最低等級');if(rule.independent!==undefined&&typeof rule.independent!=='boolean')out.push('獨立掉落設定必須為布林值');return out;}
 function lockReason(item,vip=0){if(item?.type!=='healPotion')return '';if(item.shopAvailable===false)return '尚未開放';if(vip<(item.requiredVip||0))return item.requiredVip===1?'需要銅級 VIP 資格':'需要 VIP '+item.requiredVip+' 級資格';return '';}
 root.EmberwildHealingPotions={defaults,renameId,RENAMED,migrateItems,dropDefaults,migrateDrops,migrate,issues,dropIssues,lockReason};
})(globalThis);
