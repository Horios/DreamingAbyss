
(function(){
  window.emberwildBootComplete=false;
  var RELOADS='emberwild-boot-reloads',reloading=false;
  window.addEventListener('error',function(event){
    if(window.emberwildBootComplete||reloading)return;
    var app=document.getElementById('app');if(!app)return;
    app.style.visibility='';
    app.textContent='';var panel=document.createElement('section');panel.className='panel';panel.style.margin='32px';
    var title=document.createElement('h1');title.textContent='遊戲啟動失敗';panel.appendChild(title);
    var detail=document.createElement('pre');detail.style.whiteSpace='pre-wrap';detail.textContent=String(event.message||'未知錯誤')+'\n位置：'+event.lineno+':'+event.colno;panel.appendChild(detail);
    var help=document.createElement('p');help.textContent='請將這段錯誤訊息截圖提供給我。原有存檔不會被此錯誤畫面刪除。';panel.appendChild(help);app.appendChild(panel);
  });
  // A script named directly in index.html could not be downloaded (the host answers 503 now and then). The game cannot
  // start without it, and nothing has run yet, so load the page again, at most three times in a row. The modules that
  // published-loader.js adds carry balance-build in their address and are repeated by the loader itself.
  window.addEventListener('error',function(event){
    var node=event.target;
    if(window.emberwildBootComplete||reloading||!node||node.tagName!=='SCRIPT'||!node.src||node.src.indexOf('balance-build=')>=0)return;
    var count=3;try{count=Number(sessionStorage.getItem(RELOADS))||0;if(count<3)sessionStorage.setItem(RELOADS,String(count+1));}catch(error){count=3;}
    if(count<3){reloading=window.emberwildBootReloading=true;setTimeout(function(){location.reload();},count?1500*count:200);return;}
    window.emberwildBootMissing=node.src.split('?')[0].split('/').pop();
    try{sessionStorage.removeItem(RELOADS);}catch(error){}
    var app=document.getElementById('app');if(!app)return;
    app.style.visibility='';app.textContent='';
    var panel=document.createElement('section');panel.className='panel';panel.style.margin='32px';
    var title=document.createElement('h1');title.textContent='遊戲檔案下載失敗';
    var detail=document.createElement('p');detail.textContent='無法下載 '+window.emberwildBootMissing+'，已自動重試三次。請稍後再試，原有存檔保留。';
    var retry=document.createElement('button');retry.textContent='重新載入';retry.onclick=function(){location.reload();};
    panel.appendChild(title);panel.appendChild(detail);panel.appendChild(retry);app.appendChild(panel);
  },true);
  window.addEventListener('load',function(){var app=document.getElementById('app');if(app)app.style.visibility='';});
})();
