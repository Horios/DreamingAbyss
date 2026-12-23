#!/usr/bin/env node
/* 把 Three.js 特效預先算成透明逐格圖（WebP），遊戲只播放圖片，不載入 Three.js。
   來源：00GameDevs VFX Library（MIT，見 licenses/00GAMEDEVS-VFX-LICENSE.txt）。
   用法：node tools/battle-sprites/bake.cjs --library=<特效庫資料夾> --three=<three 套件資料夾> [--only=id,id] [--out=資料夾]
   配方的 layers 為重疊次數，用來加深半透明的特效。
   three 需 0.186 以上，不列入遊戲相依套件。格數與尺寸取自 js/ui/battle-effect-sprites.js。 */
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
const arg=(name,fallback)=>{const hit=process.argv.find(a=>a.startsWith('--'+name+'='));return hit?hit.slice(name.length+3):fallback;};
const library=arg('library'),three=arg('three'),out=path.resolve(arg('out',path.join(root,'data/art/effects')));
if(!library||!three){console.error('需要 --library 與 --three');process.exit(1);}
const recipes=JSON.parse(fs.readFileSync(path.join(__dirname,'recipes.json'),'utf8'));
const only=arg('only','').split(',').filter(Boolean);
const {SHEET}=require(path.join(root,'js/ui/battle-effect-sprites.js'));

const mounts={'/library/':path.resolve(library),'/three/':path.resolve(three)};
const server=http.createServer((req,res)=>{
 const url=decodeURIComponent(req.url.split('?')[0]);
 if(url==='/')return res.setHeader('content-type','text/html').end('<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>');
 for(const [prefix,dir] of Object.entries(mounts))if(url.startsWith(prefix)){
  const file=path.resolve(dir,url.slice(prefix.length));
  if(file.startsWith(dir+path.sep)&&fs.existsSync(file))return res.setHeader('content-type','text/javascript').end(fs.readFileSync(file));
 }
 res.writeHead(404).end();
});

// 在瀏覽器內執行：依配方取樣，用所有影格的聯集範圍裁成正方形，再排成一列。
async function renderSheet({recipe,sheet}){
 const T=await import('three'),create=(await import('/library/'+recipe.file)).default,R=640;
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
 renderer.setSize(R,R);renderer.setClearColor(0,0);
 const scene=new T.Scene(),sun=new T.DirectionalLight(0xffffff,1.5);sun.position.set(5,10,8);scene.add(new T.AmbientLight(0xffffff,.9),sun);
 const camera=new T.PerspectiveCamera(42,1,.1,2000);camera.position.set(...recipe.camera);camera.lookAt(...recipe.target);
 const fx=create(recipe.options||{});scene.add(fx.group);
 let weapon=null;
 if(fx.attachWeapon){weapon=new T.Object3D();scene.add(weapon);weapon.updateMatrixWorld(true);fx.attachWeapon(weapon,{base:[0,.6,0],tip:[0,2.6,0]});}
 const frames=[],step=1/120,times=Array.from({length:sheet.frames},(_,i)=>recipe.from+(recipe.to-recipe.from)*i/(sheet.frames-1));
 for(let t=step;frames.length<times.length;t+=step){
  if(weapon){weapon.rotation.z=1.9-3.8*Math.min(1,t/recipe.swing);weapon.updateMatrixWorld(true);}
  fx.setCamera?.(camera);fx.setCameraPosition?.(camera.position);fx.update(step,camera);
  while(frames.length<times.length&&t>=times[frames.length]){
   if(fx.render)fx.render(renderer,scene,camera);else renderer.render(scene,camera);
   const c=document.createElement('canvas');c.width=c.height=R;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(renderer.domElement,0,0);frames.push(c);
  }
 }
 let x0=R,y0=R,x1=0,y1=0;
 for(const c of frames){const d=c.getContext('2d').getImageData(0,0,R,R).data;for(let y=0;y<R;y+=2)for(let x=0;x<R;x+=2)if(d[(y*R+x)*4+3]>40){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}}
 const side=Math.min(R,Math.max(x1-x0,y1-y0)*1.04),sx=Math.max(0,Math.min(R-side,(x0+x1-side)/2)),sy=Math.max(0,Math.min(R-side,(y0+y1-side)/2));
 const cell=sheet.cell,canvas=document.createElement('canvas');canvas.width=cell*sheet.frames;canvas.height=cell;
 const g=canvas.getContext('2d');g.imageSmoothingQuality='high';
 frames.forEach((c,i)=>{
  const tile=document.createElement('canvas');tile.width=tile.height=cell;const q=tile.getContext('2d');q.imageSmoothingQuality='high';
  if(recipe.filter)q.filter=recipe.filter;for(let n=0;n<(recipe.layers||1);n++)q.drawImage(c,sx,sy,side,side,0,0,cell,cell);q.filter='none';
  // 邊緣淡出，避免超出畫面的部分在卡牌上切出直線。
  q.globalCompositeOperation='destination-in';
  for(const [ax,ay] of [[cell,0],[0,cell]]){const e=q.createLinearGradient(0,0,ax,ay);e.addColorStop(0,'#0000');e.addColorStop(.09,'#000');e.addColorStop(.91,'#000');e.addColorStop(1,'#0000');q.fillStyle=e;q.fillRect(0,0,cell,cell);}
  g.drawImage(tile,i*cell,0);
 });
 fx.dispose();renderer.dispose();
 return {url:canvas.toDataURL('image/webp',.78),box:[x0,y0,x1,y1].map(Math.round)};
}

server.listen(0,'127.0.0.1',async()=>{
 const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  fs.mkdirSync(out,{recursive:true});
  await Promise.all(Object.entries(recipes).filter(([id])=>!only.length||only.includes(id)).map(async([id,recipe])=>{
   const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port+'/');
   const {url,box}=await page.evaluate(renderSheet,{recipe,sheet:SHEET});
   const data=Buffer.from(url.split(',')[1],'base64');fs.writeFileSync(path.join(out,id+'.webp'),data);
   console.log(id,Math.round(data.length/1024)+'KB','範圍',box.join(','));await page.close();
  }));
 }catch(error){console.error(error);process.exitCode=1;}finally{await browser.close();server.close();}
});
