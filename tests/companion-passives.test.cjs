const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {loadRuntime,ADD_TEST_COMPANIONS}=require('./headless-runtime.cjs'),M=require('../js/skills/passive-model.js');
const root=path.resolve(__dirname,'..');
const json=(r,code)=>JSON.parse(r.run(`JSON.stringify(${code})`));
// v0.228: the game ships 洛恩 (10) and 艾琳 (13); 11／12／14 are skill-less test companions.
function game(lv=60){const r=loadRuntime(root);r.run(ADD_TEST_COMPANIONS);r.run(`selectSaveSlot(1);start(0);closeModal();party.cleared=playerHero().won=${lv}===60;syncParty();for(const id of [10,11,12,13,14]){recruitCompanion(id);closeModal();}setPartyCharacterLevel(${lv});globalThis.testFoe=()=>({id:'passive-foe',name:'測試敵人',hp:100000,maxhp:100000,atk:20,def:10,lv:1,kind:'normal',region:0,difficulty:0,element:'physical',race:'beast'});`);return r;}

test('Passive contract is identical in the game and designer; invalid effects and references fail atomically',()=>{
 for(const bad of [[{...M.defaults[0],id:'bad id'}],[M.defaults[0],M.defaults[0]],[{...M.defaults[0],effects:[{key:'unknown',value:10}]}],[{...M.defaults[0],effects:[{key:'attackPct',value:NaN}]}],[{...M.defaults[0],target:'enemies'}]])assert.throws(()=>M.normalize(bad));
 const r=game(),before=r.run('JSON.stringify(exportableBalance())');
 assert.throws(()=>r.run(`const bad=exportableBalance();bad.companions[0].passives=['missing'];applyBalanceConfig(bad);`),/不存在的被動/);
 assert.equal(r.run('JSON.stringify(exportableBalance())'),before);
});

test('Companions automatically unlock their exclusive core and support skills at the configured character level',()=>{
 const r=game(1),out=json(r,`(()=>{const rows=[];for(const h of party.members.slice(1)){const p=__EMBERWILD_COMPANION_TEST_API.companionPlan(h);party.active=[memberKey(playerHero()),memberKey(h)];for(const [kind,indices] of [['core',p.core],['support',p.support]])for(const i of indices){const level=kind==='core'?CLASSES[h.job].skills[i][2]:SUPPORT[h.job][i].level;setCharacterLevel(Math.max(1,level-1),h);__EMBERWILD_COMPANION_TEST_API.applyPlan(h);const before=(kind==='core'?h.skills:h.supportLevels)[i];setCharacterLevel(level,h);__EMBERWILD_COMPANION_TEST_API.applyPlan(h);foes=[testFoe()];/* v0.228: 復活 (v0.226) needs a fallen ally. */if(kind==='core'&&CLASSES[h.job].skills[i][5]==='revive')playerHero().hp=0;rows.push({level,before,learned:(kind==='core'?h.skills:h.supportLevels)[i],cast:kind==='core'?castPartySkill(h,i,battleStats(h)):castSupport(h,i),mastery:Object.hasOwn(h,'mastery')});}}return rows;})()`);
 for(const row of out){assert.equal(row.before,Number(row.level<=1));assert.equal(row.learned,1);assert.notEqual(row.cast,false);assert.equal(row.mastery,false);}assert.deepEqual(r.errors,[]);
});

test('Obsolete companion mastery is removed from old saves, runtime, snapshots and repeated reloads; player character XP still grows',()=>{
 const r=game(),out=json(r,`(()=>{const raw=structuredClone(packParty());for(const h of raw.members.slice(1))h.mastery={obsolete:999999};for(const p of Object.values(raw.companionProfiles)){p.masteryLevel=99;p.requiredMastery="sword";p.requiredMasteryLevel=100;}loadParty(raw);for(const h of party.members.slice(1))__EMBERWILD_CHARACTER_LEVEL.gainCharacterXp(h,100);setCharacterLevel(2,playerHero());const before=characterXp(playerHero());__EMBERWILD_CHARACTER_LEVEL.gainCharacterXp(playerHero(),7);save();loadParty(JSON.parse(localStorage.getItem(KEY)));loadParty(structuredClone(packParty()));return {playerGain:characterXp(playerHero())-before,saved:packParty(),raw:JSON.parse(localStorage.getItem(KEY))};})()`);
 assert.equal(out.playerGain,7);
 for(const d of [out.saved,out.raw]){for(const h of d.members.slice(1))assert(!Object.hasOwn(h,'mastery'));for(const p of Object.values(d.companionProfiles))for(const key of ['mastery','masteryLevel','requiredMastery','requiredMasteryLevel'])assert(!Object.hasOwn(p,key));}
 const restarted=loadRuntime(root,'index.html',Object.fromEntries(r.values));assert.equal(restarted.run('party.members.length'),6);assert.equal(restarted.run("party.members.slice(1).some(h=>Object.hasOwn(h,'mastery'))"),false);assert.equal(restarted.run('partyMember(10).skills[__EMBERWILD_COMPANION_TEST_API.companionPlan(partyMember(10)).core[0]]'),1);
});

test('Permanent attack, defense and HP use existing stat aggregation, work in reserves and never expire or stack per round',()=>{
 const r=game(8),out=json(r,`(()=>{const d=exportableBalance();const tank=d.companions.find(p=>p.id===11);d.passiveDefinitions.push({id:'test-health',partnerId:11,name:'生命強化（測試）',kind:'buff',target:'self',requiredLevel:0,effects:[{key:'hpPct',value:10}]});/* v0.228: test companion 11 has no passives of its own, so it gets the defense passive too. */d.passiveDefinitions.push({id:'test-guard',partnerId:11,name:'防禦強化（測試）',kind:'buff',target:'self',requiredLevel:0,effects:[{key:'defensePct',value:10}]});tank.passives.push('test-guard','test-health');applyBalanceConfig(d,{persist:false});const withPassives=party.members.slice(1).map(h=>stats(h)),assignments=d.companions.map(p=>p.passives.slice());for(const p of d.companions)p.passives=[];applyBalanceConfig(d,{persist:false});const base=party.members.slice(1).map(h=>stats(h));d.companions.forEach((p,i)=>p.passives=assignments[i]);applyBalanceConfig(d,{persist:false});party.active=[memberKey(playerHero())];const first=party.members.slice(1).map(h=>stats(h));for(let i=0;i<100;i++){partyClock++;for(const h of party.members)stats(h);}resetEncounter();return {withPassives,base,first,last:party.members.slice(1).map(h=>stats(h)),timedEffects:effects.length};})()`);
 // The base is shown rounded while the character level adds fractional stats (v0.179), so allow one point of rounding.
 const near=(a,b,m)=>assert(Math.abs(a-b)<=1,m+': '+a+' vs '+b);
 near(out.withPassives[0].atk,Math.round(out.base[0].atk*1.1),'attack');near(out.withPassives[1].def,Math.round(out.base[1].def*1.1),'defense');near(out.withPassives[1].hp,Math.round(out.base[1].hp*1.1),'HP');assert(out.withPassives[0].atk>out.base[0].atk&&out.withPassives[1].def>out.base[1].def&&out.withPassives[1].hp>out.base[1].hp);
 assert.deepEqual(out.first,out.last);assert.deepEqual(out.first,out.withPassives);assert.equal(out.timedEffects,0);
});

// v0.262: 艾琳 (13) keeps 治癒禱言 (active heal), 復活 and 神聖庇護 (proc shield); the proc heal, regen support and the
// built-in healing passive were removed, so the test adds its own healingPct passive.
test('Healing passive scales real active heals; shields remain independent',()=>{
 const r=game(),out=json(r,`(()=>{party.active=[0,13];const h=partyMember(13),d=exportableBalance();d.passiveDefinitions.push({id:'test-healing',partnerId:13,name:'治療強化（測試）',kind:'buff',target:'self',requiredLevel:0,effects:[{key:'healingPct',value:50}]});d.companions.find(p=>p.id===13).passives.push('test-healing');applyBalanceConfig(d,{persist:false});const v=battleStats(h),heal=CLASSES[3].skills.findIndex(s=>s[5]==='heal'&&s[1]==='active'&&s[6].partnerId===13&&!s[6].deleted);const actual=i=>{playerHero().hp=1;h.hp=stats(h).hp;castPartySkill(h,i,v);return playerHero().hp-1;};const active=actual(heal),expected=Math.min(stats(playerHero()).hp-1,Math.round(v.atk*skillPower(heal,h)*1.5));const shield=CLASSES[3].skills.findIndex(s=>s[5]==='shield'&&s[6].partnerId===13&&!s[6].deleted);h.shield=0;castPartySkill(h,shield,v);return {heal,shield,active,expected,shieldValue:h.shield,expectedShield:Math.round(v.atk*skillPower(shield,h))};})()`);
 assert(out.heal>=0&&out.shield>=0,JSON.stringify(out));assert.equal(out.active,out.expected);assert.equal(out.shieldValue,out.expectedShield);
});

test('Allied auras and enemy debuffs follow the living active owner; multiple owners stack once and removed owners leave no residue',()=>{
 const r=game(),out=json(r,`(()=>{const d=exportableBalance();for(const p of d.companions)p.passives=[];d.passiveDefinitions.push(...[{id:'aura10',partnerId:10,name:'攻防光環',kind:'buff',target:'allies',effects:[{key:'flatAttack',value:5},{key:'guard',value:10}]},{id:'aura12',partnerId:12,name:'攻防光環',kind:'buff',target:'allies',effects:[{key:'flatAttack',value:5},{key:'guard',value:10}]},{id:'debuff',partnerId:12,name:'衰弱破甲',kind:'debuff',target:'enemies',effects:[{key:'weaken',value:20},{key:'fracture',value:30}]}]);applyBalanceConfig(d,{persist:false});party.active=[0,10,12];const base=stats(playerHero()).atk;d.companions.find(p=>p.id===10).passives=['aura10'];d.companions.find(p=>p.id===12).passives=['aura12','debuff'];applyBalanceConfig(d,{persist:false});foes=[testFoe()];const inspect=()=>({atk:stats(playerHero()).atk,guard:effectTotal(heroKey(playerHero()),'guard'),weaken:effectTotal(foes[0].id,'weaken'),fracture:effectTotal(foes[0].id,'fracture')});const both=inspect();partyMember(12).hp=0;const dead=inspect();party.active=[0];const reserve=inspect();return {base,both,dead,reserve};})()`);
 // Fixed attack is added before the existing attack multipliers, so the sum can round by 1 (v0.161 base stats are small).
 assert(Math.abs(out.both.atk-(out.base+10))<=1,out.both.atk+' vs '+(out.base+10));assert.equal(out.both.guard,.2);assert.equal(out.both.weaken,.2);assert.equal(out.both.fracture,.3);assert(Math.abs(out.dead.atk-(out.base+5))<=1);assert.equal(out.dead.guard,.1);assert.equal(out.dead.weaken,0);assert.equal(out.dead.fracture,0);assert.deepEqual(out.reserve,{atk:out.base,guard:0,weaken:0,fracture:0});
});

test('Signed stat penalties, skill power, proc chance and element effects have real effects, with valid stat floors',()=>{
 const r=game(),out=json(r,`(()=>{const d=exportableBalance();d.passiveDefinitions.push({id:'tradeoff',partnerId:12,name:'代價與力量',kind:'debuff',target:'self',effects:[{key:'hpPct',value:-200},{key:'flatDefense',value:-999},{key:'power',value:25},{key:'procChance',value:100},{key:'elementDamagePct',value:30,element:'fire'}]});d.companions.find(p=>p.id===12).passives=['tradeoff'];applyBalanceConfig(d,{persist:false});const h=partyMember(12);return {stats:stats(h),power:effectTotal(heroKey(h),'power'),chance:procChance(__EMBERWILD_COMPANION_TEST_API.companionPlan(h).proc[0],h)};})()`);
 assert.equal(out.stats.hp,1);assert.equal(out.stats.def,0);assert.equal(out.stats.elementDamage.fire,.3);assert.equal(out.power,.25);assert.equal(out.chance,1);
});


