import {searchMarkup} from '../foundation/search.mjs';

export function helpMarkup(page,e,icon){
  const topics=page.sections.filter(section=>section.id!=='contact');
  const groups=topics.map(section=>`<section class="studio-help-topic" data-help-topic><h2>${e(section.title)}</h2><nav aria-label="${e(section.title)}">${section.links.map(link=>`<a data-help-link href="${e(link.url)}">${e(link.label)}</a>`).join('')}</nav></section>`).join('');
  const search=searchMarkup({title:e(page.searchLabel),titleId:'help-search',placeholder:e(page.searchLabel),icon})
    .replace('data-store-search','data-help-search')
    .replace('<h2 id="help-search">','<h2 class="sr-only" id="help-search">')
    .replace('<div id="help-search-results" data-search-results></div>',`<div id="help-search-results" class="studio-help-topics">${groups}</div>`);
  const contact=page.sections.find(section=>section.id==='contact');
  return `<div class="studio-help" data-help-center data-empty-label="${e(page.emptyLabel)}">${search}<section class="studio-help-contact"><h2>${e(contact.title)}</h2>${contact.links.map(link=>`<a href="${e(link.url)}">${e(link.label)}</a>`).join('')}</section></div>`;
}
