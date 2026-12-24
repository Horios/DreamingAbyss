/* Shared parts of the game's windows: one title row with 關閉 at the top right, and one confirmation window
   (used in place of the browser's own confirm and prompt).

   askConfirm keeps the shape of confirm(): `if(!askConfirm(text,()=>doIt(id)))return false;`. The first call opens the
   window and returns false. Pressing the confirm button runs the action again from its start, and this time the same
   question returns true, so every check of the action is made on the state at that moment. If the text has changed by
   then (another price, another count), the new text is asked. */
(()=>{
  const CLASSES_BY_WINDOW=['skill-system-dialog','skill-slot-dialog','skill-catalog-dialog','battle-unit-dialog','battle-status-dialog'];
  // `title` is HTML.
  globalThis.dialogHead=title=>`<div class="dialog-head"><h2>${title}</h2><button type="button" class="dialog-close" onclick="closeModal()">關閉</button></div>`;

  let granted=[];
  function box(){
    let d=document.getElementById('game-confirm');
    if(!d){d=document.createElement('dialog');d.id='game-confirm';document.body.appendChild(d);}
    return d;
  }
  /* options: title, ok (button text), html (body is markup), danger (default true), input ({value,maxLength,label}). */
  globalThis.confirmDialog=function(message,onOk,{title='請確認',ok='確認',html=false,danger=true,input=null}={}){
    const d=box();if(d.open)d.close();
    const body=html?message:String(message).split('\n').filter(Boolean).map(line=>`<p>${esc(line)}</p>`).join('');
    d.setAttribute('aria-label',title);
    d.innerHTML=`<form method="dialog"><h2>${esc(title)}</h2><div class="game-confirm-body">${body}${input?`<input type="text" aria-label="${esc(input.label||title)}" maxlength="${Number(input.maxLength)||40}" value="${esc(input.value||'')}" autocomplete="off">`:''}</div><div class="actions"><button type="submit" class="${danger?'danger':'primary'}" data-confirm-ok>${esc(ok)}</button><button type="button" data-confirm-cancel>取消</button></div></form>`;
    const field=d.querySelector('input');
    d.querySelector('[data-confirm-cancel]').onclick=()=>d.close();
    d.querySelector('form').onsubmit=event=>{event.preventDefault();const value=field?.value;d.close();onOk(value);};
    d.showModal();
    if(field){field.focus();field.select();}else d.querySelector('[data-confirm-cancel]').focus();
    return true;
  };
  globalThis.askConfirm=function(message,again,options){
    if(granted.includes(message))return true;
    const earlier=granted;
    confirmDialog(message,()=>{granted=[...earlier,message];try{again();}finally{granted=[];}},options);
    return false;
  };

  // The browser reports "close" a moment later; by then the next window may be open, and its own classes have to stay.
  EmberwildSteps.wrap('closeModal','dialog-parts',closeBase=>function(...args){const out=closeBase.apply(this,args);$('modal').classList.remove(...CLASSES_BY_WINDOW);return out;});
  $('modal').addEventListener('close',()=>{const m=$('modal');if(!m.open)m.classList.remove(...CLASSES_BY_WINDOW);});
})();
