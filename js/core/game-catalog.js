'use strict';
// Built-in static catalog; game runtime keeps ownership of mutations and migrations.
const CLASSES=[{name:'戰士',advanced:'破曉騎士',icon:'',desc:'堅守前線，以重擊與護盾承受攻勢。',hp:155,atk:19,def:9,main:'力量',skills:[['裂地斬','active',1,3,2.4,'damage'],['堅毅壁壘','active',4,6,1.6,'shield'],['反擊之刃','proc',7,0,.9,'damage'],['浴血重擊','proc',11,0,.45,'drain'],['聖鋼裁決','active',15,4,3.8,'damage'],['不屈戰意','proc',20,0,1.1,'shield']]},{name:'法師',advanced:'星火賢者',icon:'',desc:'法術普攻，以高倍率魔法突破敵人防線。',hp:105,atk:26,def:4,main:'智力',skills:[['火焰箭','active',1,3,2.8,'damage'],['冰霜護幕','active',4,5,1.5,'shield'],['餘燼爆發','proc',7,0,1.3,'damage'],['奧術汲取','proc',11,0,.5,'drain'],['灼熱射線','active',15,5,5.6,'damage'],['魔力迴響','proc',20,0,1.9,'damage']]},{name:'弓箭手',advanced:'逐風遊俠',icon:'',desc:'高暴擊遠程射擊，連續觸發追擊。',hp:120,atk:23,def:5,main:'敏捷',skills:[['穿透箭','active',1,3,2.6,'damage'],['林間休憩','active',4,5,1.3,'heal'],['連射','proc',7,0,1.2,'damage'],['獵手印記','proc',11,0,1.5,'damage'],['疾風箭雨','active',15,4,4,'damage'],['生命之箭','proc',20,0,.8,'drain']]},{name:'牧師',advanced:'晨光主教',icon:'',desc:'聖光普攻，治癒與庇護維持長期作戰。',hp:130,atk:20,def:7,main:'精神',skills:[['聖光審判','active',1,3,2.5,'damage'],['治癒禱言','active',4,4,1.8,'heal'],['懲戒','proc',7,0,1.1,'damage'],['生命泉源','proc',11,0,.8,'heal'],['黎明聖印','active',15,4,3.8,'damage'],['神聖庇護','proc',20,0,1.4,'shield']]}];
const MAPS=[{name:'無名密林',min:1,max:5,icon:'',color:'#34483a',mobs:[['苔原史萊姆','','黏稠凝膠'],['林間野狼','','完整狼牙'],['迷路樹精','','活性樹芯']],boss:['古木守望者','','古木年輪']}];
// Each gem ID identifies one of five independent effects at one of three tiers.
const GEM_NAMES=['赤焰石','疾風石','靈巧石','生息石','守護石'];
const GEM_COLORS=['#ec5555','#51b878','#a57be4','#e9eef7','#559ff0'];
const GEM_KINDS=GEM_NAMES.length;
const GEMS=Array.from({length:GEM_KINDS*3},(_,id)=>{
 const kind=id%GEM_KINDS,tier=Math.floor(id/GEM_KINDS);
 const desc=['攻擊 +'+2*(tier+1),'速度 +'+(tier+1)+'%','暴擊率 +'+(tier+1)+'%','生命 +'+10*(tier+1),'防禦 +'+(tier+1)][kind];
 return {name:GEM_NAMES[kind]+'・'+(tier+1)+'階',desc,icon:'',color:GEM_COLORS[kind],kind,tier:tier+1};
});

const SLOTS=['武器','護甲','副手','飾品'];const RARITY=['普通','精良','稀有','傳說'];const AFFIX=['攻擊','生命','防禦','暴擊'];

const QUESTS=[{id:'slime_gel',title:'滲水的藥膏罐',desc:'在無名密林收集 5 份黏稠凝膠，交給營地藥師調配防水藥膏。',mat:'黏稠凝膠',n:5,gold:60,ore:3},{id:'wolves',title:'林道巡夜的隱患',desc:'擊敗 8 頭林間野狼，並帶回 4 顆完整狼牙交給巡林老獵手。',mat:'完整狼牙',n:4,gold:90,ore:5},{id:'treant_core',title:'枯枝與新芽',desc:'收集 3 塊活性樹芯與 2 瓶治療藥水(小)，送去給趕工修車的營地木匠。',mat:'活性樹芯',n:3,gold:130,ore:8}];

const CLASS_GEAR=[['長劍','板甲','戰旗','飾品'],['法杖','法袍','魔典','飾品'],['長弓','皮甲','箭袋','飾品'],['權杖','聖衣','聖徽','飾品']];
const BOSS_GEAR=['古木誓約','礦脈共鳴','暮沼咒印','永凍之誓','熔核意志','隕星遺產'];

const MODES=[{name:'普通',hp:1,atk:1,def:1,xp:1,equip:[.22,.55,1],gem:[.04,.12,.35],boss:.25,ore:1,rare:.0015},{name:'困難',hp:1.8,atk:1.35,def:1.2,xp:1.3,equip:[.38,.75,1],gem:[.08,.22,.5],boss:.4,ore:1.5,rare:.004},{name:'地獄',hp:3,atk:1.8,def:1.45,xp:1.65,equip:[.55,.95,1],gem:[.13,.35,.7],boss:.6,ore:2,rare:.008}];
// 目前開放的難度（困難、地獄暫時關閉，數值保留）。
const DIFFICULTY_OPEN=[0];globalThis.DIFFICULTY_OPEN=DIFFICULTY_OPEN;


const SUPPORT=[
 [{name:'戰吼',target:'allies',kind:'attack',value:.18,duration:10,cooldown:16,level:1}, {name:'守護誓言',target:'weakest',kind:'guard',value:.30,duration:8,cooldown:14,level:7}, {name:'破甲怒吼',target:'enemies',kind:'fracture',value:.20,duration:8,cooldown:15,level:15}],
 [{name:'奧術共鳴',target:'allies',kind:'power',value:.20,duration:10,cooldown:17,level:1}, {name:'時間凝滯',target:'enemies',kind:'weaken',value:.18,duration:7,cooldown:14,level:7}, {name:'元素灼印',target:'enemy',kind:'followup',element:'fire',value:.25,duration:10,cooldown:16,level:15}],
 [{name:'鷹眼指引',target:'allies',kind:'critical',value:.10,duration:12,cooldown:18,level:1}, {name:'獵手標記',target:'enemy',kind:'damageAmp',element:'physical',value:.20,duration:10,cooldown:15,level:7}, {name:'風行庇佑',target:'allies',kind:'guard',value:.15,duration:8,cooldown:16,level:15}],
 [{name:'晨光祝福',target:'allies',kind:'regen',value:.025,duration:10,cooldown:16,level:1}, {name:'聖光庇護',target:'weakest',kind:'guard',value:.35,duration:8,cooldown:14,level:7}, {name:'光明祈願',target:'allies',kind:'attack',value:.22,duration:10,cooldown:18,level:15}, {name:'苦痛蔓延',description:'指定攻擊力最高的夥伴，使其下一次單體技能對額外最多 2 名敵人造成 30% 傷害。',target:'rankedAllies',statusTarget:'rankedAllies',statusTargetStat:'attack',statusTargetOrder:'highest',statusTargetIncludeSelf:false,kind:'applyStatus',statusId:'pain-spread',element:'light',value:0,effectPerLevel:0,duration:99,cooldown:16,level:1}]
];
const EFFECT_NAMES={attack:'攻擊',guard:'減傷',fracture:'破甲',power:'技能效果',weaken:'攻擊降低',critical:'暴擊率',regen:'每回合回復生命'};
const TARGET_NAMES={allies:'我方全體',weakest:'生命比例最低的隊友',enemies:'敵方全體',enemy:'目前集火目標'};

const SKILL_ELEMENTS=[['physical','light','physical','shadow','light','light'],['fire','ice','fire','shadow','fire','wind'],['wind','wind','physical','physical','wind','light'],['light','light','light','light','light','light']];
const REGION_ELEMENTS=['wind','physical','shadow','ice','fire','shadow'];
const ORIGINAL_RACES=[['spirit','beast','plant','plant'],['beast','beast','construct','construct'],['beast','spirit','undead','undead'],['beast','spirit','beast','beast'],['beast','beast','construct','demon'],['demon','spirit','construct','construct']];
const SUPPORT_ELEMENTS=[['physical','light','physical'],['wind','ice','fire'],['wind','physical','wind'],['light','light','light']];


// v0.215: one template per slot and class (warrior, mage and archer keep one weapon per weapon type; mage and priest share
// 布袍; accessories are worn by every class). Weapons and the two lighter armors carry their base difference; 皮盾 has
// defense instead of attack (baseStat). weaponType comes from character-level-core's name table.
const ITEM_FORMS=[
 [[{id:'job0-slot0-form0',name:'長劍',fixedEffects:[{key:'flatAttack',value:0}]},{id:'job0-slot0-form2',name:'巨斧',fixedEffects:[{key:'gearAtkPct',value:10},{key:'speedPct',value:-10}]}], [{id:'job0-slot1-form0',name:'鐵甲',fixedEffects:[{key:'flatAttack',value:0}],wearableJobs:[0]}], [{id:'job0-slot2-form0',name:'皮盾',fixedEffects:[{key:'flatAttack',value:0}],baseStat:'defense'}], [{id:'job0-slot3-form0',name:'木腕甲',fixedEffects:[{key:'flatAttack',value:0}],wearableJobs:[0,1,2,3]}]],
 [[{id:'job1-slot0-form0',name:'木杖',fixedEffects:[{key:'skillDamagePct',value:5}]},{id:'job1-slot0-form2',name:'水晶球',fixedEffects:[{key:'cooldownPct',value:5}]}], [{id:'job1-slot1-form0',name:'布袍',fixedEffects:[{key:'gearDefPct',value:-20}],wearableJobs:[1,3]}], [{id:'job1-slot2-form0',name:'法書',fixedEffects:[{key:'flatAttack',value:0}]}], [{id:'job1-slot3-form0',name:'硬木符印',fixedEffects:[{key:'flatAttack',value:0}],wearableJobs:[0,1,2,3]}]],
 [[{id:'job2-slot0-form0',name:'長弓',fixedEffects:[{key:'gearAtkPct',value:10},{key:'speedPct',value:-10}]},{id:'job2-slot0-form1',name:'手弩',fixedEffects:[{key:'speedPct',value:10}]}], [{id:'job2-slot1-form0',name:'皮衣',fixedEffects:[{key:'gearDefPct',value:-10}],wearableJobs:[2]}], [{id:'job2-slot2-form0',name:'皮箭袋',fixedEffects:[{key:'flatAttack',value:0}]}], [{id:'job2-slot3-form0',name:'木戒指',fixedEffects:[{key:'flatAttack',value:0}],wearableJobs:[0,1,2,3]}]],
 [[{id:'job3-slot0-form0',name:'權杖',fixedEffects:[{key:'defensePct',value:5}]}], [], [{id:'job3-slot2-form0',name:'聖徽',fixedEffects:[{key:'flatAttack',value:0}]}], [{id:'job3-slot3-form0',name:'手鍊',fixedEffects:[{key:'flatAttack',value:0}],wearableJobs:[0,1,2,3]}]]
];
const EQUIP_POSITION_NAMES=['武器','護甲','副手','飾品 1','飾品 2'];

const CORE_SKILL_DEFAULT_DESCRIPTIONS=[
 ['以沉重武器震裂地面，正面擊潰敵人。','架起堅固防勢，以護盾吸收來襲傷害。','抓住敵人攻勢的空隙，順勢追加一次反擊。','以兇猛重擊奪取敵人的生命力補充自身。','凝聚聖鋼之力，向敵人降下沉重裁決。','在持續作戰中激發意志，為自身形成護盾。'],
 ['射出凝聚火焰的魔法箭，灼穿眼前的敵人。','展開冰霜護幕，以護盾隔絕來襲傷害。','讓殘留的魔力驟然引爆，追加猛烈的法術攻勢。','以奧術迴路抽取敵人的生命力，回補自身。','將熾烈魔力壓縮成一道高溫射線，精準貫穿單一目標。','讓殘存魔力再次共鳴，形成追加的法術打擊。'],
 ['以強勁箭矢貫穿目標，迅速壓制敵人。','藉由短暫喘息恢復傷勢，維持遠征節奏。','趁普攻命中時連續補上箭矢，延續攻勢。','鎖定獵物的破綻，在射擊間追加精準打擊。','引導疾風化作箭雨，覆蓋前方敵群。','將生命之力附著於箭矢，命中後回補自身。'],
 ['以聖光審判敵人，將信念化為直接攻勢。','以禱言治癒傷勢，優先扶起最需要支援的隊友。','在普通攻擊間引發聖光懲戒，追加神聖打擊。','喚起持續湧出的生命力，為受傷隊友提供治療。','刻下黎明聖印，以耀眼聖光壓制敵人。','以神聖力量庇護自身，形成護盾。']
];
const SUPPORT_SKILL_DEFAULT_DESCRIPTIONS=[
 ['以戰吼鼓舞隊伍，讓全員更積極地發動攻勢。','將守護誓言施加在最危急的隊友身上，替其承受壓力。','以怒吼動搖敵方防線，讓整個敵群更容易受到傷害。'],
 ['讓奧術能量在隊伍間共鳴，強化技能的發揮。','干擾敵人的時間感，使整個敵群的攻勢變得遲滯。','在集火目標上留下元素印記，放大後續攻擊的效果。'],
 ['以鷹眼般的視野指引隊伍，提高抓住致命破綻的機會。','標記目前鎖定的獵物，使隊伍更容易對其造成有效傷害。','以流動氣流環繞隊伍，減輕敵方攻擊造成的壓力。'],
 ['以晨光祝福全隊，讓生命力在戰鬥中持續回流。','將聖光集中在最危急的隊友身上，形成強力庇護。','向全隊獻上祈願，鼓舞眾人的攻擊意志。']
];

const AFFIX_RANK=['普通','精良','稀有','傳說'];
