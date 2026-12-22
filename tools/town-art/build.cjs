// 產生城鎮五張入口卡片的場景圖：node tools/town-art/build.cjs [輸出資料夾]
// 場景的牆面、木架與器具用墨線＋水彩質感繪製，擺放的物品與戶外背景取自 data/art 既有圖檔。
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'),out=path.resolve(process.argv[2]||path.join(root,'data/art/town'));
const uri=p=>'data:image/webp;base64,'+fs.readFileSync(path.join(root,'data/art',p)).toString('base64');
const W=960,H=400,INK='#2a1d12';

let seed=1;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;},R=(a,b)=>a+rnd()*(b-a);
const shade=(hex,k)=>'#'+[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(hex.slice(i,i+2),16)*k))).toString(16).padStart(2,'0')).join('');
const ink=(d,w=2.4,o=.9)=>`<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`;
const shape=(d,fill,w=2.8)=>`<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`;
const hatch=(x,y,w,h,n,o=.35)=>Array.from({length:n},()=>{const a=x+R(0,w),b=y+R(0,h);return ink(`M${a} ${b}l${R(8,20)} ${-R(5,13)}`,1.2,o);}).join('');
const item=(name,x,y,size,rot=0)=>`<image href="${uri('items/'+name+'.webp')}" x="${x-size/2}" y="${y-size}" width="${size}" height="${size}" transform="rotate(${rot} ${x} ${y-size/2})" filter="url(#drop)"/>`;
const contact=(x,y,rx,o=.42)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx*.17}" fill="#120a05" opacity="${o}" filter="url(#soft)"/>`;
const stand=(name,x,y,size,rot=0,rx=size*.36)=>contact(x,y-size*.05,rx)+item(name,x,y,size,rot);

function stones(y0,y1,base){let s=`<rect width="${W}" height="${y1}" fill="${shade(base,.55)}"/>`;
  for(let y=y0,row=0;y<y1;row++){const h=R(38,50);for(let x=-R(0,70);x<W;){const w=R(62,118),c=shade(base,R(.82,1.14)),q=5;
    s+=shape(`M${x+q} ${y+3}L${x+w-q} ${y+R(1,5)}L${x+w-3} ${y+h-q}L${x+w-q-3} ${y+h-3}L${x+q} ${y+h-R(2,5)}L${x+3} ${y+q}Z`,c,2);
    if(rnd()<.55)s+=hatch(x+8,y+h*.55,w-30,h*.35,3,.28);if(rnd()<.2)s+=ink(`M${x+w*.4} ${y+4}l${R(-8,8)} ${h*.3}l${R(-9,9)} ${h*.25}`,1.3,.5);x+=w;}y+=h;}
  return s;}
function planks(y,h,base,{rows=1}={}){let s='';for(let r=0;r<rows;r++){const yy=y+r*h/rows,hh=h/rows;let x=-R(0,160);while(x<W){const w=R(210,330);
    s+=shape(`M${x} ${yy}H${x+w}V${yy+hh}H${x}Z`,shade(base,R(.88,1.1)),2);
    for(let i=0;i<Math.max(3,hh/9);i++){const gy=yy+R(4,hh-4),gx=x+R(4,w*.4);s+=ink(`M${gx} ${gy}q${w*.2} ${R(-4,4)} ${R(w*.3,w*.55)} ${R(-2,2)}`,1.1,.38);}
    s+=`<circle cx="${x+9}" cy="${yy+hh/2}" r="2.4" fill="${INK}"/><circle cx="${x+w-9}" cy="${yy+hh/2}" r="2.4" fill="${INK}"/>`;x+=w;}}return s;}
const table=(y,base='#8a5c34')=>`<rect y="${y+56}" width="${W}" height="${H-y}" fill="#1b110a"/>`+planks(y-30,84,base,{rows:2})+planks(y+54,24,shade(base,1.12))+planks(y+78,H-y-70,shade(base,.55))+`<rect y="${y+78}" width="${W}" height="14" fill="#0d0704" opacity=".5"/>`+ink(`M0 ${y-30}H${W}M0 ${y+54}H${W}M0 ${y+78}H${W}`,3.2);
const glow=(x,y,r,color,o)=>`<radialGradient id="g${x}${y}"><stop offset="0" stop-color="${color}" stop-opacity="${o}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${x}" cy="${y}" r="${r}" fill="url(#g${x}${y})" style="mix-blend-mode:screen"/>`;
const shelf=(x,y,w,base='#7c5230')=>shape(`M${x} ${y}h${w}v13h${-w}z`,base,2.6)+ink(`M${x+8} ${y+7}h${w*.6}`,1,.4)+[x+26,x+w-26].map(a=>shape(`M${a-6} ${y+13}h12l-2 22q-4 6-8 0z`,shade(base,.75),2)).join('')+`<rect x="${x}" y="${y+14}" width="${w}" height="12" fill="#0d0704" opacity=".28"/>`;
const lantern=(x,y)=>ink(`M${x} 0V${y}`,2.6)+shape(`M${x-13} ${y+8}L${x-8} ${y}H${x+8}L${x+13} ${y+8}Z`,'#4c3b2a')+shape(`M${x-12} ${y+8}H${x+12}L${x+9} ${y+44}H${x-9}Z`,'#f2bd5c')+ink(`M${x} ${y+8}V${y+44}`,1.8)+shape(`M${x-12} ${y+44}H${x+12}V${y+51}H${x-12}Z`,'#4c3b2a')+glow(x,y+26,170,'#ffb84f',.55);
const hammer=(x,y,rot,k=1)=>`<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})" filter="url(#drop)">${shape('M-7 -8L-6 104Q0 110 6 104L7 -8Z','#8d5c33')}${ink('M-2 12V88',1.1,.45)}${shape('M-6 78h12v24h-12z','#4b2f1c',2)}${shape('M-42 -36L34 -36L44 -26V-10L34 0L-42 0L-46 -8V-28Z','#7d8286')}${shape('M-42 -36L34 -36L44 -26H-34Z','#a9adad',2)}${hatch(-38,-10,60,10,7,.5)}</g>`;
const anvil=(x,y,k=1)=>`<g transform="translate(${x} ${y}) scale(${k})">${contact(0,2,120,.6)}${shape('M-70 0Q-66 -22 -34 -26Q-22 -46 -34 -62H40Q30 -46 44 -26Q72 -22 76 0Z','#565c61',3.2)}${shape('M-150 -92Q-112 -66 -66 -62H92L100 -104H-64Q-104 -106 -150 -92Z','#6f767b',3.4)}${shape('M-150 -92Q-104 -108 -64 -104H100L94 -94H-64Q-106 -98 -150 -92Z','#a5abad',2)}${hatch(-60,-68,140,10,14,.5)}${hatch(-30,-20,70,14,9,.5)}</g>`;
function forge(x,y,w,h){let s=shape(`M${x} ${y}V${y-h*.45}Q${x} ${y-h} ${x+w/2} ${y-h}Q${x+w} ${y-h} ${x+w} ${y-h*.45}V${y}Z`,'#1a0d07',4);const n=9;
  for(let i=0;i<=n;i++){const a=Math.PI*(1-i/n),b=Math.PI*(1-(i+.92)/n);if(i===n)break;const p=(t,r)=>`${x+w/2+Math.cos(t)*(w/2+r)} ${y-h*.45-Math.sin(t)*(h*.55+r)}`;s+=shape(`M${p(a,0)}L${p(a,30)}L${p(b,30)}L${p(b,0)}Z`,shade('#8a7a68',R(.85,1.12)),2.2);}
  for(const sx of [x-30,x+w])for(let yy=y-h*.45;yy<y;yy+=30)s+=shape(`M${sx} ${yy}h30v28h-30z`,shade('#8a7a68',R(.85,1.12)),2.2);
  const f=(cx,ww,hh,c)=>`<path d="M${cx-ww} ${y-14}Q${cx-ww*1.1} ${y-hh*.5} ${cx-ww*.25} ${y-hh}Q${cx-ww*.1} ${y-hh*.66} ${cx+ww*.25} ${y-hh*.8}Q${cx+ww*1.2} ${y-hh*.4} ${cx+ww} ${y-14}Z" fill="${c}"/>`;
  s+=f(x+w*.5,w*.36,h*.74,'#c9421b')+f(x+w*.36,w*.2,h*.5,'#ec7a26')+f(x+w*.62,w*.22,h*.56,'#ec7a26')+f(x+w*.5,w*.17,h*.4,'#ffd36b');
  for(let i=0;i<16;i++)s+=shape(`M${x+8+i*(w-24)/16} ${y}q4 -${R(12,24)} 14 -${R(10,20)}q10 4 8 ${R(14,20)}z`,i%3?'#3a2318':'#a5411d',1.8);
  return s+glow(Math.round(x+w/2),Math.round(y-h*.4),300,'#ff8a2e',.75);}
const spark=(x,y,r,c='#fff3b8')=>`<path d="M${x} ${y-r}Q${x} ${y} ${x+r} ${y}Q${x} ${y} ${x} ${y+r}Q${x} ${y} ${x-r} ${y}Q${x} ${y} ${x} ${y-r}Z" fill="${c}"/>`;
const backdrop=(f,x,y,w,h)=>`<image href="${uri('backgrounds/'+f+'.webp')}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/>`;

const scenes={
  enhance:()=>stones(-10,330,'#8c7f70')+forge(70,300,230,240)+shelf(616,140,300)+stand('eq_iron-armor',682,144,112)+stand('eq_cast-steel-shield',782,144,100)+stand('gem_9',850,144,52)+stand('gem_5',888,144,46)+table(304)+anvil(462,338,1.08)+`<g transform="translate(0 34) rotate(45 446 170)">${item('eq_wild-steel-sword',446,272,196)}</g>`+[[368,202,14],[404,172,8],[348,226,8],[430,186,7],[530,214,8]].map(a=>spark(...a)).join('')+hammer(664,262,64,.92)+stand('gem_12',822,346,84)+stand('mat_aether_iron',902,352,84),
  materials:()=>stones(-10,300,'#7d7565')+shelf(40,128,390)+['mat_slime_gel','mat_living_core','mat_tree_ring','mat_wolf_fang'].map((n,i)=>stand(n,92+i*94,132,86)).join('')+shelf(530,128,390)+['mat_sand_feather','mat_bandit_coin','mat_gem_dust','mat_viper_fang'].map((n,i)=>stand(n,582+i*94,132,86)).join('')+lantern(480,30)+table(270,'#93663c')+stand('mat_iron',122,300,118)+stand('mat_iron',212,322,122)+stand('mat_dust',358,320,146)+stand('mat_aether_iron',514,322,150)+stand('mat_radiant_shard',654,312,128)+stand('mat_radiant_shard',716,324,92,24)+stand('mat_tree_ring_hard',846,318,124),
  boss:()=>backdrop('map1-boss',-120,-190,1200,675)+`<rect width="${W}" height="${H}" fill="#2a1420" opacity=".46"/>`+contact(480,390,350,.5)+shape('M160 330L232 262H728L800 330Z','#c79a68',3.4)+shape('M160 330H800L786 396H174Z','#94694a',3.4)+hatch(180,316,580,10,16,.25)+Array.from({length:7},(_,i)=>shape(`M${218+i*88} 350l10 -8l10 8l-10 26z`,'#74d6c4',2)).join('')+hatch(190,386,560,12,30,.4)+glow(480,230,260,'#7fe3d2',.5)+stand('eq_boss_1_0',344,304,146)+`<g transform="rotate(-45 480 200)">${item('eq_boss_0_0',480,304,208)}</g>`+contact(480,304,40)+stand('eq_boss_1_1',618,306,138)+stand('mat_living_core',708,310,92)+stand('mat_viper_fang',256,310,80)+[[430,100,11],[548,130,9],[392,150,7],[586,82,7]].map(a=>spark(...a,'#d9fff4')).join(''),
  wishingLake:()=>backdrop('map0-boss',-250,-352,1460,821)+`<clipPath id="pool"><path d="M300 219Q318 209 352 206L440 203H530L606 206Q650 210 660 217Q654 227 630 230L540 237L435 238L342 231Q306 226 300 219Z"/></clipPath><g clip-path="url(#pool)"><rect x="290" y="195" width="380" height="50" fill="#2b8794"/><ellipse cx="482" cy="222" rx="150" ry="16" fill="#58c4c2"/><ellipse cx="482" cy="222" rx="86" ry="9" fill="#c0f7ea"/><ellipse cx="482" cy="222" rx="44" ry="5" fill="none" stroke="#fff" stroke-width="1.6"/><ellipse cx="482" cy="222" rx="118" ry="13" fill="none" stroke="#e9fff6" stroke-width="1.6" opacity=".8"/></g>`+glow(482,196,270,'#86f0dc',.62)+item('mat_bandit_coin',482,182,62,14)+item('gem_6',404,150,46,-16)+item('gem_9',564,140,46,18)+[[482,96,15],[430,176,9],[540,180,9],[366,112,8],[600,92,8]].map(a=>spark(...a,'#f2fff4')).join(''),
  shop:()=>planks(-6,300,'#6d4a2e',{rows:6})+`<rect width="${W}" height="290" fill="#120a05" opacity=".28"/>`+shelf(70,164,820)+['item_heal_small','item_heal_greater','item_tonic_fire','item_tonic_ice','item_tonic_wind','item_tonic_shadow','item_heal_supreme'].map((n,i)=>stand(n,134+i*115,168,104)).join('')+Array.from({length:12},(_,i)=>shape(`M${i*80} -4h80v30q0 24 -40 24q-40 0 -40 -24z`,i%2?'#e9dcc0':'#a5432f',2.8)).join('')+`<rect y="0" width="${W}" height="10" fill="#120a05" opacity=".3"/>`+glow(480,150,420,'#ffc163',.34)+table(272,'#96673b')+stand('item_gold_pouch',206,322,146)+stand('item_exp_boost',374,318,118)+stand('item_crate_fallback',540,322,146)+stand('item_unidentified',698,318,114)+stand('item_heal_supreme_vip',814,318,104)
};
// 墨線略微抖動、低頻明暗變化與紙紋，讓繪製部分接近既有圖檔的水彩質感。
const page=body=>`<!doctype html><body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs><filter id="wob" x="-2%" y="-4%" width="104%" height="108%"><feTurbulence type="fractalNoise" baseFrequency=".028" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5"/></filter>
<filter id="soft"><feGaussianBlur stdDeviation="4"/></filter><filter id="drop" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="3" dy="4" stdDeviation="3" flood-color="#0d0704" flood-opacity=".5"/></filter>
<filter id="wash" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".011 .017" numOctaves="4" seed="9"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  1.9 0 0 0 -.68"/></filter>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="2"/><feColorMatrix values="0 0 0 0 .25  0 0 0 0 .18  0 0 0 0 .1  .5 0 0 0 -.16"/></filter>
<radialGradient id="vig" cx=".5" cy=".48" r=".72"><stop offset=".55" stop-color="#140b05" stop-opacity="0"/><stop offset="1" stop-color="#140b05" stop-opacity=".62"/></radialGradient></defs>
<g filter="url(#wob)">${body}</g><rect width="${W}" height="${H}" filter="url(#wash)" style="mix-blend-mode:multiply" opacity=".55"/><rect width="${W}" height="${H}" filter="url(#grain)" opacity=".5"/><rect width="${W}" height="${H}" fill="url(#vig)"/></svg>`;
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:2});fs.mkdirSync(out,{recursive:true});let i=0;
  for(const [id,draw] of Object.entries(scenes)){seed=101+37*i++;await p.setContent(page(draw()));await p.waitForTimeout(250);const png=(await p.screenshot()).toString('base64');
    const webp=await p.evaluate(async s=>{const im=new Image();im.src='data:image/png;base64,'+s;await im.decode();const c=document.createElement('canvas');c.width=im.width/2;c.height=im.height/2;const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(im,0,0,c.width,c.height);return c.toDataURL('image/webp',.84);},png);
    const buf=Buffer.from(webp.split(',')[1],'base64');fs.writeFileSync(path.join(out,id+'.webp'),buf);console.log(id,Math.round(buf.length/1024)+' KB');}
  await b.close();})();
