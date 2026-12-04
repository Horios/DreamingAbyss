const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {loadRuntime}=require('./headless-runtime.cjs'),seed=require('../data/balance.json'),root=path.resolve(__dirname,'..');
const json=(r,code)=>JSON.parse(r.run('JSON.stringify('+code+')'));
function game(){const r=loadRuntime(root);r.ctx.seed=structuredClone(seed);r.run('applyBalanceConfig(seed,{persist:false});selectSaveSlot(1);start(0);closeModal();');return r;}
test('standard shop stages, buying early, level gates, quantities, folding and rollback use the existing shop',()=>{
 // 只保留第一張地圖：商店只有 Lv.1 階段（單一階段時沒有折疊區塊）。
 const r=game();
 assert.deepEqual(json(r,'__EMBERWILD_EQUIPMENT_SHOP.currentOffers().map(s=>s.level)'),[1]);
 assert.equal(r.run("buyEquipmentShopOffer('equipment_lv20/job0-slot0-form0')"),false,'removed stages cannot be bought');
 r.run("state.gold=100000;save();setShopCategory('equipment');");
 const before=json(r,'({gold:state.gold,bag:state.bag.length})');assert.equal(r.run("buyEquipmentShopOffer('equipment_lv1/job0-slot0-form0',2)"),true);
 const g=json(r,'state.bag.at(-1)');assert.equal(g.equipmentLevel,1);assert.equal(g.baseSnapshot,undefined);assert.equal(g.powerTier,undefined);assert.deepEqual(g.affix,[]);assert.equal(g.prefixId,undefined);assert.equal(g.suffixId,undefined);
 assert(r.run('state.gold')<before.gold);assert.equal(r.run('state.bag.length'),before.bag+2);
 assert.equal(r.run('eligibleWearers(state.bag.at(-1)).length'),1);
 const current=json(r,'({gold:state.gold,bag:state.bag.length})');r.run('globalThis.realSave=save;save=()=>false;');assert.equal(r.run("buyEquipmentShopOffer('equipment_lv1/job0-slot0-form0',2)"),false);assert.deepEqual(json(r,'({gold:state.gold,bag:state.bag.length})'),current);r.run('save=realSave;');
 assert.equal(r.run("buyEquipmentShopOffer('equipment_lv1/job0-slot0-form0',NaN)"),false);
 assert.deepEqual(r.errors,[]);
});
test('shop bases for every class/slot are deterministic and a blank item can be enhanced and rerolled without changing its base or level',()=>{
 const r=game();const result=json(r,`(()=>{const out=[];for(const entry of seed.shopSettings.equipmentStages[0].entries){const a=createEquipmentShopGear('equipment_lv1',entry.id),b=createEquipmentShopGear('equipment_lv1',entry.id);out.push({slot:a.slot,job:a.job,jobs:gearWearableJobs(a),affix:a.affix.length,same:JSON.stringify(gearBaseStats(a))===JSON.stringify(gearBaseStats(b)),tier:'tier' in a||'powerTier' in a});}state.gold=100000;state.dust=1000;state.ore=1000;buyEquipmentShopOffer('equipment_lv1/job0-slot0-form0');const g=state.bag.at(-1);const before={base:JSON.stringify(gearBaseStats({...g,plus:0})),level:gearRequiredLevel(g)};reroll(g.id);const draft=inlineAffixDrafts.get(affixDraftKey(g));resolveInlineAffix(g.id,true);const cost=rerollCostFor(g);enhance(g.id);return {out,before,after:{base:JSON.stringify(gearBaseStats({...g,plus:0})),level:gearRequiredLevel(g)},plus:g.plus,affixes:g.affix.length,draft:draft.length,cost};})()`);
 // v0.215: 18 general templates; 布袍 is the priest's armor, so every class has a wearable entry in every slot.
 assert.equal(result.out.length,18);for(let job=0;job<4;job++)for(let slot=0;slot<4;slot++)assert(result.out.some(r=>r.jobs.includes(job)&&r.slot===slot),job+':'+slot);assert(result.out.every(r=>r.same&&r.affix===0&&!r.tier));assert.deepEqual(result.before,result.after);assert.equal(result.plus,1);assert.equal(result.affixes,1,'one affix per roll');assert.equal(result.draft,1);assert.equal(result.cost.dust,seed.balance.affixes.rerollCost.dustPerRoll);assert.equal(result.cost.gold,seed.balance.affixes.rerollCost.gold);
 assert.equal(r.run('typeof rerollEquipmentPowerTier'),'undefined');
 assert.deepEqual(r.errors,[]);
});
test('every normal and BOSS piece uses the fixed slot base; BOSS exclusive effects are separate from it',()=>{
 const r=game();const B=seed.balanceSettings.equipment.baseStats;const rows=json(r,`(()=>{const out=[];for(let job=0;job<4;job++)for(let slot=0;slot<4;slot++){const g=gear(slot,0,job);g.formJob=job;g.form=0;g.affix=[];out.push({kind:'normal',slot,raw:gearStatBreakdown(g).raw,form:itemForm(g)?.baseStat});}for(let job=0;job<4;job++)for(let mi=0;mi<MAPS.length;mi++){if(worldIsFinalMap(mi))continue;const g=bossGear(mi,job,0);out.push({kind:'boss',slot:g.slot,raw:gearStatBreakdown(g).raw,affixes:g.affix.length,tier:'tier' in g||'powerTier' in g});}return out;})()`);
 const expected=(slot,form)=>slot===0?{hp:0,atk:B.weaponAttack,def:0}:slot===1?{hp:B.armorHp,atk:0,def:B.armorDefense}:slot===2&&form==='defense'?{hp:0,atk:0,def:B.offhandDefense}:slot===2?{hp:B.offhandHp,atk:B.offhandAttack,def:0}:{hp:B.accessoryHp,atk:B.accessoryAttack,def:0};
 for(const row of rows){assert.deepEqual(row.raw,expected(row.slot,row.kind==='boss'?null:row.form),JSON.stringify(row));if(row.kind==='boss'){assert.equal(row.affixes,1);assert.equal(row.tier,false);}}
 r.run('state.gold=100000;state.dust=1000;globalThis.bossItem=bossGear(0,0,0);state.bag.push(bossItem);globalThis.bossBefore=JSON.stringify(gearStatBreakdown(bossItem).body);reroll(bossItem.id);resolveInlineAffix(bossItem.id,true);');assert.equal(r.run('JSON.stringify(gearStatBreakdown(bossItem).body)===bossBefore'),true);assert.equal(r.run('bossItem.affix.length'),1);
 assert.deepEqual(r.errors,[]);
});
test('legacy equipment with tier, strength grade and plus above the cap reloads with the current fixed values',()=>{
 const r=game();const out=json(r,`(()=>{const g={id:'legacy-item',name:'舊板甲',tier:10,slot:1,rar:2,plus:4,affix:[{type:1,rank:2,value:9}],job:0,difficulty:2,powerTier:10,formJob:0,form:0};state.bag.push(g);const raw=packParty();raw.members[0].bag.find(x=>x.id==='legacy-item').plus=11;loadParty(raw);const back=findGear('legacy-item');const next=exportableBalance();next.balanceSettings.equipment.baseStats.armorHp=10;applyBalanceConfig(next,{persist:false});return {plus:back.plus,keys:Object.keys(back),reloaded:gearBaseStats(back)};})()`);
 // 鐵甲 +5: hp 8+25, def 2+5; publishing a new armor base changes owned items too (no stored base since v0.266).
 assert.equal(out.plus,5);assert.equal(out.keys.includes('tier'),false);assert.equal(out.keys.includes('powerTier'),false);assert.deepEqual(out.reloaded,{hp:35,atk:0,def:7});assert.deepEqual(r.errors,[]);
});
test('a map clear is recorded once and survives reload; per-enemy kills do not clear an unfinished boss stage',()=>{
 const r=game();assert.deepEqual(json(r,'__EMBERWILD_EQUIPMENT_SHOP.currentOffers().map(s=>s.level)'),[1]);
 r.run("party.achievements.bossKills[0]=1;save()");assert.equal(r.run('party.mapClears?.map0'),undefined);
 r.run("recordMapClear(0);globalThis.saved=packParty();loadParty(saved)");assert.equal(r.run('party.mapClears.map0'),true);assert.equal(r.run('recordMapClear(0)'),false);
 assert.deepEqual(r.errors,[]);
});
test('completing a real boss stage records its map once, including stages with multiple bosses',()=>{
 const r=game();r.run("globalThis.multi=exportableBalance();const extra=structuredClone(multi.balanceSettings.monsters.catalog.find(m=>m.mapIndex===0&&m.kind==='boss'));extra.id='map0_boss_extra';extra.name='測試第二首領';extra.bossStageCount=1;multi.balanceSettings.monsters.catalog.push(extra);multi.balanceSettings.maps.catalog[0].bossStageMode='fixed';applyBalanceConfig(multi,{persist:false});party.map=0;syncParty();bossProgressEntry(0).charges=1;startBossChallenge();globalThis.bosses=foes.filter(e=>e.kind==='boss');");
 r.run("bosses[0].hp=0;rewardGroupKill(bosses[0]);");assert.equal(r.run('party.mapClears?.map0'),undefined);
 r.run("for(const e of foes){e.hp=1;e.atk=0;}for(const h of heroes())h.hp=stats(h).hp;closeModal();running=true;for(let i=0;i<500&&party.bossChallenge?.active;i++)EmberwildSecondsCombat.step();");assert.equal(r.run('party.mapClears.map0'),true);assert.equal(r.run('recordMapClear(0)'),false);assert.deepEqual(r.errors,[]);
});
test('roaming gear is rare, boosters still multiply it, low maps no longer attenuate gear and material/forge income remains',()=>{
 const r=game();const out=json(r,`(()=>{const d=GAMEPLAY_SETTINGS.drops.entries,gear=d.find(x=>x.id==='gear_pool_map0_mob0_normal'),mat=d.find(x=>x.id==='map0_mob0_material_normal'),boss=d.find(x=>x.id==='boss_gear'),e={monsterId:'map0_mob0',mat:'黏稠凝膠',kind:'normal',region:0,difficulty:0};const a=effectiveDropChance(gear,e,0),boosted=effectiveDropChance(gear,e,1);setCharacterLevel(60,playerHero());syncParty();const suppressed=effectiveDropChance(gear,e,0),material=effectiveDropChance(mat,e,0);let dust=0;const before=state.ore;for(let i=0;i<30;i++)rollConfiguredDrops(e,()=>0);dust=state.ore-before;/* v0.180: the former 粉塵 drop rules give 鍛鐵 */return {a,boosted,suppressed,material,boss:boss.chanceByDifficulty,dust,ore:state.ore,materials:state.materials['黏稠凝膠'],daily:GAMEPLAY_SETTINGS.quests.design.daily.entries.find(x=>x.id==='daily_salvage').objectives[0]};})()`);
 const published=id=>seed.balanceSettings.drops.entries.find(x=>x.id===id).chanceByDifficulty;
 assert.equal(out.a,published('gear_pool_map0_mob0_normal')[0]);assert.equal(out.boosted,out.a*2);assert.equal(out.suppressed,out.a,'no level-gap attenuation since v0.161');assert.equal(out.material,published('map0_mob0_material_normal')[0]);assert.deepEqual(out.boss,published('boss_gear'));assert(out.dust>=30);assert(out.materials>=30);assert.equal(out.daily.quantityMax,1);assert.deepEqual(r.errors,[]);
});
test('published JSON roundtrips all new fields and rejects invalid equipment references',()=>{
 const r=game();assert.equal(r.run('EmberwildBalanceDocument.inspect(exportableBalance()).length'),0);
 assert.deepEqual(json(r,'validateBalanceConfig(exportableBalance()).shopSettings.equipmentStages'),seed.shopSettings.equipmentStages);
 r.run('globalThis.bad=exportableBalance();bad.shopSettings.equipmentStages[0].entries[0].formId="missing"');assert.throws(()=>r.run('validateBalanceConfig(bad)'),/商品引用/);
 r.run('bad=exportableBalance();bad.balanceSettings.equipment.baseStats.weaponAttack=-1');assert.throws(()=>r.run('validateBalanceConfig(bad)'));
 assert.deepEqual(r.errors,[]);
});

