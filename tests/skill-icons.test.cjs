const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
function icons(){const c=vm.createContext({});for(const f of ['lucide-catalog.js','skill-icon-library.js'])vm.runInContext(fs.readFileSync(path.join(root,'js/ui',f),'utf8'),c);return c;}
test('local Lucide catalog contains 1869 original names, safe SVG nodes and useful categories',()=>{
  const c=icons(),lib=c.__EMBERWILD_SKILL_ICONS,cat=c.__EMBERWILD_LUCIDE;assert.equal(cat.version,'1.53.0');assert.equal(cat.names.length,1869);
  for(const name of ['flame','zap','shield','swords','heart','skull','sparkles','gem','target','book-open'])assert(lib.hasIcon('lucide:'+name),name);
  for(const name of cat.names){const svg=lib.svgFor('lucide:'+name);assert(svg.includes('scale(2)'));assert(!/<(?:script|foreignObject|image|use)\b|on\w+=|href=/i.test(svg),name);}
  assert(cat.categories.combat.includes('swords'));assert(cat.categories.defense.includes('shield'));assert(cat.categories.magic.includes('flame'));assert(cat.categories.healing.includes('heart'));assert(cat.categories.equipment.includes('gem'));
});
test('all original icons and every legacy shape keep byte-identical SVG output',()=>{
  const a=icons().__EMBERWILD_SKILL_ICONS,layers=['icon','line','rect','ellipse','arc','polygon'].map(kind=>a.normalizeLayer({kind,icon:'sword',tone:'ember',filled:true}));
  const output=a.keys.map(k=>a.svgFor(k)).concat(a.svgFor('custom:legacy',[{id:'legacy',name:'Legacy',layers}])).join('\n');
  assert.equal(crypto.createHash('sha256').update(output).digest('hex'),'57aed764b7d7d16e55c2c01f49a7eb772f32bb8cfdc10ae29c1dac3ff47a1b33');
});
test('unknown names, unsafe appearance values and raw markup never become executable SVG/HTML',()=>{
  const a=icons().__EMBERWILD_SKILL_ICONS;
  assert(a.svgFor('lucide:unknown-icon').includes(a.paths.magic));assert(a.svgFor('custom:missing',null).includes(a.paths.magic));
  const icon={id:'safe',layers:[{kind:'icon',icon:'lucide:flame',x:0,y:0,scale:1}],appearance:{color:'red;animation:url(https://evil)',size:Infinity,opacity:-4,rotation:NaN,effect:'"><script>1</script>',effectDuration:NaN,glowColor:'url(javascript:1)',glowStrength:Infinity}};
  const svg=a.svgFor('custom:safe',[icon]);assert(!/evil|javascript|<script>|NaN|Infinity/.test(svg));assert(a.validAppearance(a.normalizeAppearance(icon.appearance)));assert(!a.validAppearance(icon.appearance));
  const blank=a.svgFor('custom:blank',[{id:'blank',layers:[{kind:'icon',icon:'none',x:0,y:0,scale:1}]}]);assert(!/<(?:path|circle|rect)\b/.test(blank));
  for(const malicious of ['lucide:flame" onclick="alert(1)','<svg onload=alert(1)>','__proto__'])assert(!a.svgFor(malicious).includes('alert(1)'));
});
