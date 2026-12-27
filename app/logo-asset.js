export function logoSvg(text){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>2097152||/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(text))throw Error('Use a self-contained SVG up to 2 MB.');
 const doc=new DOMParser().parseFromString(text,'image/svg+xml'),svg=doc.documentElement;
 const namespace='http://www.w3.org/2000/svg',editors=new Set(['http://www.inkscape.org/namespaces/inkscape','http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd']);
 const shapes=new Set(['svg','g','path','circle','ellipse','rect','line','polyline','polygon','defs','linearGradient','radialGradient','stop','clipPath','title','desc']);
 const presentation=new Set(['fill','fill-opacity','fill-rule','stroke','stroke-width','stroke-opacity','stroke-linecap','stroke-linejoin','stroke-miterlimit','stroke-dasharray','stroke-dashoffset','opacity','clip-path','clip-rule','stop-color','stop-opacity','color','display','visibility','overflow','vector-effect','paint-order','mix-blend-mode']);
 const attributes=new Set(['id','version','x','y','width','height','viewBox','preserveAspectRatio','transform','d','points','cx','cy','r','rx','ry','x1','y1','x2','y2','fx','fy','fr','offset','gradientUnits','gradientTransform','spreadMethod','clipPathUnits',...presentation]);
 if(doc.querySelector('parsererror')||doc.doctype||svg.localName!=='svg'||svg.namespaceURI!==namespace)throw Error('Choose a valid transparent PNG or SVG.');
 const checkReference=value=>{const references=[...value.matchAll(/url\s*\(([^)]*)\)/gi)];if(/url\s*\(/i.test(value)&&!references.length||references.some(match=>!/^(['"]?)#[\w:.-]+\1$/.test(match[1].trim())))throw Error('Remove external references from the SVG.');};
 const cssError=()=>Error('Use simple SVG class, ID or shape styles with presentation properties only.');
 // Editor metadata and legacy ICC declarations are not artwork or fetchable resources.
 for(const element of [...doc.querySelectorAll('*')])if(editors.has(element.namespaceURI)||element.namespaceURI===namespace&&['metadata','color-profile'].includes(element.localName))element.remove();
 if(svg.querySelectorAll('*').length>10000)throw Error('Choose a simpler SVG.');
 const rules=new Map();let selectors=0,declarations=0,bindings=0,order=0,applications=0;
 const probe=doc.createElementNS(namespace,'g');
 for(const sheet of [...svg.querySelectorAll('style')]){
  if(sheet.namespaceURI!==namespace||[...sheet.attributes].some(attribute=>attribute.name!=='type'||attribute.value!=='text/css')||[...sheet.childNodes].some(node=>![3,4].includes(node.nodeType)))throw cssError();
  const css=sheet.textContent;
  if(/[\\@!<>]|\/\*|\*\/|expression\s*\(|var\s*\(/i.test(css))throw cssError();
  let rest=css.trim();
  while(rest){
   const rule=/^([^{}]+)\{([^{}]*)\}/.exec(rest);if(!rule)throw cssError();
   const entries=[];
   for(const declaration of rule[2].split(';')){
    if(!declaration.trim())continue;
    const pair=/^\s*([a-z-]+)\s*:\s*(\S[\s\S]*?)\s*$/i.exec(declaration);if(!pair)throw cssError();
    const property=pair[1].toLowerCase(),value=pair[2];
    if(!presentation.has(property)||/\b(?:initial|unset|revert|revert-layer)\b/i.test(value))throw cssError();
    checkReference(value);
    // Let the browser validate values, but never let it broaden the supported grammar.
    if([...value.matchAll(/([\w-]+)\s*\(/g)].some(match=>!['url','rgb','rgba','hsl','hsla'].includes(match[1].toLowerCase())))throw cssError();
    probe.style.cssText='';probe.style.setProperty(property,value);
    if(!probe.style.getPropertyValue(property)||++declarations>4096)throw cssError();
    entries.push({property,value:probe.style.getPropertyValue(property),order:order++});
   }
   for(const selector of rule[1].split(',').map(value=>value.trim())){
    if(!/^[.#]?(?:[A-Za-z_][A-Za-z0-9_-]*|-[A-Za-z_][A-Za-z0-9_-]*)$/.test(selector)||++selectors>1024)throw cssError();
    if((bindings+=entries.length)>16384)throw Error('Choose a simpler SVG.');
    const specificity=selector[0]==='#'?100:selector[0]==='.'?10:1;
    if(!rules.has(selector))rules.set(selector,[]);
    rules.get(selector).push(...entries.map(entry=>({...entry,specificity})));
   }
   rest=rest.slice(rule[0].length).trim();
  }
  sheet.remove();
 }
 for(const element of [...doc.querySelectorAll('*')]){
  if(element!==svg&&!svg.contains(element))continue;
  if(element.namespaceURI!==namespace||!shapes.has(element.localName))throw Error('Use a self-contained SVG with vector shapes only.');
  const paint=new Map(),matches=new Set([element.localName,'#'+element.id,...[...element.classList].map(name=>'.'+name)]);
  for(const selector of matches)for(const entry of rules.get(selector)||[]){
   if(++applications>1000000)throw Error('Choose a simpler SVG.');
   const previous=paint.get(entry.property);
   if(!previous||entry.specificity>previous.specificity||entry.specificity===previous.specificity&&entry.order>previous.order)paint.set(entry.property,entry);
  }
  for(const attribute of [...element.attributes]){
   if(editors.has(attribute.namespaceURI)||attribute.namespaceURI==='http://www.w3.org/2000/xmlns/'){if(attribute.name!=='xmlns')element.removeAttributeNode(attribute);continue;}
   if(/^on/i.test(attribute.name)||/href/i.test(attribute.name))throw Error('Remove scripts and external references from the SVG.');
   if(/[\\]|\/\*|\*\/|@|expression\s*\(|var\s*\(/i.test(attribute.value))throw Error('Use self-contained SVG attributes.');
   checkReference(attribute.value);
   if(attribute.name==='style'){
    if(/!|@import|expression\s*\(/i.test(attribute.value))throw Error('Remove active or important styles from the SVG.');
    // Convert only paint/layout declarations into SVG presentation attributes, never active CSS.
    for(const property of Array.from(element.style)){if(!presentation.has(property))continue;const value=element.style.getPropertyValue(property);if(/var\s*\(|expression\s*\(/i.test(value))throw Error('Use self-contained colours and shapes in the SVG.');checkReference(value);paint.set(property,{value});}
    element.removeAttribute('style');
   }else if(attribute.namespaceURI||!attributes.has(attribute.name))element.removeAttributeNode(attribute);
  }
  for(const [property,{value}]of paint)element.setAttribute(property,value);
 }
 if(!svg.querySelector('path[d],rect,circle,ellipse,line,polyline,polygon'))throw Error('The SVG contains no vector artwork.');
 return new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'});
}

export async function exportLogo(file,config){
 if(file.size>config.maxBytes)throw Error('Choose a logo up to 2 MB.');
 const bytes=new Uint8Array(await file.arrayBuffer());
 const png=[137,80,78,71,13,10,26,10].every((value,index)=>bytes[index]===value);
 let source=file;
 if(!png)source=logoSvg(await file.text());
 const url=URL.createObjectURL(source);
 try{
  const image=new Image();image.src=url;await image.decode();
  if(!image.naturalWidth||!image.naturalHeight||Math.max(image.naturalWidth,image.naturalHeight)>config.maxDimension)throw Error('Use a logo no larger than 8192 pixels per side.');
  const scale=Math.min(1,config.exportDimension/Math.max(image.naturalWidth,image.naturalHeight));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const context=canvas.getContext('2d',{willReadFrequently:true});context.drawImage(image,0,0,canvas.width,canvas.height);
  const pixels=context.getImageData(0,0,canvas.width,canvas.height).data;
  let transparent=false,visible=false;for(let index=3;index<pixels.length;index+=4){transparent ||=pixels[index]<255;visible ||=pixels[index]>0;}
  if(!visible)throw Error(png?'This PNG has no visible artwork. Choose a visible logo.':'This SVG has no visible artwork inside its page. Resize the page to your artwork and export it again.');
  if(!transparent)throw Error('Use a logo with a transparent background.');
  let left=canvas.width,top=canvas.height,right=0,bottom=0;
  for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++)if(pixels[(y*canvas.width+x)*4+3]>0){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
  const fitted=document.createElement('canvas');fitted.width=right-left+1;fitted.height=bottom-top+1;
  fitted.getContext('2d').drawImage(canvas,left,top,fitted.width,fitted.height,0,0,fitted.width,fitted.height);
  const blob=await new Promise(resolve=>fitted.toBlob(resolve,'image/png'));if(!blob)throw Error('The logo could not be exported.');
  return {original:new Blob([bytes],{type:png?'image/png':'image/svg+xml'}),source,display:blob};
 }finally{URL.revokeObjectURL(url);}
}
