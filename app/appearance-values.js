export function resolveAppearanceTokens(specs,read){
 return Object.fromEntries(Object.entries(specs).map(([key,[first,second,weight=0]])=>{
  const a=read(first),b=second?read(second):a;if(!/^#[0-9a-f]{6}$/i.test(a)||!/^#[0-9a-f]{6}$/i.test(b))throw Error('Theme colour unavailable');
  const color='#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-weight/100)+parseInt(b.slice(i,i+2),16)*weight/100).toString(16).padStart(2,'0')).join('');
  return [key,color];
 }));
}
