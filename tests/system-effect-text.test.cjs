'use strict';
// 特殊效果技能的說明文字必須與戰鬥實際套用的效果相同。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../js/skills/skill-system-model.js');
const root=path.join(__dirname,'..'),doc=JSON.parse(fs.readFileSync(path.join(root,'data/balance.json'),'utf8'));
const defs=doc.skillSystem.definitions;

test('every systemEffect skill in the balance has its own text',()=>{
  for(const d of defs.filter(d=>d.systemEffect)){const t=M.systemEffectText(d);assert.ok(t,d.id);assert.doesNotMatch(t,/NaN|undefined|null| 0%/,d.id+' '+t);}
});
test('text states the real effect, without a damage or shield ratio the cast never applies',()=>{
  const text=(systemEffect,extra={})=>M.systemEffectText({systemEffect,power:.2,timing:{durationSeconds:7},...extra});
  assert.match(text('curse'),/受到傷害 \+20%、造成傷害 −20% · 持續 7 秒/);
  assert.doesNotMatch(text('curse'),/傷害倍率/);
  assert.match(text('taunt'),new RegExp('持續到各敵人行動 '+M.TAUNT_ACTIONS+' 次'));
  assert.match(text('haste',{speedPct:18}),/速度 \+18% · 持續 7 秒/);
  assert.match(text('partyShield'),new RegExp('攻擊 20% ＋ 最大生命 '+Math.round(M.SHIELD_HP_RATIO*1e4)/100+'%（最低 '+M.SHIELD_MIN+'）'));
  assert.match(M.systemEffectText({systemEffect:'poison',power:.5,duration:7},1.2),new RegExp('傷害倍率 120%.*每秒最大生命 '+Math.round(M.POISON_MAX_HP_PCT*1e4)/100+'%（每次上限 '+M.POISON_MAX_DAMAGE+' 點）'),'an effective ratio replaces the base one');
  assert.equal(M.systemEffectText({effect:'damage',power:1}),'');
});
