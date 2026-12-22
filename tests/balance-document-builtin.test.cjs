const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const M=require('../js/balance/balance-document.js');
const d=JSON.parse(fs.readFileSync('data/balance.json'));
const reasons=change=>{const x=structuredClone(d);change(x);return M.inspect(x).map(e=>e.field+'：'+e.reason).join('\n');};
const boss=x=>x.balanceSettings.monsters.catalog.find(m=>m.skillAssignments?.length);

test('發布資料沒有問題',()=>assert.equal(reasons(()=>{}),''));
test('內建元素道具不可刪除、改名或改變屬性',()=>{
 assert.match(reasons(x=>{x.items.find(i=>i.id==='imbue_fire').id='fire-potion';}),/缺少內建元素道具：imbue_fire/);
 assert.match(reasons(x=>{x.items=x.items.filter(i=>i.id!=='ward_ice');}),/缺少內建元素道具：ward_ice/);
 assert.match(reasons(x=>{x.items.find(i=>i.id==='ward_ice').element='fire';}),/不可更改：ward_ice/);
});
test('怪物只能使用存在且用途相符的核心技能',()=>{
 assert.match(reasons(x=>{boss(x).skillAssignments[0].skillId='missing-skill';}),/引用不存在的核心技能：missing-skill/);
 assert.match(reasons(x=>{boss(x).skillAssignments.push({...boss(x).skillAssignments[0]});}),/技能重複/);
 assert.match(reasons(x=>{boss(x).skillAssignments[0].skillId=x.classes[0].skills.find(s=>s.usageScope==='character').id;}),/用途與怪物種類不相容/);
});
