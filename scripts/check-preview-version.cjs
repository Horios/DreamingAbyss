'use strict';
// Preview 版號：v0.NNN（一般改版）或 v0.NNN.PP（小改動，PP 為 01–99）。
// 每個提交都要升版，只能是下列其一：
//   小改動：尾碼加 1（v0.291 → v0.291.01 → v0.291.02）
//   一般改版：主號加 1、尾碼歸零（v0.291.02 → v0.292）
const fs=require('node:fs'),cp=require('node:child_process');
const path='data/preview-version.json';
const pattern=/^v(\d+)\.(\d{3})(?:\.(\d{2}))?$/;
const parse=(raw,label)=>{
 const data=JSON.parse(raw);
 const match=typeof data.version==='string'&&data.version.match(pattern);
 if(!match||match[3]==='00')throw Error(label+' version invalid: '+data.version);
 return {text:data.version,main:Number(match[1])*1000+Number(match[2]),patch:match[3]?Number(match[3]):0};
};
const format=(main,patch)=>'v'+Math.floor(main/1000)+'.'+String(main%1000).padStart(3,'0')+(patch?'.'+String(patch).padStart(2,'0'):'');
const current=parse(fs.readFileSync(path,'utf8'),'current');
let previous=null;
try{previous=parse(cp.execFileSync('git',['show','HEAD^:'+path],{encoding:'utf8',stdio:['ignore','pipe','ignore']}),'previous');}
catch(error){if(error.status!==128)throw error;}
if(previous){
 const minor=previous.patch<99?format(previous.main,previous.patch+1):null,major=format(previous.main+1,0);
 const allowed=[minor,major].filter(Boolean);
 if(!allowed.includes(current.text))throw Error('Version must increase exactly once per commit: after '+previous.text+' expected '+allowed.join(' or ')+', got '+current.text);
}
console.log('Preview version '+current.text+' validated.');
