export function logoSvg(text){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>2097152||/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(text))throw Error('Use a self-contained SVG up to 2 MB.');
 const doc=new DOMParser().parseFromString(text,'image/svg+xml'),svg=doc.documentElement;
 const namespace='http://www.w3.org/2000/svg',editors=new Set(['http://www.inkscape.org/namespaces/inkscape','http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd']);
 const shapes=new Set(['svg','g','path','circle','ellipse','rect','line','polyline','polygon','defs','linearGradient','radialGradient','stop','clipPath','title','desc']);
 const presentation=new Set(['fill','fill-opacity','fill-rule','stroke','stroke-width','stroke-opacity','stroke-linecap','stroke-linejoin','stroke-miterlimit','stroke-dasharray','stroke-dashoffset','opacity','clip-path','clip-rule','stop-color','stop-opacity','color','display','visibility','overflow','vector-effect','paint-order','mix-blend-mode']);
 const attributes=new Set(['id','version','x','y','width','height','viewBox','preserveAspectRatio','transform','d','points','cx','cy','r','rx','ry','x1','y1','x2','y2','fx','fy','fr','offset','gradientUnits','gradientTransform','spreadMethod','clipPathUnits',...presentation]);
 if(doc.querySelector('parsererror')||doc.doctype||svg.localName!=='svg'||svg.namespaceURI!==namespace)throw Error('Choose a valid transparent PNG or SVG.');
 const checkReference=value=>{const references=[...value.matchAll(/url\s*\(([^)]*)\)/gi)];if(/url\s*\(/i.test(value)&&!references.length||references.some(match=>!/^(['"]?)#[\w:.-]+\1$/.test(match[1].trim())))throw Error('Remove external references from the SVG.');};
 for(const element of [...doc.querySelectorAll('*')]){
  if(element!==svg&&!svg.contains(element))continue;
  // Editor metadata is not artwork; keep it only in the untouched private original.
  if(editors.has(element.namespaceURI)||element.namespaceURI===namespace&&element.localName==='metadata'){element.remove();continue;}
  if(element.namespaceURI!==namespace||!shapes.has(element.localName))throw Error('Use a self-contained SVG with vector shapes only.');
  for(const attribute of [...element.attributes]){
   if(editors.has(attribute.namespaceURI)||attribute.namespaceURI==='http://www.w3.org/2000/xmlns/'){if(attribute.name!=='xmlns')element.removeAttributeNode(attribute);continue;}
   if(/^on/i.test(attribute.name)||/href/i.test(attribute.name))throw Error('Remove scripts and external references from the SVG.');
   if(/[\\]|\/\*|\*\/|@|expression\s*\(|var\s*\(/i.test(attribute.value))throw Error('Use self-contained SVG attributes.');
   checkReference(attribute.value);
   if(attribute.name==='style'){
    if(/@import|expression\s*\(/i.test(attribute.value))throw Error('Remove active styles from the SVG.');
    // Convert only paint/layout declarations into SVG presentation attributes, never active CSS.
    for(const property of Array.from(element.style)){if(!presentation.has(property))continue;const value=element.style.getPropertyValue(property);if(/var\s*\(|expression\s*\(/i.test(value))throw Error('Use self-contained colours and shapes in the SVG.');checkReference(value);element.setAttribute(property,value);}
    element.removeAttribute('style');
   }else if(attribute.namespaceURI||!attributes.has(attribute.name))element.removeAttributeNode(attribute);
  }
 }
 if(!svg.querySelector('path[d],rect,circle,ellipse,line,polyline,polygon'))throw Error('The SVG contains no vector artwork.');
 if(svg.querySelectorAll('*').length>10000)throw Error('Choose a simpler SVG.');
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
  if(!transparent||!visible)throw Error('Use a visible logo with a transparent background.');
  let left=canvas.width,top=canvas.height,right=0,bottom=0;
  for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++)if(pixels[(y*canvas.width+x)*4+3]>0){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
  const fitted=document.createElement('canvas');fitted.width=right-left+1;fitted.height=bottom-top+1;
  fitted.getContext('2d').drawImage(canvas,left,top,fitted.width,fitted.height,0,0,fitted.width,fitted.height);
  const blob=await new Promise(resolve=>fitted.toBlob(resolve,'image/png'));if(!blob)throw Error('The logo could not be exported.');
  return {original:new Blob([bytes],{type:png?'image/png':'image/svg+xml'}),source,display:blob};
 }finally{URL.revokeObjectURL(url);}
}
