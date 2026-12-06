/* Shared Help Center composition. Consumers supply approved search and icons. */
export function helpCenterMarkup(page,e,icon,searchMarkup){
 const topicLink=link=>`<a data-help-link data-help-title="${e(link.label)}" data-help-description="${e(link.description||'')}" data-help-keywords="${e(link.keywords||'')}" href="${e(link.url)}"${link.body?` data-help-body="${e(JSON.stringify(link.body))}"`:''}>${e(link.label)}</a>`;
 const groups=page.sections.filter(section=>section.id!=='contact').map(section=>`<section class="studio-help-topic" data-help-topic><h2>${e(section.title)}</h2><nav aria-label="${e(section.title)}">${section.links.map(topicLink).join('')}</nav></section>`).join('');
 const search=searchMarkup({title:e(page.searchLabel),titleId:'help-search',placeholder:e(page.searchLabel),icon})
  .replace('data-store-search','data-help-search').replace('<h2 id="help-search">','<h2 class="sr-only" id="help-search">')
  .replace('<div id="help-search-results" data-search-results></div>',`<div id="help-search-results"><div class="studio-help-topics" data-help-browse>${groups}</div><div class="studio-help-matches" data-help-matches hidden></div></div>`);
 const contact=page.sections.find(section=>section.id==='contact');
 return `<div class="studio-help" data-help-center data-empty-label="${e(page.emptyLabel)}"><div data-help-library>${search}</div><section class="studio-help-reading" data-help-reading hidden><button type="button" class="ui-button" data-help-back>${icon('back')}<span>${e(page.backLabel)}</span></button><article tabindex="-1"></article></section>${contact?`<section class="studio-help-contact"><h2>${e(contact.title)}</h2><div class="studio-hero-actions">${contact.links.map(link=>`<a class="ui-button ui-button--primary" href="${e(link.url)}">${icon(link.icon||'email')}<span>${e(link.label)}</span></a>`).join('')}</div></section>`:''}</div>`;
}

export function bindHelpCenter(root,search,settings){
 if(!root)return;
 const input=root.querySelector('input[type=search]'),clear=root.querySelector('[data-search-clear]'),status=root.querySelector('[role=status]');
 const library=root.querySelector('[data-help-library]'),browse=root.querySelector('[data-help-browse]'),matches=root.querySelector('[data-help-matches]'),reading=root.querySelector('[data-help-reading]');
 const links=[...browse.querySelectorAll('[data-help-link]')];let previous;
 const index=links.map((link,index)=>({title:link.textContent,text:link.closest('[data-help-topic]').querySelector('h2').textContent+' '+link.dataset.helpDescription,keywords:link.dataset.helpKeywords,path:String(index)}));
 const open=link=>{if(!link.dataset.helpBody)return;previous=link;const article=reading.querySelector('article'),title=document.createElement('h2');title.textContent=link.dataset.helpTitle;article.replaceChildren(title);for(const text of JSON.parse(link.dataset.helpBody)){const p=document.createElement('p');p.textContent=text;article.append(p);}library.hidden=true;reading.hidden=false;article.focus({preventScroll:true});reading.scrollIntoView({block:'start'});};
 root.addEventListener('click',event=>{const link=event.target.closest('a[data-help-body]');if(link&&root.contains(link)){event.preventDefault();open(link);}});
 root.querySelector('[data-help-back]').onclick=()=>{reading.hidden=true;library.hidden=false;previous?.focus({preventScroll:true});};
 const update=()=>{
  const raw=input.value.trim(),words=raw.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(word=>word&&!settings.questionWords.includes(word));
  const query=words.join(' ')||raw;let found=search(index,query,{limit:Infinity}),related=false;
  if(raw&&!found.length&&words.length>1){related=true;const candidates=new Set(words.flatMap(word=>search(index,word,{limit:Infinity}).map(item=>item.path)));found=index.filter(item=>candidates.has(item.path));}
  browse.hidden=Boolean(raw);matches.hidden=!raw;clear.hidden=!input.value;matches.replaceChildren();
  for(const item of found){const source=links[Number(item.path)],link=source.cloneNode(true),group=document.createElement('span'),title=document.createElement('strong');group.className='studio-help-result-group';group.textContent=source.closest('[data-help-topic]').querySelector('h2').textContent;title.textContent=source.textContent;link.replaceChildren(group,title);if(source.dataset.helpDescription){const description=document.createElement('span');description.textContent=source.dataset.helpDescription;link.append(description);}matches.append(link);}
  status.textContent=raw?(found.length?(related?settings.relatedLabel+' · ':'')+found.length+' '+(found.length===1?settings.topicLabel:settings.topicsLabel):root.dataset.emptyLabel):'';
 };
 input.addEventListener('input',update);root.querySelector('form').addEventListener('submit',event=>{event.preventDefault();update();});
 clear.addEventListener('click',()=>{input.value='';update();input.focus();});
}
