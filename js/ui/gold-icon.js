/* v0.286 Gold icon: every gold amount on screen ("150 金幣", "◈ 150", "金幣 150", "1 金幣／個", story dialogue, prices) shows
   a coin icon instead of the word. Rendering code keeps writing plain text; this pass rewrites matching text nodes in the
   page after each change, so every page, dialog and story line is covered without touching each view.
   The icon carries role="img" and aria-label="金幣", so screen readers still read the word. Text inside form fields,
   <option>, <title>, scripts and [data-no-gold-icon] is left alone (those cannot hold markup). */
(()=>{
  const SVG='<svg viewBox="0 0 16 16" width="1em" height="1em" aria-hidden="true"><circle cx="8" cy="8" r="6.6" fill="#e8b84a" stroke="#8a5a12" stroke-width="1.2"/><circle cx="8" cy="8" r="4.2" fill="none" stroke="#b07a1f" stroke-width="1"/><path d="M8 5.2v5.6M6.4 6.6h3.2M6.4 9.4h3.2" stroke="#8a5a12" stroke-width="1.1" stroke-linecap="round"/></svg>';
  const ICON=`<span class="gold-icon" role="img" aria-label="金幣">${SVG}</span>`;
  globalThis.goldIconHTML=()=>ICON;
  const NUM='[0-9][0-9,，]*(?:\\.[0-9]+)?(?:\\s*[萬億KMB])?';
  // Order matters: the longer forms are matched first.
  const PATTERN=new RegExp(`◈\\s*(${NUM})\\s*金幣|◈\\s*(${NUM})|(${NUM})\\s*金幣|金幣\\s*[：:]?\\s*(${NUM})`,'g');
  const SKIP='input,textarea,select,option,script,style,title,svg,[data-no-gold-icon],.gold-icon';
  function convert(node){
    const text=node.nodeValue;
    if(!text||(!text.includes('金幣')&&!text.includes('◈')))return;
    const parent=node.parentElement;
    if(!parent||parent.closest(SKIP))return;
    PATTERN.lastIndex=0;
    if(!PATTERN.test(text))return;
    PATTERN.lastIndex=0;
    const frag=document.createDocumentFragment();let last=0,m;
    while((m=PATTERN.exec(text))){
      if(m.index>last)frag.append(text.slice(last,m.index));
      const n=(m[1]||m[2]||m[3]||m[4]).trim();
      const span=document.createElement('span');span.className='gold-amount';span.innerHTML=ICON;span.append(n);
      frag.append(span);last=m.index+m[0].length;
    }
    if(last<text.length)frag.append(text.slice(last));
    node.replaceWith(frag);
  }
  function scan(root){
    if(!root)return;
    if(root.nodeType===3){convert(root);return;}
    if(root.nodeType!==1&&root.nodeType!==11)return;
    if(root.nodeType===1&&root.closest?.(SKIP))return;
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);const list=[];
    for(let n=walker.nextNode();n;n=walker.nextNode())if(n.nodeValue.includes('金幣')||n.nodeValue.includes('◈'))list.push(n);
    list.forEach(convert);
  }
  globalThis.applyGoldIcons=scan;
  if(typeof MutationObserver!=='function'||!document.body)return;
  // Conversion waits for the next frame, so text overrides (js/ui/text-overrides.js) rewrite the wording first.
  const pending=new Set();let frame=0;
  const flush=()=>{frame=0;const list=[...pending];pending.clear();for(const n of list)if(n.isConnected)scan(n);};
  const later=typeof requestAnimationFrame==='function'?requestAnimationFrame:fn=>setTimeout(fn,16);
  const observer=new MutationObserver(records=>{
    for(const r of records){
      if(r.type==='characterData')pending.add(r.target);
      else for(const n of r.addedNodes)pending.add(n);
    }
    if(pending.size&&!frame)frame=later(flush);
  });
  observer.observe(document.body,{childList:true,subtree:true,characterData:true});
  scan(document.body);
})();
