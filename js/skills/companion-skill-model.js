/* 夥伴以字串 id 識別；技能與被動以 partnerId 指回夥伴。 */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('../character/achievement-model.js'):root.EmberwildAchievements);if(typeof module==='object'&&module.exports)module.exports=api;else root.EmberwildCompanionSkills=api;})(globalThis,function(Achievements){
  const copy=x=>JSON.parse(JSON.stringify(x));
  const validId=id=>typeof id==='string'&&/^[a-z0-9-]{1,60}$/.test(id);
  const availabilityLabels={visible:'顯示',hidden:'隱藏'};
  const unlockTypes={initial:'初始開放',achievement:'達成指定成就（目前不發放招募券）',ticket:'商店隨機招募券（目前不上架）'};
  function availability(p){let value=p.availability??'visible';if(['unlocked','locked'].includes(value))value='visible';if(!Object.hasOwn(availabilityLabels,value))throw Error('夥伴顯示狀態無效：'+p.id);return value;}
  function duplicateTicketGold(p){const value=p.duplicateTicketGold??100;if(!Number.isSafeInteger(value)||value<0||value>1e9)throw Error('重複招募券轉換金幣無效：'+p.id);return value;}
  function unlockCondition(p,maps){
    const c=p.unlockCondition??{type:p.availability==='locked'?'region':'initial',mapId:maps?.[1]?.id};
    if(!c||typeof c!=='object'||Array.isArray(c)||!Object.hasOwn(unlockTypes,c.type)&&!['region','elite'].includes(c.type))throw Error('夥伴解鎖條件無效：'+p.id);
    if(['region','elite'].includes(c.type)){
      if(typeof c.mapId!=='string'||'mapIndex' in c||maps&&!maps.some(m=>m?.id===c.mapId))throw Error('夥伴解鎖地區無效：'+p.id);
      if(c.type==='elite'&&(!Number.isSafeInteger(c.count)||c.count<1||c.count>1000))throw Error('夥伴菁英數量無效：'+p.id);
      return {type:'achievement',achievementIds:Achievements.conditions([Achievements.id(c.mapId,c.type==='region'?'open':'elite',c.type==='elite'?Math.ceil(c.count/50)*50:0)],maps)};
    }
    if(c.type==='achievement')return {type:'achievement',achievementIds:Achievements.conditions(c.achievementIds,maps)};
    if(c.type==='ticket'){
      if(!Number.isFinite(c.chance)||c.chance<=0||c.chance>1||!Number.isSafeInteger(c.price)||c.price<0||c.price>1000000000)throw Error('夥伴招募券設定無效：'+p.id);
      return {type:'ticket',chance:c.chance,price:c.price};
    }
    return {type:'initial'};
  }
  function normalizeUnlocks(doc){for(const p of doc.companions||[]){p.unlockCondition=unlockCondition(p,doc.balanceSettings?.maps?.catalog);p.availability=availability(p);p.duplicateTicketGold=duplicateTicketGold(p);}return doc;}
  function validateUnlockProgress(raw){
    if(raw===undefined)return {version:1,unlocked:[],regions:[],eliteKills:{}};
    if(!raw||raw.version!==1||!Array.isArray(raw.unlocked)||raw.unlocked.length>512||new Set(raw.unlocked).size!==raw.unlocked.length||raw.unlocked.some(id=>!validId(id))||!Array.isArray(raw.regions)||raw.regions.length>1000||new Set(raw.regions).size!==raw.regions.length||raw.regions.some(i=>!Number.isInteger(i)||i<0||i>999)||!raw.eliteKills||typeof raw.eliteKills!=='object'||Array.isArray(raw.eliteKills)||Object.entries(raw.eliteKills).some(([key,n])=>! /^(0|[1-9]\d{0,2})$/.test(key)||!Number.isSafeInteger(n)||n<0||n>1e12))throw Error('夥伴解鎖進度無效');
    return copy(raw);
  }
  function migrate(doc){doc.companionSkillVersion=1;doc.companionNameVersion=1;return normalizeUnlocks(doc);}
  function validate(doc){
    if(doc.companionSkillVersion!==1)throw Error('夥伴技能版本無效');
    if(doc.companionNameVersion!==1)throw Error('夥伴名稱版本無效');
    const names=new Set();for(const p of doc.companions||[]){availability(p);duplicateTicketGold(p);unlockCondition(p,doc.balanceSettings?.maps?.catalog);if(typeof p.name!=='string'||!p.name.trim()||p.name!==p.name.trim()||Array.from(p.name).length>20||/[\u0000-\u001f\u007f]/.test(p.name)||names.has(p.name)||p.role!==undefined||p.names!==undefined)throw Error('夥伴角色名稱無效或重複：'+p.id);names.add(p.name);}
    for(let job=0;job<doc.classes.length;job++)for(const pool of [doc.classes[job].skills,doc.supportSkills[job]]){
      if(!Array.isArray(pool)||pool.length>64)throw Error('技能池最多 64 個');
      for(const sk of pool)if(sk.partnerId!=null&&(!validId(sk.partnerId)||!doc.companions.some(p=>p.id===sk.partnerId&&p.job===job)))throw Error('技能指定夥伴不存在或職業不符：'+sk.name);
    }
    for(const d of doc.passiveDefinitions||[])if(d.partnerId!=null&&(!validId(d.partnerId)||!doc.companions.some(p=>p.id===d.partnerId)))throw Error('被動指定夥伴不存在：'+d.id);
    for(const p of doc.companions||[]){
      for(const id of p.passives||[])if(doc.passiveDefinitions.find(d=>d.id===id)?.partnerId!==p.id)throw Error('夥伴只能配置自己的被動：'+p.id);
      const pick=(pool,ref)=>typeof ref==='string'?pool.find(sk=>sk.id===ref):pool[ref];
      for(const i of p.core||[])if(pick(doc.classes[p.job].skills,i)?.partnerId!==p.id)throw Error('夥伴只能配置自己的核心技能：'+p.id);
      for(const i of p.support||[])if(pick(doc.supportSkills[p.job],i)?.partnerId!==p.id)throw Error('夥伴只能配置自己的輔助技能：'+p.id);
    }
    return doc;
  }
  return {copy,validId,migrate,validate,availability,availabilityLabels,unlockCondition,unlockTypes,normalizeUnlocks,validateUnlockProgress,duplicateTicketGold};
});
