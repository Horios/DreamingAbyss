/* v0.327 傷害波動. Every final hit (heroes and enemies) is scaled by a uniform roll in [1-VARIANCE, 1+VARIANCE],
   applied right after defense is subtracted. The minimum damage floor still holds afterwards. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.EmberwildDamageVariance=api;})(globalThis,()=>{
 'use strict';
 const VARIANCE=0.1;
 function factor(rand=Math.random,variance=VARIANCE){const r=Number(rand());return 1+(Math.min(1,Math.max(0,Number.isFinite(r)?r:.5))*2-1)*variance;}
 function apply(damage,minimum=0,rand=Math.random,variance=VARIANCE){const d=Number(damage)||0,min=Math.max(0,Number(minimum)||0);return Math.max(min,Math.round(d*factor(rand,variance)));}
 return Object.freeze({VARIANCE,factor,apply});
});
