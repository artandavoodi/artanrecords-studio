import config from '../content/release-flow.json' with {type:'json'};

export function bindReleaseFlow(view,{onDirty}){
 const form=view.querySelector('form'),chooser=view.querySelector('[data-release-kind]'),panels=[...form.querySelectorAll('[data-release-step]')],buttons=[...form.querySelectorAll('[data-release-go]')],previous=form.querySelector('[data-release-previous]'),next=form.querySelector('[data-release-next]');
 let step=0;
 const reveal=input=>{const panel=input.closest('[data-release-step]');if(panel)show(panels.indexOf(panel));for(let parent=input.parentElement;parent&&parent!==form;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;input.focus();input.reportValidity();};
 function show(index,focus=false){step=Math.max(0,Math.min(panels.length-1,index));for(let i=0;i<panels.length;i++){panels[i].hidden=i!==step;buttons[i].setAttribute('aria-current',i===step?'step':'false');}previous.hidden=step===0;next.hidden=step===panels.length-1;const count=view.querySelectorAll('[data-track]').length;form.querySelector('[data-release-flow-title]').textContent=form.elements.type.value;form.querySelector('[data-release-summary]').textContent=[form.querySelector('[data-release-step=details] [name=title]').value,form.elements.type.value,count===1?config.oneTrack:config.manyTracks.replace('{count}',count)].filter(Boolean).join(' · ');if(focus){buttons[step].focus({preventScroll:true});form.scrollIntoView({block:'start',behavior:'instant'});}}
 const validate=panel=>{const invalid=[...panel.querySelectorAll('input,select,textarea')].find(input=>!input.checkValidity());if(invalid){reveal(invalid);return false;}return true;};
 const go=index=>{if(index>step&&!validate(panels[step]))return;show(index,true);};
 previous.onclick=()=>go(step-1);next.onclick=()=>go(step+1);buttons.forEach((button,index)=>button.onclick=()=>go(index));
 const open=existing=>{chooser.hidden=existing;form.hidden=!existing;show(0);};
 for(const button of view.querySelectorAll('[data-release-type]'))button.onclick=()=>{form.elements.type.value=button.dataset.releaseType;form.elements.type.dispatchEvent(new Event('change',{bubbles:true}));onDirty();open(true);};
 view.querySelector('[data-release-change-type]').onclick=()=>{chooser.hidden=false;form.hidden=true;chooser.querySelector('[data-release-type="'+form.elements.type.value+'"]').focus();};
 form.elements.type.addEventListener('change',()=>show(step));
 return {open,validate:()=>validate(form),sync:()=>show(step)};
}
