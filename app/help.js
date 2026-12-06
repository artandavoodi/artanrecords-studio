import {searchStore} from './shared/search.js';

export function bindHelp(){
  const root=document.querySelector('[data-help-center]');
  if(!root)return;
  const input=root.querySelector('input[type=search]'),clear=root.querySelector('[data-search-clear]'),status=root.querySelector('[role=status]');
  const groups=[...root.querySelectorAll('[data-help-topic]')];
  const links=[...root.querySelectorAll('[data-help-link]')];
  const index=links.map((link,index)=>({title:link.textContent,text:link.closest('[data-help-topic]').querySelector('h2').textContent,path:String(index)}));
  const update=()=>{
    const query=input.value.trim(),matches=new Set(searchStore(index,query,{limit:Infinity}).map(item=>links[Number(item.path)]));
    for(const link of links)link.hidden=Boolean(query)&&!matches.has(link);
    for(const group of groups)group.hidden=![...group.querySelectorAll('[data-help-link]')].some(link=>!link.hidden);
    clear.hidden=!input.value;
    status.textContent=query?(matches.size?`${matches.size} ${matches.size===1?'topic':'topics'}`:root.dataset.emptyLabel):'';
  };
  input.addEventListener('input',update);
  root.querySelector('form').addEventListener('submit',event=>{event.preventDefault();update();});
  clear.addEventListener('click',()=>{input.value='';update();input.focus();});
}
