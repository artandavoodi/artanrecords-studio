import {showSaveConfirmation} from './neuroartan/assets/js/core/02-systems/toast.js';
import presets from '../content/appearance.json' with {type:'json'};
import account from '../content/account.json' with {type:'json'};
import {resolveAppearanceTokens} from './appearance-values.js';
const effects=['breathing-circle','cinematic-background','hero-shader','matte-atmosphere'];
const tokens=['accent','accentHover','background','text','surface','border'];
export function appearanceValues(value){
 const theme=value?.theme;if(!theme||!['company','system','custom','dark','light'].includes(theme.theme))return null;
 const colors={};for(const key of tokens){const color=theme.tokens?.[key];if(color!==undefined&&color!==''&&!/^#[0-9a-f]{6}$/i.test(color))return null;colors[key]=color||'';}
 return {theme:{theme:theme.theme,...(['light','dark'].includes(theme.effective)?{effective:theme.effective}:{}),contrast:['low','standard','high'].includes(theme.contrast)?theme.contrast:'standard',palette:['neuroartan','mono','sovereign'].includes(theme.palette)?theme.palette:'neuroartan',tokens:colors},toggles:Object.fromEntries(effects.filter(key=>typeof value.toggles?.[key]==='boolean').map(key=>[key,value.toggles[key]])),...(['silver','gold','platinum'].includes(value.partnershipTheme)?{partnershipTheme:value.partnershipTheme}:{})};
}
export async function bindAccountAppearance({client,resolveUser}){
 if(!client)return;const owner=await resolveUser(client).catch(()=>null);if(!owner)return;
 let applying=false,changed=false,timer,editing=false,editingTimer;
 const controls='.home-platform-theme button,.home-platform-theme input,.home-platform-theme select,button[data-partnership-theme],[data-theme-option],[data-theme-mode],[data-theme-token],[data-home-platform-theme-palette-select]';
 for(const type of ['click','input','change','keydown'])document.addEventListener(type,event=>{
  if(!event.target.closest?.(controls))return;
  editing=true;clearTimeout(editingTimer);editingTimer=setTimeout(()=>{editing=false;},0);
 },true);
 const read=()=>{let saved={};try{saved=JSON.parse(window.__NEURO_MAIN_RUNTIME__?.preferenceStorage?.getItem('neuroartan.toggle.state')||'{}');}catch{}return appearanceValues({partnershipTheme:document.documentElement.dataset.partnershipTheme,theme:window.NeuroartanTheme.getCurrentThemeState(),toggles:Object.fromEntries(effects.map(key=>[key,document.querySelector('[data-toggle-scope=homepage-theme][data-toggle-key="'+key+'"]')?.getAttribute('aria-checked')==='true'||saved['homepage-theme:'+key]===true]))});};
 let previous=JSON.stringify(read());
 const save=()=>{if(applying)return;const current=JSON.stringify(read());if(current===previous)return;previous=current;if(!editing)return;changed=true;clearTimeout(timer);timer=setTimeout(async()=>{
  const value=read();if(!value||(await resolveUser(client).catch(()=>null))?.id!==owner.id)return;
  const result=await client.from('studio_user_preferences').upsert({account_id:owner.id,appearance:value},{onConflict:'account_id'});
  showSaveConfirmation(result.error?'Appearance changed on this device. Account sync could not finish; try again.':'Appearance saved to your account.');
 },600);};
 document.addEventListener('neuroartan:theme-changed',save);document.addEventListener('neuroartan:toggle-changed',save);
 const result=await client.from('studio_user_preferences').select('appearance').eq('account_id',owner.id).maybeSingle();
 if(result.error||changed||(await resolveUser(client).catch(()=>null))?.id!==owner.id)return;
 const value=appearanceValues(result.data?.appearance);if(!value)return;applying=true;
 try{
  // Named themes resolve from their canonical preset, not a stale mixed palette.
  const preset=presets.presets.find(item=>item.id===value.partnershipTheme);
  const theme=preset?{...value.theme,theme:'custom',effective:preset.effective,tokens:resolveAppearanceTokens(preset.tokens,key=>key==='--studio-brand-primary1'?document.documentElement.style.getPropertyValue(key)||getComputedStyle(document.documentElement).getPropertyValue('--color-primary1').trim():getComputedStyle(document.documentElement).getPropertyValue(key).trim())}:value.theme;
  window.NeuroartanTheme.applyThemeState(theme);
  if(value.partnershipTheme){document.documentElement.dataset.partnershipTheme=value.partnershipTheme;window.__NEURO_MAIN_RUNTIME__?.preferenceStorage?.setItem(account.preferences.presetKey,value.partnershipTheme);}
  for(const button of document.querySelectorAll('[data-partnership-theme]'))button.setAttribute('aria-pressed',String(button.dataset.partnershipTheme===value.partnershipTheme));
  const storage=window.__NEURO_MAIN_RUNTIME__?.preferenceStorage,states=Object.fromEntries(Object.entries(value.toggles).map(([key,checked])=>['homepage-theme:'+key,checked]));
  storage?.setItem('neuroartan.toggle.state',JSON.stringify(states));
  window.NeuroartanToggle.syncHomepageThemeToggleAttributesFromStorage();
  document.querySelectorAll('[data-toggle-scope=homepage-theme]').forEach(toggle=>window.NeuroartanToggle.syncToggleState(toggle,value.toggles[toggle.dataset.toggleKey]??true,{persist:false,emit:true}));
 }finally{previous=JSON.stringify(read());applying=false;}
}
