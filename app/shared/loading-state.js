export function showLoading(container,label){
 const document=container.ownerDocument,previous=[...container.childNodes],loader=document.createElement('div'),circle=document.createElement('span');
 loader.className='control-center-artist-loading agreement-loading-status';loader.setAttribute('role','status');loader.setAttribute('aria-label',label);circle.className='ui-loader-circle';circle.setAttribute('aria-hidden','true');loader.append(circle);container.setAttribute('aria-busy','true');container.replaceChildren(loader);
 return {finish(content){if(loader.parentNode!==container)return;container.removeAttribute('aria-busy');container.replaceChildren(...(content===undefined?previous:[content]));},fail(message){this.finish(document.createTextNode(message));}};
}
