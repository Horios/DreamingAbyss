'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const version=JSON.parse(fs.readFileSync(require.resolve('../data/preview-version.json'),'utf8')).version;
const source=fs.readFileSync(require.resolve('../js/ui/preview-version.js'),'utf8');
test('preview badge displays the separately versioned source and never changes production UI',async()=>{
 assert.match(version,/^v\d+\.\d{3}(?:\.\d{2})?$/);
 const badge={textContent:'測試版本 · chatgpt-dev'},document={title:'測試版｜夢淵',getElementById:id=>id==='preview-build-banner'?badge:null};
 const ctx=vm.createContext({document,Date,fetch:async()=>({ok:true,json:async()=>({version})}),console});
 vm.runInContext(source,ctx);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(badge.textContent,'測試版本 '+version);
 assert.match(document.title,new RegExp(version.replace(/\./g,'\\.')));
 let requested=false;
 const production=vm.createContext({document:{getElementById:()=>null},Date,fetch:()=>{requested=true;},console});
 vm.runInContext(source,production);assert.equal(requested,false);
 const headless=vm.createContext({document:{getElementById:()=>({textContent:'unchanged'})},Date,console});
 assert.doesNotThrow(()=>vm.runInContext(source,headless),'headless game tests must not require fetch');
});
test('preview HTML includes the badge updater without changing regular game metadata',()=>{
 const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
 assert.match(html,/src="js\/ui\/preview-version\.js"/);
});
test('preview badge accepts a minor version suffix',async()=>{
 const badge={textContent:''},document={title:'測試版 v0.291｜夢淵',getElementById:()=>badge};
 const ctx=vm.createContext({document,Date,fetch:async()=>({ok:true,json:async()=>({version:'v0.291.01'})}),console});
 vm.runInContext(source,ctx);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(badge.textContent,'測試版本 v0.291.01');
 assert.equal(document.title,'測試版 v0.291.01｜夢淵');
});
test('version check allows only one minor or major step per commit',()=>{
 const os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
 const script=path.resolve(__dirname,'../scripts/check-preview-version.cjs');
 const run=(before,after)=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pv-'));
  const git=(...a)=>cp.execFileSync('git',['-C',dir,'-c','user.name=t','-c','user.email=t@t','-c','commit.gpgsign=false',...a],{stdio:'pipe'});
  fs.mkdirSync(path.join(dir,'data'));git('init','-q');
  for(const v of [before,after]){fs.writeFileSync(path.join(dir,'data/preview-version.json'),JSON.stringify({version:v}));git('add','-f','data/preview-version.json');git('commit','-q','--allow-empty','-m',v);}
  try{cp.execFileSync(process.execPath,[script],{cwd:dir,stdio:'ignore'});return true;}catch{return false;}
  finally{fs.rmSync(dir,{recursive:true,force:true});}
 };
 assert.equal(run('v0.291','v0.292'),true);
 assert.equal(run('v0.291','v0.291.01'),true);
 assert.equal(run('v0.291.01','v0.291.02'),true);
 assert.equal(run('v0.291.02','v0.292'),true);
 assert.equal(run('v0.291.99','v0.292'),true);
 assert.equal(run('v0.291.99','v0.291.100'),false);
 assert.equal(run('v0.291','v0.291'),false);
 assert.equal(run('v0.291','v0.293'),false);
 assert.equal(run('v0.291','v0.291.02'),false);
 assert.equal(run('v0.291.01','v0.292.01'),false);
 assert.equal(run('v0.291','v0.291.00'),false);
});
