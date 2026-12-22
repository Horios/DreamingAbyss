'use strict';
// 特殊效果技能的說明文字必須與戰鬥實際套用的效果相同。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../js/skills/skill-system-model.js');
const root=path.join(__dirname,'..'),doc=JSON.parse(fs.readFileSync(path.join(root,'data/balance.json'),'utf8'));
const defs=doc.skillSystem.definitions,by=id=>defs.find(d=>d.id===id);

test('every systemEffect skill in the balance has its own text',()=>{
  for(const d of defs.filter(d=>d.systemEffect)){const t=M.systemEffectText(d);assert.ok(t,d.id);assert.doesNotMatch(t,/NaN|undefined|null| 0%/,d.id+' '+t);}
});
test('text states the real effect, without a damage or shield ratio the cast never applies',()=>{
  assert.match(M.systemEffectText(by('mage-curse')),/受到傷害 \+20%、造成傷害 −20% · 持續 10 秒/);
  assert.doesNotMatch(M.systemEffectText(by('mage-curse')),/傷害倍率/);
  assert.match(M.systemEffectText(by('warrior-taunt')),/敵方全體優先攻擊自己 · 持續到各敵人行動 2 次/);
  assert.match(M.systemEffectText(by('wolf-double-bite')),/速度 \+18% · 持續 10 秒/);
  assert.match(M.systemEffectText(by('stone-heart-shield')),/攻擊 45% ＋ 最大生命 6%（最低 8）/);
  assert.match(M.systemEffectText(by('venom-arrow'),1.2),/傷害倍率 120%.*每秒最大生命 1%（每次上限 10 點）/);
  assert.equal(M.systemEffectText(by('mage-fireball')),'');
});
test('battle code reads the shared numbers and scales every monster-gear skill by the talent',()=>{
  const gear=fs.readFileSync(path.join(root,'js/skills/gear-skills.js'),'utf8'),runtime=fs.readFileSync(path.join(root,'js/skills/skill-system-runtime.js'),'utf8');
  assert.match(runtime,/actionsLeft:EmberwildSkillSystem\.TAUNT_ACTIONS/);
  for(const name of ['POISON_MAX_HP_PCT','POISON_MAX_DAMAGE','SHIELD_HP_RATIO','SHIELD_MIN'])assert.ok(gear.includes('SY.'+name),name);
  assert.equal(gear.split('skillPower(id,h)*gearSkillScale(h)').length-1,2);
});
