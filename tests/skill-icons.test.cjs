const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
function icons(){const c=vm.createContext({});for(const f of ['lucide-catalog.js','skill-icon-library.js'])vm.runInContext(fs.readFileSync(path.join(root,'js/ui',f),'utf8'),c);return c;}
test('every Lucide icon renders safe SVG and every category lists existing icons',()=>{
  const c=icons(),lib=c.__EMBERWILD_SKILL_ICONS,cat=c.__EMBERWILD_LUCIDE;assert(cat.names.length>0);
  for(const name of cat.names){const svg=lib.svgFor('lucide:'+name);assert(svg.includes('scale(2)'));assert(!/<(?:script|foreignObject|image|use)\b|on\w+=|href=/i.test(svg),name);}
  const names=new Set(cat.names);for(const [k,list] of Object.entries(cat.categories))for(const n of list)assert(names.has(n),k+' '+n);
});
test('every icon used by the published data exists',()=>{
  const a=icons().__EMBERWILD_SKILL_ICONS,doc=require('../data/balance.json'),custom=new Set((doc.skillIcons||[]).map(i=>i.id)),missing=new Set();
  (function walk(v){if(!v||typeof v!=='object')return;for(const [k,x] of Object.entries(v)){if(/^(icon|iconType)$/.test(k)&&typeof x==='string'&&/^(lucide|custom):/.test(x)&&!(x.startsWith('custom:')?custom.has(x.slice(7)):a.hasIcon(x)))missing.add(x);walk(x);}})(doc);
  assert.deepEqual([...missing],[]);
});
test('unknown names, unsafe appearance values and raw markup never become executable SVG/HTML',()=>{
  const a=icons().__EMBERWILD_SKILL_ICONS;
  assert(a.svgFor('lucide:unknown-icon').includes(a.paths.magic));assert(a.svgFor('custom:missing',null).includes(a.paths.magic));
  const icon={id:'safe',layers:[{kind:'icon',icon:'lucide:flame',x:0,y:0,scale:1}],appearance:{color:'red;animation:url(https://evil)',size:Infinity,opacity:-4,rotation:NaN,effect:'"><script>1</script>',effectDuration:NaN,glowColor:'url(javascript:1)',glowStrength:Infinity}};
  const svg=a.svgFor('custom:safe',[icon]);assert(!/evil|javascript|<script>|NaN|Infinity/.test(svg));assert(a.validAppearance(a.normalizeAppearance(icon.appearance)));assert(!a.validAppearance(icon.appearance));
  const blank=a.svgFor('custom:blank',[{id:'blank',layers:[{kind:'icon',icon:'none',x:0,y:0,scale:1}]}]);assert(!/<(?:path|circle|rect)\b/.test(blank));
  for(const malicious of ['lucide:flame" onclick="alert(1)','<svg onload=alert(1)>','__proto__'])assert(!a.svgFor(malicious).includes('alert(1)'));
});
