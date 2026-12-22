/* Region vouchers: settled offline exploration time turned into earnings tickets of one region.
   Ticket length, sample length, sample gap tolerance and potion charging are balance settings
   (balanceSettings.rewards.regionVouchers, defaults 30 / 30 / 10 minutes and charged).

   Issue  (EmberwildRegionVouchers.issue, called by offline settlement when the player chooses vouchers)
   - Uses the region's stored snapshot scaled to one ticket (online-idle-statistics.js, highest earnings). A region
     without a snapshot cannot issue vouchers; offline settlement keeps its full simulation there.
   - Converted time plus the region's saved remainder makes floor(total / ticket length) tickets; the rest stays
     in the remainder ledger. Tickets are mailed as one voucher attachment per offline settlement.
   - Each ticket locks the snapshot values at issue time: XP, gold, the enemy kill distribution used for
     item drops, and the region's level range. Later gear, skill, team or map changes never raise it.
   - When potion charging is on, consumables used during the sample are charged as their shop price from
     the ticket gold (never below 0); the player's own potions are not consumed.

   Use (ticket items live in the inventory's item tab; one save for the whole batch)
   - Claiming the ticket mail moves the tickets into the item inventory. The item shows only a short
     description; earnings are calculated when the player chooses to use it, then mailed.
   - XP: each ticket is worth (active party size at use) x (one member's estimated kill XP of the ticket's locked
     enemy distribution); the batch total becomes floor-rounded XP vouchers of 100 XP each (item:xp-voucher, kept as
     ledger.xpTickets). Using an XP voucher gives its XP to one chosen character: a companion's own level, or the
     protagonist's current class only. Timed XP boosts do not apply. Old voucherXp attachments claim to nothing.
   - All earnings of one use (gold, XP vouchers, items, gear) are mailed together in one voucher-reward mail.
   - Each ticket: the locked gold, plus item drops rolled by the existing per-enemy loot rules
     (rollEnemyItemLoot: base ore, configured drop table, ether) into a scratch inventory and mailed.
     Gear needs free bag space when the item mail is claimed, as with any other mail.
   - Using tickets never runs inside a combat reward, so it never enters battle or idle statistics, kill
     counts, quests or achievements. A failed save restores the tickets and the mailbox together. */
(()=>{
 'use strict';
 const RULES={version:1,get ticketMs(){return S()?.RULES.ticketMs??30*60*1000;},historyLimit:20,maxStacks:500,xpPerTicket:100,rewardAttachments:3000};
 const S=()=>globalThis.EmberwildIdleStatistics;
 const XP_NAME='經驗券（100 經驗）';
 const copy=v=>v==null?v:JSON.parse(JSON.stringify(v));
 const regionKey=(map,difficulty)=>map+':'+difficulty; // index-ok: 執行期「地圖位置:難度」，存檔由 save-id-codec eachMapKeyed 轉 id
 const num=(v,min=0,max=1e15)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):0;
 const modeName=d=>MODES?.[d]?.name||['普通','困難','地獄'][d]||'';
 function eligibleMap(map){return Number.isInteger(map)&&map>=0&&map<MAPS.length;}
 // Price of one consumed unit, using the shop definitions (legacy potions are the standard heal potion).
 function unitPrice(key){
  const [kind,id]=key.split(/:(.+)/);if(kind!=='item')return 0;
  const item=SHOP.find(x=>x.id===(id==='legacy-potion'?'heal_small':id))||globalThis.__EMBERWILD_INVENTORY_STOCK?.item?.(id);
  return Math.max(0,Number(item?.cost??item?.price)||0);
 }
 function itemName(key){
  const [kind,id]=key.split(/:(.+)/);
  if(kind==='gem')return GEMS[gemIndex(id)]?.name||'寶石';
  if(kind==='material')return id;
  if(id==='legacy-potion')return '治療藥水';
  return SHOP.find(x=>x.id===id)?.name||globalThis.__EMBERWILD_INVENTORY_STOCK?.item?.(id)?.name||id;
 }
 // ---------------------------------------------------------------- ledger
 function emptyLedger(){return {version:RULES.version,serial:0,remainders:{},stacks:[],history:[],xpTickets:0};}
 function counts(raw,limit=400){const out={};if(raw&&typeof raw==='object'&&!Array.isArray(raw))for(const [k,v] of Object.entries(raw).slice(0,limit)){const n=num(Number(v));if(n&&k.length<=120&&!['__proto__','constructor','prototype'].includes(k))out[k]=n;}return out;}
 // A voucher body (without id/count). Returns null when anything is malformed.
 function voucherOf(raw){
  if(!raw||typeof raw!=='object'||!eligibleMap(raw.map)||![0,1,2].includes(raw.difficulty)||typeof raw.snapshotId!=='string'||!raw.snapshotId||raw.snapshotId.length>80)return null;
  const v={map:raw.map,difficulty:raw.difficulty,mapName:String(raw.mapName||MAPS[raw.map].name).slice(0,60),levelMin:Math.round(num(raw.levelMin,1,1e4))||1,levelMax:Math.round(num(raw.levelMax,1,1e4))||1,snapshotId:raw.snapshotId,
   xp:Math.round(num(raw.xp)),gold:Math.round(num(raw.gold)),baseGold:Math.round(num(raw.baseGold)),potionCost:Math.round(num(raw.potionCost)),consumed:counts(raw.consumed,40),enemies:counts(raw.enemies,200),expectedItems:counts(raw.expectedItems,200),expectedGear:num(raw.expectedGear,0,1e4),createdAt:num(raw.createdAt),
   // Tickets issued before the duration became editable represent 30 minutes.
   minutes:Number.isInteger(raw.minutes)&&raw.minutes>=1&&raw.minutes<=1440?raw.minutes:30};
  if(v.levelMax<v.levelMin||!Object.keys(v.enemies).length)return null;
  return v;
 }
 function normalize(raw){
  const out=emptyLedger();if(!raw||typeof raw!=='object'||raw.version!==RULES.version)return out;
  out.serial=Math.floor(num(raw.serial,0,1e12));out.xpTickets=Math.floor(num(raw.xpTickets,0,1e9));
  for(const [k,v] of Object.entries(raw.remainders||{}).slice(0,200))if(/^\d+:[012]$/.test(k)&&eligibleMap(Number(k.split(':')[0])))out.remainders[k]=Math.floor(num(v,0,RULES.ticketMs-1)); // index-ok: 執行期「地圖位置:難度」，存檔由 save-id-codec eachMapKeyed 轉 id
  const ids=new Set();
  for(const s of Array.isArray(raw.stacks)?raw.stacks.slice(0,RULES.maxStacks):[]){
   const v=voucherOf(s),count=Number(s?.count);
   if(!v||typeof s.id!=='string'||!/^v\d{1,13}$/.test(s.id)||ids.has(s.id)||!Number.isSafeInteger(count)||count<1||count>1e6)continue;ids.add(s.id);out.stacks.push({id:s.id,count,...v});
  }
  for(const h of Array.isArray(raw.history)?raw.history.slice(-RULES.historyLimit):[])if(h&&typeof h==='object')out.history.push({at:num(h.at),tickets:Math.floor(num(h.tickets,0,1e6)),overlevel:Math.floor(num(h.overlevel,0,1e6)),xp:Math.round(num(h.xp)),gold:Math.round(num(h.gold)),items:counts(h.items,200),gear:Math.floor(num(h.gear,0,1e6)),regions:Array.isArray(h.regions)?h.regions.slice(0,30).map(x=>String(x).slice(0,80)):[]});
  return out;
 }
 function ledger(){if(party.regionVouchers?.version!==RULES.version||!Array.isArray(party.regionVouchers.stacks))party.regionVouchers=normalize(party.regionVouchers);return party.regionVouchers;}
 const sameValue=(a,b)=>JSON.stringify({...a,createdAt:0})===JSON.stringify({...b,createdAt:0});
 function addStack(v,count){
  const l=ledger(),found=l.stacks.find(s=>{const {id,count,...rest}=s;return sameValue(rest,v);});
  if(found){found.count+=count;return found;}
  if(l.stacks.length>=RULES.maxStacks)throw Error('收益券種類過多，請先使用部分收益券');
  const stack={id:'v'+(++l.serial),count,...copy(v)};l.stacks.push(stack);return stack;
 }
 // ---------------------------------------------------------------- issue
 // Locked ticket values from the region's highest-earning snapshot, or null when no snapshot exists.
 function ticketFor(map,difficulty){
  if(!eligibleMap(map))return null;
  const s=S()?.snapshot(map,difficulty);if(!s||!Object.keys(s.perTicket.enemies||{}).length)return null;
  const t=s.perTicket,charge=S()?.voucherSettings?.().chargePotions!==false,potionCost=charge?Math.round(Object.entries(t.consumed||{}).reduce((n,[k,c])=>n+unitPrice(k)*c,0)):0,baseGold=Math.round(t.gold);
  return voucherOf({map,difficulty,mapName:MAPS[map].name+(difficulty?'（'+modeName(difficulty)+'）':''),levelMin:MAPS[map].min,levelMax:MAPS[map].max,snapshotId:s.id,minutes:Math.round(t.ms/60000),xp:t.xp,gold:Math.max(0,baseGold-potionCost),baseGold,potionCost,consumed:t.consumed,
   enemies:t.enemies,expectedItems:t.items,expectedGear:Object.values(t.gear||{}).reduce((a,b)=>a+b,0),createdAt:Date.now()});
 }
 function available(map=party?.map,difficulty=party?.difficulty||0){return !!party&&!!ticketFor(map,difficulty);}
 // How many tickets a span of settled time yields, including the region's saved remainder.
 function quote(map,difficulty,ms){const rem=party?.regionVouchers?.remainders?.[regionKey(map,difficulty)]||0,total=Math.max(0,Math.floor(ms))+rem;return {tickets:Math.floor(total/RULES.ticketMs),remainder:total%RULES.ticketMs};}
 function issue(map,difficulty,ms){
  const v=ticketFor(map,difficulty);if(!v)throw Error('此地區尚未建立收益樣本，無法改領收益券');
  const l=ledger(),q=quote(map,difficulty,ms),key=regionKey(map,difficulty);
  if(q.remainder)l.remainders[key]=q.remainder;else delete l.remainders[key]; // index-ok: 執行期「地圖位置:難度」，存檔由 save-id-codec eachMapKeyed 轉 id
  if(!q.tickets)return 0;
  const mailbox=party.mailbox??=EmberwildAchievements.mailboxDefaults(),id=++mailbox.serial;
  mailbox.messages.push({id,rewardKey:'voucher-'+id,subject:`${v.mapName} ${v.minutes} 分鐘收益券 ×${q.tickets}`,body:`離線探索改領收益券。每張代表在 ${v.mapName} 探索 ${v.minutes} 分鐘的收益。領取後放入背包的道具欄；使用時才計算金幣、經驗券與道具，收益寄到信箱。`,at:Date.now(),read:false,claimed:false,
   attachments:[{type:'regionVoucher',name:v.mapName+' '+v.minutes+' 分鐘收益券',quantity:q.tickets,voucher:v}]});
  return q.tickets;
 }
 // ---------------------------------------------------------------- mailbox
 // Three voucher mail kinds, validated here because the shared mailbox model only knows starter and
 // companion mail:  voucher-<id>        the tickets themselves (claimed into the item inventory),
 //                  voucher-gold-<id>   XP and gold earned by using tickets (claimed by awardXP / gold),
 //                  voucher-items-<id>  items and gear earned by using tickets (claimed by the base mailbox).
 const MAIL=/^voucher-(?:(gold|items|reward)-)?(\d+)$/;
 const mailKind=m=>{const x=typeof m?.rewardKey==='string'&&MAIL.exec(m.rewardKey);return x?(x[1]||'ticket'):null;};
 const isVoucherMail=m=>!!mailKind(m);
 const validateBase=EmberwildAchievements.validateMailbox;
 function attachmentOf(kind,a){
  if(!a||typeof a!=='object'||!Number.isSafeInteger(a.quantity)||a.quantity<1||a.quantity>1e12||typeof a.name!=='string'||!a.name.trim()||a.name.length>200)return null;
  if(kind==='ticket'){const v=voucherOf(a.voucher);return a.type==='regionVoucher'&&v&&a.quantity<=1e6?{type:'regionVoucher',name:a.name,quantity:a.quantity,voucher:v}:null;}
  if(kind==='gold')return ['voucherXp','voucherGold'].includes(a.type)?{type:a.type,name:a.name,quantity:a.quantity}:null;
  if(kind==='reward'&&['voucherGold','voucherXpTicket'].includes(a.type))return {type:a.type,name:a.name,quantity:a.quantity};
  if(a.type==='gear')return a.gear&&typeof a.gear.id==='string'&&Number.isInteger(a.gear.plus)&&a.gear.plus>=0&&a.quantity===1?{type:'gear',name:a.name,quantity:1,gear:copy(a.gear)}:null;
  if(a.type!=='catalogue'||!['item','material','gem'].includes(a.kind)||typeof a.key!=='string'||!a.key||a.key.length>100||/[<>]/.test(a.key)||['__proto__','constructor','prototype'].includes(a.key))return null;
  if(a.kind==='gem'&&!(Number.isInteger(gemIndex(a.key))&&gemIndex(a.key)>=0&&gemIndex(a.key)<GEMS.length))return null;
  return {type:'catalogue',kind:a.kind,key:a.key,name:a.name,quantity:a.quantity};
 }
 EmberwildAchievements.validateMailbox=function(raw){
  if(!raw||!Array.isArray(raw.messages)||!raw.messages.some(isVoucherMail))return validateBase(raw);
  const fail=()=>{throw Error('信箱存檔無效');},vouchers=new Map();
  for(const m of raw.messages.filter(isVoucherMail)){
   const kind=mailKind(m),id=Number(MAIL.exec(m.rewardKey)[2]);
   if(vouchers.has(m.id)||!Number.isSafeInteger(m.id)||m.id<1||m.id>raw.serial||id!==m.id||typeof m.subject!=='string'||!m.subject.trim()||m.subject.length>100||typeof m.body!=='string'||m.body.length>1000||!Number.isSafeInteger(m.at)||typeof m.read!=='boolean'||typeof m.claimed!=='boolean'||m.claimed&&!m.read||!Array.isArray(m.attachments)||m.attachments.length<1||m.attachments.length>(kind==='reward'?RULES.rewardAttachments:6)||kind==='ticket'&&m.attachments.length!==1)fail();
   const attachments=m.attachments.map(a=>attachmentOf(kind,a));if(attachments.some(a=>!a))fail();
   vouchers.set(m.id,{id:m.id,rewardKey:m.rewardKey,subject:m.subject,body:m.body,at:m.at,read:m.read,claimed:m.claimed,attachments});
  }
  const rest=validateBase({...raw,messages:raw.messages.filter(m=>!isVoucherMail(m))});
  if(new Set([...rest.messages.map(m=>m.id),...vouchers.keys()]).size!==rest.messages.length+vouchers.size)fail();
  const others=new Map(rest.messages.map(m=>[m.id,m]));
  return {...rest,messages:raw.messages.map(m=>isVoucherMail(m)?vouchers.get(m.id):others.get(m.id))};
 };
 function pushMail(rewardKey,subject,body,attachments){
  const mailbox=party.mailbox??=EmberwildAchievements.mailboxDefaults(),id=++mailbox.serial;
  mailbox.messages.push({id,rewardKey:rewardKey+id,subject:subject.slice(0,100),body:body.slice(0,1000),at:Date.now(),read:false,claimed:false,attachments});return id;
 }
 // Tickets and XP/gold mail are claimed here; item mail goes through the base claim (bag space, stock limits).
 function claimOwnMail(ids){
  const messages=(party?.mailbox?.messages||[]).filter(m=>ids.includes(m.id)&&['ticket','gold'].includes(mailKind(m))&&!m.claimed);if(!messages.length)return null;
  if(globalThis.__EMBERWILD_SAVE_OWNER===false)return false;
  const h=party.members[0],progressKeys=['hp','won','advanced','skills','active','procSlots','supportLevels','supportSlots','skillLoadout','passiveEnabled','equipped','sockets','gems','stats','ap','sp'];
  const before={vouchers:copy(ledger()),mailbox:copy(party.mailbox),gold:h.gold,build:copy(party.buildSystem),
   members:party.members.map(member=>({member,progress:Object.fromEntries(progressKeys.filter(key=>Object.hasOwn(member,key)).map(key=>[key,copy(member[key])]))}))};
  function restoreClaim(){
   party.regionVouchers=before.vouchers;party.mailbox=before.mailbox;
   for(const {member,progress} of before.members)for(const key of progressKeys){if(Object.hasOwn(progress,key))member[key]=copy(progress[key]);else delete member[key];}
   if(before.build){party.buildSystem=before.build;}
   h.gold=before.gold;
  }
  const out={tickets:0,xp:0,gold:0};
  try{for(const m of messages){
   for(const a of m.attachments){
    if(a.type==='regionVoucher'){addStack(a.voucher,a.quantity);out.tickets+=a.quantity;}
    // XP attachments from before v0.161 are claimed without effect: character XP no longer exists.
    else if(a.type==='voucherXp'){}
    else if(a.type==='voucherGold'){h.gold+=a.quantity;out.gold+=a.quantity;}
   }
   m.claimed=true;m.read=true;
  }}catch(error){restoreClaim();toast(error.message);return false;}
  let saved=false;try{saved=save()===true;}catch{}
  if(!saved){restoreClaim();toast('儲存失敗，附件保留在信箱');return false;}
  return out;
 }
 const claimedText=o=>[o.tickets?o.tickets+' 張收益券已放入背包的道具欄':'',o.xp?'經驗 +'+o.xp.toLocaleString('zh-TW'):'',o.gold?'金幣 +'+o.gold.toLocaleString('zh-TW'):''].filter(Boolean).join('；');
 const claimOneBase=claimMailboxAttachments,claimAllBase=claimAllMailboxAttachments;
 globalThis.claimMailboxAttachments=function(id){
  const m=party?.mailbox?.messages.find(x=>x.id===id),kind=mailKind(m);if(!kind||kind==='items')return claimOneBase(id);
  if(kind==='reward')return claimWithBase([m],()=>claimOneBase(id));
  const out=claimOwnMail([id]);if(out){render();toast('已領取：'+claimedText(out));}return !!out;
 };
 // Reward mail mixes gold and XP vouchers (applied here) with items and gear (claimed by the base mailbox, which ignores
 // the other attachment types). The currency is applied first and rolled back when the base claim fails, so the base
 // claim's single save covers both.
 function claimWithBase(messages,baseClaim){
  if(globalThis.__EMBERWILD_SAVE_OWNER===false)return false;
  const h=party.members[0],l=ledger(),before={gold:h.gold,xp:l.xpTickets};let gold=0,xp=0;
  for(const m of messages)if(!m.claimed)for(const a of m.attachments){if(a.type==='voucherGold')gold+=a.quantity;else if(a.type==='voucherXpTicket')xp+=a.quantity;}
  if(l.xpTickets+xp>1e9){toast('經驗券庫存已達上限，附件保留在信箱');return false;}
  h.gold+=gold;l.xpTickets+=xp;
  let ok=false;try{ok=baseClaim()!==false;}catch(error){toast(error.message||String(error));}
  if(!ok){h.gold=before.gold;ledger().xpTickets=before.xp;}
  return ok;
 }
 globalThis.claimAllMailboxAttachments=function(){
  const ids=(party?.mailbox?.messages||[]).filter(m=>['ticket','gold'].includes(mailKind(m))&&!m.claimed).map(m=>m.id),out=ids.length?claimOwnMail(ids):null;
  if(out===false)return false;
  const rest=(party?.mailbox?.messages||[]).filter(m=>!m.claimed&&!['ticket','gold'].includes(mailKind(m)));
  if(rest.length)return claimWithBase(rest.filter(m=>mailKind(m)==='reward'),()=>claimAllBase());
  if(out){render();toast('已領取：'+claimedText(out));}return !!out;
 };
 // ---------------------------------------------------------------- use
 function stock(h){
  const out={'material:鍛鐵':h.ore,'material:粉塵':h.dust,'item:legacy-potion':h.potions};
  h.gems.forEach((n,i)=>out['gem:'+i]=n);for(const k in h.materials)out['material:'+k]=h.materials[k];
  for(const k in h.healingPotions||{})out['item:'+k]=h.healingPotions[k];for(const k in h.consumables||{})out['item:'+k]=h.consumables[k];
  return out;
 }
 function enemies(v){
  const out=[];
  for(const [key,expected] of Object.entries(v.enemies)){
   const [monsterId,kind,lv,mat]=key.split('|'),n=Math.floor(expected)+(Math.random()<expected%1?1:0);
   for(let i=0;i<n;i++)out.push({monsterId:monsterId||undefined,kind:kind||'normal',lv:Number(lv)||1,mat,difficulty:v.difficulty,region:v.map,name:''});
  }
  return out;
 }
 // Rolls loot of the locked enemies with the existing rules into a scratch copy of the inventory, so the
 // results can be mailed instead of granted. The real inventory, bag and journal are restored untouched.
 function rollLoot(rolls){
  const h=party.members[0],saved={ore:h.ore,dust:h.dust,potions:h.potions,gems:[...h.gems],materials:{...h.materials},healingPotions:{...h.healingPotions},consumables:{...h.consumables},bag:h.bag},inventory=globalThis.EmberwildItems?.snapshot(),claims=party.etherBossClaims,noteBase=note;
  h.gems=[...h.gems];h.materials={...h.materials};h.healingPotions={...h.healingPotions};h.consumables={...h.consumables};h.bag=[];party.etherBossClaims=[...(claims||[])];
  const before=stock(h),items={};
  try{note=()=>{};withHero(h,()=>{for(const stack of rolls)for(const e of enemies(stack))rollEnemyItemLoot(e,{voucher:true});});
   const after=stock(h);for(const k in after){const d=(after[k]||0)-(before[k]||0);if(d>0)items[k]=d;}
   return {items,gear:h.bag.slice()};
  }finally{note=noteBase;Object.assign(h,saved);if(inventory)globalThis.EmberwildItems.restore(inventory);party.etherBossClaims=claims;}
 }
 // One member's estimated kill XP for one ticket: the locked enemy distribution x the current kill XP settings.
 function memberXp(v){
  const cfg=globalThis.__EMBERWILD_CHARACTER_LEVEL?.levelSettings?.()||{};let xp=0;
  for(const [key,n] of Object.entries(v.enemies||{})){const kind=key.split('|')[1];xp+=n*Math.max(0,Number(kind==='boss'?cfg.bossKillXp:kind==='elite'?cfg.eliteKillXp:cfg.monsterKillXp)||0);}
  return xp;
 }
 const teamSize=()=>Math.max(1,typeof heroes==='function'?heroes().length:party?.active?.length||1);
 // Per-ticket plan: locked gold, XP of the active party size, and the enemy rolls for items. No over-level rule.
 function plan(requests){
  const l=ledger(),team=teamSize(),out={tickets:0,full:0,overlevel:0,xp:0,xpTickets:0,team,gold:0,potionCost:0,items:{},gear:0,rows:[],rolls:[]};
  const remaining=new Map(l.stacks.map(s=>[s.id,s.count]));
  for(const r of requests||[]){
   const s=l.stacks.find(x=>x.id===r.id),n=Math.min(Number(r.count)||0,remaining.get(r.id)||0);if(!s||!Number.isSafeInteger(n)||n<1)continue;
   // Repeated requests share the same stock limit before rewards are calculated.
   remaining.set(s.id,remaining.get(s.id)-n);
   const row={id:s.id,name:s.mapName,levelMax:s.levelMax,count:n,full:0,overlevel:0};
   for(let i=0;i<n;i++){
    row.full++;out.xp+=memberXp(s)*team;out.gold+=s.gold;out.potionCost+=s.potionCost;out.gear+=s.expectedGear;out.rolls.push(s);
    for(const [k,c] of Object.entries(s.expectedItems))out.items[k]=(out.items[k]||0)+c;
   }
   out.tickets+=n;out.full+=row.full;out.overlevel+=row.overlevel;out.rows.push(row);
  }
  out.xpTickets=Math.floor(out.xp/RULES.xpPerTicket+1e-9);
  return out;
 }
 function preview(requests){if(!party)return null;const {rolls,...rest}=plan(requests);return rest;}
 const catalogueKey=k=>{const [kind,id]=k.split(/:(.+)/);return kind==='item'&&id==='legacy-potion'?['item','heal_small']:[kind,id];};
 // Uses tickets: removes them and mails XP/gold and items/gear, all in one save. Returns the summary or false.
 function redeem(requests){
  if(!party||globalThis.__EMBERWILD_SAVE_OWNER===false){toast('存檔已由另一分頁使用');return false;}
  if(globalThis.EmberwildOffline?.busy){toast('離線收益結算中，請稍候再使用收益券');return false;}
  const p=plan(requests);if(!p.tickets)return false;
  const backup={vouchers:copy(ledger()),mailbox:copy(party.mailbox),dropPacing:copy(party.dropPacing)},l=ledger();
  try{
   const loot=rollLoot(p.rolls),regions=p.rows.map(r=>r.name).join('、');
   for(const r of p.rows)l.stacks.find(s=>s.id===r.id).count-=r.count;l.stacks=l.stacks.filter(s=>s.count>0);
   const subject=`收益券收益：${regions}`.slice(0,90),note=`使用 ${p.tickets} 張收益券（${regions}）。`;
   // Everything earned by this use goes into one mail.
   const attachments=[p.gold>0?{type:'voucherGold',name:'金幣',quantity:Math.round(p.gold)}:null,p.xpTickets>0?{type:'voucherXpTicket',name:XP_NAME,quantity:p.xpTickets}:null,
    ...Object.entries(loot.items).map(([k,n])=>{const [kind,key]=catalogueKey(k);return {type:'catalogue',kind,key,name:itemName(k),quantity:n};}),...loot.gear.map(g=>({type:'gear',name:equipmentDisplayName(g),quantity:1,gear:g}))].filter(Boolean);
   const mails=attachments.length?[pushMail('voucher-reward-',subject,note+'領取後金幣直接入帳，經驗券與道具放入背包；裝備需要背包空位。',attachments)]:[];
   const total={tickets:p.tickets,overlevel:p.overlevel,xp:Math.round(p.xp),xpTickets:p.xpTickets,team:p.team,gold:Math.round(p.gold),gear:loot.gear.length,items:loot.items,regions:p.rows.map(r=>r.name),mails:mails.length,levelBefore:0,levelAfter:0};
   l.history.push({at:Date.now(),tickets:total.tickets,overlevel:total.overlevel,xp:total.xp,gold:total.gold,items:total.items,gear:total.gear,regions:total.regions});if(l.history.length>RULES.historyLimit)l.history.splice(0,l.history.length-RULES.historyLimit);
   if(save()!==true)throw Error('無法儲存使用結果');
   return total;
  }catch(error){
   party.regionVouchers=backup.vouchers;party.mailbox=backup.mailbox;party.dropPacing=backup.dropPacing;
   toast('收益券使用失敗，收益券維持原狀：'+(error.message||error));return false;
  }
 }
 // ---------------------------------------------------------------- inventory item
 const fmt=n=>Math.round(n).toLocaleString('zh-TW');
 function itemsHTML(items,approx){const rows=Object.entries(items).filter(([,n])=>n>=(approx?.05:1)).sort((a,b)=>b[1]-a[1]);return rows.length?`<ul class="region-voucher-items">${rows.map(([k,n])=>`<li>${esc(itemName(k))} <b>${approx?'約 ':''}×${approx?(n>=10?fmt(n):Math.round(n*10)/10):fmt(n)}</b></li>`).join('')}</ul>`:'<p class="small">無</p>';}
 // Standard item slots (item-presentation.js virtual items): the ticket carries only a short description;
 // earnings are calculated when the player chooses to use it.
 const VIRTUAL=/^region-voucher:(v\d+)$/,MAIL_VIRTUAL=/^region-voucher-mail:([a-z0-9-]{1,60}):([012])(?::(\d+))?$/;
 const regionName=(map,difficulty)=>MAPS[map]?.name?MAPS[map].name+(difficulty?'（'+modeName(difficulty)+'）':''):'地區';
 globalThis.__EMBERWILD_VIRTUAL_ITEM=function(key){
  if(key==='voucher-xp')return {name:'經驗值',glyph:'sparkles',description:'舊版收益券的經驗收益，領取後沒有效果。'};
  if(key==='xp-voucher-mail')return {name:XP_NAME,glyph:'sparkles',description:'每張可為一名人物增加 100 經驗。領取後放入背包的道具欄。'};
  if(key==='xp-voucher'){const n=party?ledger().xpTickets:0;if(!n)return null;return {name:XP_NAME,glyph:'sparkles',description:'每張可為一名人物增加 100 經驗。主角只增加目前職業的經驗。',
   detail:()=>`<p>持有 ${fmt(n)} 張</p>`,actions:()=>`<div class="actions"><button onclick="closeItemDetails();useXpVouchers()">使用</button></div>`};}
  if(key==='voucher-gold')return {name:'金幣',glyph:'coins',description:'收益券的金幣收益。領取附件後直接入帳。'};
  const mail=MAIL_VIRTUAL.exec(key);
  if(mail){const mi=(globalThis.__EMBERWILD_GAMEPLAY_SETTINGS?.maps?.catalog||[]).findIndex(m=>m?.id===mail[1]),name=regionName(mi<0&&/^\d+$/.test(mail[1])?Number(mail[1]):mi,Number(mail[2])),minutes=Number(mail[3]||30);return {name:name+' '+minutes+' 分鐘收益券',glyph:'ticket',description:`記錄在 ${name} 探索 ${minutes} 分鐘的收益。領取後放入背包的道具欄，使用時才計算收益。`};}
  const m=VIRTUAL.exec(key),s=m&&party?ledger().stacks.find(x=>x.id===m[1]):null;if(!s)return null;
  return {name:s.mapName+' '+s.minutes+' 分鐘收益券',glyph:'ticket',description:`記錄在 ${s.mapName} 探索 ${s.minutes} 分鐘的收益。使用時計算金幣、經驗券與道具，收益寄到信箱。`,
   detail:()=>`<p>持有 ${fmt(s.count)} 張</p>`,
   actions:()=>`<div class="actions"><button onclick="closeItemDetails();useRegionVouchers('${esc(s.id)}',1)">使用</button>${s.count>1?`<button onclick="closeItemDetails();useRegionVouchers('${esc(s.id)}',${s.count})">全部使用（${fmt(s.count)}）</button>`:''}</div>`};
 };
 globalThis.__EMBERWILD_VIRTUAL_MAIL_KEY=a=>a?.type==='regionVoucher'?`region-voucher-mail:${globalThis.__EMBERWILD_GAMEPLAY_SETTINGS?.maps?.catalog?.[a.voucher.map]?.id??a.voucher.map}:${a.voucher.difficulty}:${a.voucher.minutes||30}`:a?.type==='voucherXp'?'voucher-xp':a?.type==='voucherXpTicket'?'xp-voucher-mail':a?.type==='voucherGold'?'voucher-gold':null;
 function inventorySlots(){
  if(!party)return {slots:[],action:''};const l=ledger();
  return {slots:[...l.stacks.map(s=>`<div class="account-item-row icon-only-row" data-voucher-stack="${esc(s.id)}">${itemSlotHTML('item','region-voucher:'+s.id,{count:s.count,context:'inventory'})}</div>`),
   ...(l.xpTickets?[`<div class="account-item-row icon-only-row" data-xp-voucher>${itemSlotHTML('item','xp-voucher',{count:l.xpTickets,context:'inventory'})}</div>`]:[])],
   action:l.stacks.length>1?`<button type="button" onclick="useRegionVouchers('all')">一鍵使用全部收益券</button>`:''};
 }
 let pendingRequests=null;
 // The mailbox is a utility dialog that re-renders itself; the voucher dialog takes the modal over.
 function detachModal(){const modal=$('modal');if(String(modal.dataset.view||'').startsWith('utility-'))delete modal.dataset.view;modal.classList.remove('utility-dialog');return modal;}
 globalThis.useRegionVouchers=function(target,count){
  if(!party)return false;const requests=target==='all'?ledger().stacks.map(s=>({id:s.id,count:s.count})):[{id:target,count:Number(count)||1}],p=preview(requests);if(!p?.tickets)return false;
  pendingRequests=requests;const modal=detachModal();
  modal.innerHTML=`<h2>使用收益券 · ${fmt(p.tickets)} 張</h2>${p.rows.map(r=>`<p>${esc(r.name)}：${fmt(r.count)} 張</p>`).join('')}
   <h3>預估收益</h3><p>金幣 ${fmt(p.gold)}${p.potionCost?`（已扣除藥水費用 ${fmt(p.potionCost)}）`:''}</p>
   <p>經驗券 ${fmt(p.xpTickets)} 張（上陣 ${p.team} 人 × 每人預估經驗 ${fmt(p.xp/p.team)}，每 100 經驗一張）</p>
   ${p.full?`<p>裝備 約 ${Math.round(p.gear*10)/10} 件</p><h3>道具（預估）</h3>${itemsHTML(p.items,true)}<p class="small">確認後依地區掉落機率實際抽取道具與裝備，擊殺數計入當日的掉率分段。</p>`:'<p class="small">無</p>'}
   <p class="small">全部收益放在同一封信寄到信箱，領取後入帳。</p>
   <div class="actions"><button type="button" class="primary" onclick="confirmRegionVouchers()">確認使用</button><button type="button" onclick="closeModal()">取消</button></div>`;
  if(!modal.open)modal.showModal();return true;
 };
 globalThis.confirmRegionVouchers=function(){
  const requests=pendingRequests;pendingRequests=null;if(!requests)return false;
  const t=redeem(requests);if(!t){closeModal();return false;}
  const modal=detachModal();
  modal.innerHTML=`<h2>收益已寄到信箱</h2><p>使用 ${fmt(t.tickets)} 張收益券，收益已放在同一封信。</p><p>金幣 ${fmt(t.gold)} · 經驗券 ${fmt(t.xpTickets)} 張 · 裝備 ${fmt(t.gear)} 件</p><h3>道具</h3>${itemsHTML(t.items,false)}<div class="actions"><button type="button" class="primary" onclick="openUtilityPanel('mailbox')">前往信箱</button><button type="button" onclick="closeModal()">關閉</button></div>`;
  if(!modal.open)modal.showModal();render();return true;
 };
 // ---------------------------------------------------------------- XP vouchers
 // Lists every recruited character (protagonist, active and reserve companions) with a level preview.
 let xpPick=null;
 const LV=()=>globalThis.__EMBERWILD_CHARACTER_LEVEL;
 function xpPreview(h,count){
  const L=LV(),max=L.maxCharacterXp(),cur=L.characterXp(h),add=count*RULES.xpPerTicket,after=Math.min(max,cur+add);
  return {cur,max,add,after,overflow:Math.max(0,cur+add-max),before:L.levelFromXp(cur),level:L.levelFromXp(after),useful:Math.ceil(Math.max(0,max-cur)/RULES.xpPerTicket)};
 }
 function xpDialogHTML(){
  const have=ledger().xpTickets,members=party.members,h=members.find(x=>memberKey(x)===xpPick.key)||members[0];xpPick.key=memberKey(h);
  xpPick.count=Math.max(1,Math.min(have,Math.floor(Number(xpPick.count))||1));
  const p=xpPreview(h,xpPick.count),isLead=h===members[0],active=new Set(party.active||[]);
  const rows=members.map((m,i)=>{const q=xpPreview(m,0),k=memberKey(m);return `<label class="xp-voucher-member"><input type="radio" name="xpVoucherTarget" value="${esc(String(k))}" ${k===xpPick.key?'checked':''} onchange="setXpVoucherTarget(this.value)"> ${esc(characterName(m))}<span class="small">（${i===0?'主角 · '+esc(CLASSES[m.job]?.name||''):active.has(k)?'上陣夥伴':'未上陣夥伴'}）Lv.${q.before} · ${fmt(q.cur)} / ${fmt(q.max)}${q.cur>=q.max?' · 已滿':''}</span></label>`;}).join('');
  return `<h2>使用經驗券</h2><p>持有 ${fmt(have)} 張，每張 100 經驗。</p><h3>選擇人物</h3><div class="xp-voucher-members">${rows}</div>
   <h3>使用數量</h3><div class="actions"><button type="button" onclick="setXpVoucherCount(${xpPick.count-1})" ${xpPick.count<=1?'disabled':''}>−1</button><input type="number" min="1" max="${have}" value="${xpPick.count}" aria-label="使用數量" onchange="setXpVoucherCount(this.value)"><button type="button" onclick="setXpVoucherCount(${xpPick.count+1})" ${xpPick.count>=have?'disabled':''}>+1</button>${p.useful>0?`<button type="button" onclick="setXpVoucherCount(${Math.min(have,p.useful)})">升到上限所需（${fmt(Math.min(have,p.useful))}）</button>`:''}<button type="button" onclick="setXpVoucherCount(${have})">全部（${fmt(have)}）</button></div>
   <h3>使用後預覽</h3><p>${esc(characterName(h))}：Lv.${p.before} → <b>Lv.${p.level}</b>（經驗 ${fmt(p.cur)} → ${fmt(p.after)} / ${fmt(p.max)}）</p>
   ${isLead?`<p class="small">主角只會增加目前職業「${esc(CLASSES[h.job]?.name||'')}」的經驗，其他職業的經驗不變。</p>`:''}
   ${p.overflow?`<p class="warning" role="alert">經驗溢出：超過等級上限的 ${fmt(p.overflow)} 經驗會浪費${p.useful>0?`，最多只需要 ${fmt(p.useful)} 張`:'，此人物已達等級上限'}。</p>`:''}
   <div class="actions"><button type="button" class="primary" onclick="confirmXpVouchers()" ${p.useful<1?'disabled':''}>確認使用</button><button type="button" onclick="closeModal()">取消</button></div>`;
 }
 function showXpDialog(){const modal=detachModal();modal.innerHTML=xpDialogHTML();if(!modal.open)modal.showModal();}
 globalThis.useXpVouchers=function(key){if(!party||ledger().xpTickets<1)return false;xpPick={key:key??xpPick?.key??memberKey(party.members[0]),count:1};showXpDialog();return true;};
 globalThis.setXpVoucherTarget=function(key){if(!xpPick)return false;const m=party.members.find(x=>String(memberKey(x))===String(key));if(!m)return false;xpPick.key=memberKey(m);showXpDialog();return true;};
 globalThis.setXpVoucherCount=function(n){if(!xpPick)return false;xpPick.count=Number(n);showXpDialog();return true;};
 // Adds XP without timed boosts: companions through their own record, the protagonist to the current class only.
 function grantXp(h,amount){
  const L=LV();
  if(h!==party.members[0]){const got=globalThis.__EMBERWILD_COMPANION_XP_GAIN?.(h,amount)||0;return got;}
  L.ensureHero(h);const before=L.characterXp(h),lvBefore=L.characterLevel(h),want=Math.min(amount,Math.max(0,L.maxCharacterXp()-before));
  globalThis.__EMBERWILD_TEAM_GAIN?.(h,want);
  const gain=L.characterXp(h)-before,lvAfter=L.characterLevel(h);
  if(gain>0)for(const fn of globalThis.__EMBERWILD_LEVEL_LISTENERS||[])fn(h,gain,lvBefore,lvAfter);
  if(lvAfter>lvBefore){note(`${characterName(h)}・人物等級提升至 Lv.${lvAfter}`);globalThis.__EMBERWILD_SKILL_REFRESH?.();}
  return gain;
 }
 function useXp(key,count){
  if(!party||globalThis.__EMBERWILD_SAVE_OWNER===false){toast('存檔已由另一分頁使用');return false;}
  const l=ledger(),h=party.members.find(x=>memberKey(x)===key),n=Math.floor(Number(count));
  if(!h||!Number.isSafeInteger(n)||n<1||n>l.xpTickets)return false;
  const p=xpPreview(h,n);if(p.useful<1){toast('此人物已達等級上限');return false;}
  const before={tickets:l.xpTickets,level:copy(h.companionLevel),build:copy(party.buildSystem),skills:copy(h.skills),support:copy(h.supportLevels)};
  try{
   l.xpTickets-=n;const gain=grantXp(h,p.add);
   if(gain<1)throw Error('無法增加經驗');
   if(save()!==true)throw Error('儲存失敗');
   return {gain,level:LV().characterLevel(h),before:p.before};
  }catch(error){
   ledger().xpTickets=before.tickets;if(before.level===undefined)delete h.companionLevel;else h.companionLevel=before.level;
   if(before.build)party.buildSystem=before.build;h.skills=before.skills;h.supportLevels=before.support;
   toast('經驗券使用失敗，經驗券維持原狀：'+(error.message||error));return false;
  }
 }
 globalThis.confirmXpVouchers=function(){
  if(!xpPick)return false;const h=party.members.find(x=>memberKey(x)===xpPick.key),t=useXp(xpPick.key,xpPick.count);xpPick=null;
  if(!t){closeModal();return false;}
  const modal=detachModal();modal.innerHTML=`<h2>已使用經驗券</h2><p>${esc(characterName(h))}獲得 ${fmt(t.gain)} 經驗：Lv.${t.before} → Lv.${t.level}</p><div class="actions"><button type="button" class="primary" onclick="closeModal()">關閉</button></div>`;
  if(!modal.open)modal.showModal();render();return true;
 };
  // ---------------------------------------------------------------- save
 const createBase=createParty;createParty=function(...args){const p=createBase.apply(this,args);p.regionVouchers=emptyLedger();return p;};
 const validatePartyBase=validateParty;validateParty=function(data){const p=validatePartyBase(data);p.regionVouchers=normalize(data?.regionVouchers);return p;};
 globalThis.EmberwildRegionVouchers={RULES,inventorySlots,normalize,ticketFor,available,quote,issue,redeem,preview,unitPrice,memberXp,xpPreview,useXp,ledger:()=>party?copy(ledger()):null};
})();
