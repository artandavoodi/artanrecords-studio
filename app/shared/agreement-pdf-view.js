import {getDocument,GlobalWorkerOptions} from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerSource from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
import printStyles from '../../../../../css/layers/control-center/shared/agreement-print.css';
import {showLoading} from './loading-state.js';

export async function printAgreementPdf(urlPromise,title){
 const view=window.open('','_blank');if(!view)throw Error('Allow the print window in your browser, then try again.');view.opener=null;
 try{view.document.title=title;const page=view.document,style=page.createElement('style');style.textContent=printStyles;page.head.append(style);page.body.className='agreement-pdf-print';const loading=showLoading(page.body,'Preparing PDF for printing'),url=await urlPromise();if(view.closed)throw Error('The print window was closed.');page.body.dataset.pdfSource=url;await renderAgreementPdf(page.body,url,{print:true});if(view.closed)throw Error('The print window was closed.');loading.finish();page.body.dataset.printReady='true';await new Promise(resolve=>view.requestAnimationFrame(()=>view.requestAnimationFrame(resolve)));view.focus();view.print();}catch(error){view.close();throw error;}
}

let workerUrl;
export async function renderAgreementPdf(container,url,{print=false,signal}={}){
 signal?.throwIfAborted();
 const loading=showLoading(container,'Loading document');
 if(!workerUrl){workerUrl=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}));GlobalWorkerOptions.workerSrc=workerUrl;}
 const task=getDocument({url,isEvalSupported:false,ownerDocument:container.ownerDocument});let pdf;
 const cancel=()=>{void task.destroy().catch(()=>{});};
 signal?.addEventListener('abort',cancel,{once:true});
 try{
  pdf=await task.promise;
  signal?.throwIfAborted();
  if(pdf.numPages>100)throw Error('This document is too long for the inline viewer. Download the PDF to read it.');
  const document=container.ownerDocument,fragment=document.createDocumentFragment();
  const pixelBudget=print?Math.min(9000000,80000000/pdf.numPages):2000000;
  for(let index=1;index<=pdf.numPages;index++){
   signal?.throwIfAborted();
   const page=await pdf.getPage(index),base=page.getViewport({scale:1}),scale=Math.min(print?300/72:2,Math.sqrt(pixelBudget/(base.width*base.height))),viewport=page.getViewport({scale}),canvas=document.createElement('canvas');
   canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);canvas.setAttribute('role','img');canvas.setAttribute('aria-label','PDF page '+index+' of '+pdf.numPages);
   await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
   const text=await page.getTextContent();canvas.textContent=text.items.map(item=>item.str||'').join(' ');fragment.append(canvas);page.cleanup();
  }
  signal?.throwIfAborted();
  if(!container.isConnected)return;loading.finish(fragment);
 }catch(error){if(!signal?.aborted)loading.fail('The document could not be opened. Try again.');throw error;}finally{signal?.removeEventListener('abort',cancel);await task.destroy();}
}
