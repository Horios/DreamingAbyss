const test=require('node:test');
const assert=require('node:assert/strict');
const Schema=require('../js/skills/skill-effect-schema.js');
test('schema rejects invalid ranges and incompatible targets',()=>{
 for(const field of [{hitCount:0},{hitCount:1.5},{hitCount:21},{target:'allies'},{reviveHpRatio:0}])assert(Schema.validateSkill({effect:'damage',...field}).length);
 assert.equal(Schema.validateSkill({effect:'damage',hitCount:3,target:'enemies'}).length,0);
});
