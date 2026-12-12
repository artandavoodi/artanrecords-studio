export function measurePreviewViewport(canvas,viewport,deviceWidth){
 const width=canvas.clientWidth,height=canvas.clientHeight;if(!width||!height)return;
 const scale=Math.min(1,width/deviceWidth);viewport.style.setProperty('--preview-width',deviceWidth+'px');viewport.style.setProperty('--preview-height',height/scale+'px');viewport.style.setProperty('--preview-scale',String(scale));viewport.style.setProperty('--preview-offset',Math.max(0,(width-deviceWidth*scale)/2)+'px');
}
