import appearance from '../content/appearance.json' with {type:'json'};
import account from '../content/account.json' with {type:'json'};
import plans from '../assets/data/studio-plans.json' with {type:'json'};
import platform from '../content/platform.json' with {type:'json'};
import {hasProAccess,hasStudioAccess} from './subscriptions.js';
export function partnershipSummary(application,evidence=[],now=Date.now()){
 const tiers=['silver','gold','platinum'];
 const active=evidence.filter(item=>tiers.includes(item.partnership_tier)&&!item.revoked_at&&[item.verified_at,item.signed_at,item.starts_at].every(value=>value&&Date.parse(value)<=now)&&Date.parse(item.ends_at)>now).sort((a,b)=>tiers.indexOf(b.partnership_tier)-tiers.indexOf(a.partnership_tier))[0];
 if(active)return {tier:active.partnership_tier,label:active.partnership_tier[0].toUpperCase()+active.partnership_tier.slice(1),detail:'Partnership active.'};
 const tier=application?.status==='approved'&&['silver','gold','platinum'].includes(application.approved_tier)?application.approved_tier:null;
 return {tier,label:tier?tier[0].toUpperCase()+tier.slice(1):application?.status==='pending'?'Under review':application?.status==='rejected'?'Not approved':'No approved partnership',detail:tier?'Partnership approved.':application?.status==='pending'?'Awaiting review.':'Introduce your music to discuss a partnership.'};
}
export async function bindOverview({client,resolveUser}){
 const root=document.querySelector('[data-studio-overview]');if(!root||!client)return;
 const recent=root.querySelector('[data-home-recent]'),recentStatus=root.querySelector('[data-home-recent-status]');
 const loadRecent=async user=>{try{const response=await client.from('studio_release_drafts').select('id,title').eq('account_id',user.id).order('created_at',{ascending:false}).limit(3);if(response.error)throw response.error;if((await resolveUser(client))?.id!==user.id)return;recent.replaceChildren();for(const draft of response.data||[]){const link=document.createElement('a');link.className='ui-button';link.textContent=draft.title;link.href='/releases/?draft='+encodeURIComponent(draft.id)+'#release-drafts';recent.append(link);}recentStatus.textContent=recent.childElementCount?'':platform.overview.recentEmpty;}catch{recentStatus.textContent='Release drafts could not be loaded.';}};
 try{const user=await resolveUser(client);if(!user)return;
  const now=new Date().toISOString();
  const [application,access,evidence]=await Promise.all([client.from('studio_artist_applications').select('status,approved_tier,requested_tier').eq('account_id',user.id).maybeSingle(),client.rpc('studio_subscription_status'),client.from('studio_included_access').select('partnership_tier,verified_at,signed_at,starts_at,ends_at,revoked_at').eq('account_id',user.id).is('revoked_at',null).lte('verified_at',now).lte('signed_at',now).lte('starts_at',now).gt('ends_at',now),loadRecent(user)]);
  if((await resolveUser(client))?.id!==user.id)return;
  if(evidence.error||application.error)throw Error('Your partnership could not be verified.');const summary=partnershipSummary(application.data,evidence.data);
  root.querySelector('[data-overview-tier]').textContent=summary.label;if(summary.tier)root.querySelector('.studio-overview-membership').dataset.partnershipTier=summary.tier;
  for(const icon of root.querySelectorAll('[data-partnership-icon]'))icon.hidden=icon.dataset.partnershipIcon!==summary.tier;
  const included=plans.items.find(item=>item.plan===plans.partnershipInclusion[summary.tier])?.name;
  root.querySelector('[data-overview-access]').textContent=access.error?'Access could not be verified':hasStudioAccess(access.data)?(hasProAccess(access.data)?'Studio Pro active':'Studio active'):included?included+' included':'Studio access';
 }catch(error){root.querySelector('[data-overview-status]').textContent=error.message||'Account overview could not be loaded.';}
}
export function bindPartnershipThemes(){
 const root=document.documentElement,inline=root.style.getPropertyValue('--color-primary1');
 root.style.removeProperty('--color-primary1');
 const base=getComputedStyle(root).getPropertyValue('--color-primary1').trim();
 if(inline)root.style.setProperty('--color-primary1',inline);
 document.documentElement.style.setProperty('--studio-brand-primary1',base);
 const storage=window.__NEURO_MAIN_RUNTIME__?.preferenceStorage;
 const state=window.NeuroartanTheme.getCurrentThemeState();
 // Recover pre-metadata named themes only when their full non-border palette matches.
 const selected=appearance.presets.find(item=>item.id===storage?.getItem(account.preferences.presetKey))||(state.theme==='custom'?appearance.presets.find(item=>Object.entries(resolveAppearanceTokens(item.tokens,key=>getComputedStyle(root).getPropertyValue(key).trim())).filter(([key])=>key!=='border').every(([key,value])=>state.tokens[key]?.toLowerCase()===value.toLowerCase())):null);
 if(selected){
  root.dataset.partnershipTheme=selected.id;
  storage?.setItem(account.preferences.presetKey,selected.id);
  window.NeuroartanTheme.applyThemeState({...window.NeuroartanTheme.getCurrentThemeState(),theme:'custom',effective:selected.effective,tokens:resolveAppearanceTokens(selected.tokens,key=>getComputedStyle(root).getPropertyValue(key).trim())});
 }
 const clear=()=>{delete document.documentElement.dataset.partnershipTheme;storage?.removeItem(account.preferences.presetKey);document.querySelectorAll('[data-partnership-theme]').forEach(button=>button.setAttribute('aria-pressed','false'));};
 document.addEventListener('input',event=>{if(event.target.matches?.('[data-theme-token]'))clear();});
 document.querySelector('[data-home-platform-theme-palette-select]')?.addEventListener('change',clear);
 document.querySelectorAll('[data-theme-option]').forEach(button=>button.addEventListener('click',clear));
 for(const button of document.querySelectorAll('[data-partnership-theme]'))button.setAttribute('aria-pressed',String(button.dataset.partnershipTheme===document.documentElement.dataset.partnershipTheme));
 for(const button of document.querySelectorAll('[data-partnership-theme]'))button.onclick=()=>{
  const preset=appearance.presets.find(theme=>theme.id===button.dataset.partnershipTheme),theme=window.NeuroartanTheme;if(!preset||!theme)return;
  const tokens=resolveAppearanceTokens(preset.tokens,key=>getComputedStyle(document.documentElement).getPropertyValue(key).trim());
  document.documentElement.dataset.partnershipTheme=preset.id;
  storage?.setItem(account.preferences.presetKey,preset.id);
  const state=theme.getCurrentThemeState();theme.applyThemeState({...state,theme:'custom',effective:preset.effective,tokens});
  for(const option of document.querySelectorAll('[data-partnership-theme]'))option.setAttribute('aria-pressed',String(option===button));
 };
}
export function resolveAppearanceTokens(specs,read){
 return Object.fromEntries(Object.entries(specs).map(([key,[first,second,weight=0]])=>{
  const a=read(first),b=second?read(second):a;if(!/^#[0-9a-f]{6}$/i.test(a)||!/^#[0-9a-f]{6}$/i.test(b))throw Error('Theme colour unavailable');
  const color='#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-weight/100)+parseInt(b.slice(i,i+2),16)*weight/100).toString(16).padStart(2,'0')).join('');
  return [key,color];
 }));
}
