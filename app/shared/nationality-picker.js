/* Shared identity picker. Country codes remain owned by the backing form control. */
export function bindNationalityPicker(select,{options,label,searchLabel,closeLabel,emptyLabel,chevron='',initializeClose}){
 const doc=select.ownerDocument,originalHidden=select.hidden,id='nationality-'+doc.defaultView.crypto.randomUUID();
 const trigger=doc.createElement('button'),value=doc.createElement('span'),arrow=doc.createElement('span'),dialog=doc.createElement('dialog'),header=doc.createElement('header'),title=doc.createElement('h2'),close=doc.createElement('button'),search=doc.createElement('input'),list=doc.createElement('div'),status=doc.createElement('p');
 trigger.type='button';trigger.className='ui-field ui-nationality-trigger';trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-controls',id);trigger.setAttribute('aria-expanded','false');
 value.className='ui-nationality-value';arrow.className='ui-nationality-arrow';arrow.setAttribute('aria-hidden','true');arrow.innerHTML=chevron;trigger.append(value,arrow);
 dialog.id=id;dialog.className='ui-nationality-picker';dialog.setAttribute('aria-label',label);title.textContent=label;close.type='button';close.className='global-close-button';close.setAttribute('aria-label',closeLabel);header.append(title,close);
 const searchArea=doc.createElement('div');searchArea.className='ui-nationality-search';searchArea.append(search);
 search.type='search';search.className='ui-field';search.setAttribute('aria-label',searchLabel);search.placeholder=searchLabel;list.className='ui-radio-list';list.setAttribute('role','radiogroup');list.setAttribute('aria-label',label);status.setAttribute('role','status');dialog.append(header,searchArea,list,status);
 select.hidden=true;select.after(trigger);(select.form||select.parentElement).append(dialog);initializeClose?.(dialog);
 function flag(option){const node=doc.createElement(option.flagSrc?'img':'span');node.className='ui-nationality-flag';node.setAttribute('aria-hidden','true');if(option.flagSrc){node.src=option.flagSrc;node.alt='';}else node.textContent=option.flagText||'';return node;}
 function sync(){const option=options.find(option=>option.value===select.value)||{label:select.selectedOptions[0]?.textContent||label};value.replaceChildren();if(option.flagSrc||option.flagText)value.append(flag(option));value.append(doc.createTextNode(option.label));trigger.disabled=select.disabled;trigger.setAttribute('aria-label',label+': '+option.label);}
 function render(){
  const query=search.value.trim().toLocaleLowerCase(),visible=options.filter(option=>!query||option.label.toLocaleLowerCase().includes(query)||option.value.toLocaleLowerCase().includes(query));list.replaceChildren();status.textContent=visible.length?'':emptyLabel;
  for(const option of visible){
   const button=doc.createElement('button'),text=doc.createElement('span'),indicator=doc.createElement('span');button.type='button';button.className='ui-radio-list__item';button.setAttribute('role','radio');button.setAttribute('aria-label',option.label);button.setAttribute('aria-checked',String(option.value===select.value));button.tabIndex=option.value===select.value?0:-1;
   const content=doc.createElement('span');content.className='ui-radio-list__content ui-nationality-option';if(option.flagSrc||option.flagText)content.append(flag(option));text.textContent=option.label;text.className='ui-radio-list__label';indicator.className='ui-radio-list__indicator';indicator.setAttribute('aria-hidden','true');content.append(text);button.append(content,indicator);
   button.onclick=()=>{select.value=option.value;select.dispatchEvent(new doc.defaultView.Event('change',{bubbles:true}));dialog.close();};list.append(button);
  }
  if(!list.querySelector('[tabindex="0"]')&&list.firstElementChild)list.firstElementChild.tabIndex=0;
 }
 trigger.onclick=event=>{event.preventDefault();if(trigger.disabled)return;search.value='';render();dialog.showModal();trigger.setAttribute('aria-expanded','true');search.focus();};close.onclick=()=>dialog.close();search.oninput=render;
 dialog.addEventListener('close',()=>{trigger.setAttribute('aria-expanded','false');if(trigger.isConnected)trigger.focus({preventScroll:true});});
 dialog.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();dialog.close();return;}
  const buttons=[...list.querySelectorAll('[role=radio]')],index=buttons.indexOf(doc.activeElement),key=event.key;
  if(key==='Enter'&&event.target===search){event.preventDefault();if(buttons.length===1)buttons[0].click();return;}
  const next=key==='ArrowDown'?buttons[(index+1)%buttons.length]:key==='ArrowUp'?(index<0?buttons.at(-1):buttons[(index+buttons.length-1)%buttons.length]):key==='Home'&&event.target!==search?buttons[0]:key==='End'&&event.target!==search?buttons.at(-1):null;
  if(next){event.preventDefault();next.focus();}
 });
 const reset=()=>doc.defaultView.queueMicrotask(sync);select.addEventListener('change',sync);select.form?.addEventListener('reset',reset);sync();
 return {sync,destroy(){select.removeEventListener('change',sync);select.form?.removeEventListener('reset',reset);trigger.remove();dialog.remove();select.hidden=originalHidden;}};
}
