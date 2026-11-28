import {renderNotificationFeed} from './neuroartan/assets/js/core/02-systems/notification-feed.js';
import './shared/close-button.js';
import {openDialog} from './shared/dialogs.js';
import {renderMaskIcon} from './icon-render.mjs';
import labels from '../content/notifications.json' with {type:'json'};
export async function bindNotifications({client,resolveUser}){
 const button=document.querySelector('[data-studio-notifications]'),popover=document.getElementById('studio-notifications');if(!button||!popover||!client)return;
 let user;try{user=await resolveUser(client);}catch{return;}if(!user)return;button.disabled=false;
 const heading=document.createElement('h2'),feed=document.createElement('div'),toolbar=document.createElement('header'),close=document.createElement('button'),markAll=document.createElement('button');heading.textContent=labels.title;toolbar.className='studio-notification-header';close.type='button';close.className='global-close-button';close.setAttribute('aria-label',labels.close);markAll.type='button';markAll.className='studio-header-control';markAll.setAttribute('aria-label',labels.markAll);markAll.dataset.label=labels.markAll;markAll.dataset.tooltipPosition='top';markAll.innerHTML=renderMaskIcon('check',String);toolbar.append(heading,markAll,close);popover.replaceChildren(toolbar,feed);window.NeuroartanCloseButtons.initCloseButtonPrimitive(toolbar);close.onclick=()=>popover.close();
 button.addEventListener('click',()=>{openDialog(popover);void refresh();});
 const count=button.querySelector('[data-studio-notification-count]');count.classList.add('system-notification-badge');
 let busy=false,history=false,records=[],active=true;const acknowledged=new Set();
 const forget=()=>{active=false;records=[];acknowledged.clear();count.hidden=true;count.textContent='';button.disabled=true;button.dataset.unread='false';button.setAttribute('aria-label',labels.title);feed.replaceChildren();markAll.disabled=true;if(popover.open)popover.close();};
 const current=async()=>active&&(await resolveUser(client))?.id===user.id&&active;
 client.auth?.onAuthStateChange?.((event,session)=>{if(event==='SIGNED_OUT'||session?.user&&session.user.id!==user.id)forget();});
 function render(){
  const items=records.map(item=>({id:item.id,kind:item.kind,title:(item.kind==='agreement'?'Agreement':item.kind==='release'?'Release':item.kind==='username'?'Username':item.kind==='payout'?'Payout application':'Partnership')+' · '+item.status.replaceAll('_',' '),message:item.message,status:item.status,createdAt:item.created_at,read:Boolean(item.read_at||acknowledged.has(item.id)),openLabel:item.kind==='agreement'?'View agreements':item.kind==='release'?'View releases':item.kind==='payout'?'View payout application':'View in your profile'}));
  if(!active)return;
  const unread=items.filter(item=>!item.read).length;button.setAttribute('aria-label',unread?'Notifications, '+unread+' unread':labels.title);button.dataset.unread=String(unread>0);count.hidden=!unread;count.textContent=String(unread);markAll.disabled=busy||!unread;
  renderNotificationFeed(feed,{items,history,onHistory:value=>{history=value;render();},onRead:async item=>{
   if(!await current()){forget();throw Error('Your session changed.');}
   const result=await client.rpc('studio_read_notification',{notification:item.id});if(result.error)throw result.error;
   if(!await current()){forget();return;}
   acknowledged.add(item.id);render();
  },onOpen:async item=>{try{if(!await current()){forget();return;}popover.close();const agreementTarget=['awaiting_details','needs_changes','submitted','approved'].includes(item.status)?'/agreements/#contract-details':'/agreements/';location.assign(item.kind==='agreement'?agreementTarget:item.kind==='release'?'/releases/#release-drafts':item.kind==='payout'?'/settings/#payments':'/profile/#profile-publication');}catch{forget();}}});
 }
 markAll.onclick=async()=>{if(busy||!active)return;busy=true;markAll.disabled=true;feed.innerHTML='<p class="studio-loading-status" role="status"><span class="ui-loader-circle" aria-hidden="true"></span></p>';feed.firstElementChild.setAttribute('aria-label',labels.marking);let failed=false;try{if(!await current()){forget();return;}const result=await client.rpc('studio_read_all_notifications');if(result.error)throw result.error;if(!await current()){forget();return;}for(const record of records)acknowledged.add(record.id);}catch{failed=true;}finally{busy=false;if(active){render();if(failed){const error=document.createElement('p');error.setAttribute('role','status');error.textContent=labels.readFailed;feed.append(error);}}}};
 async function refresh(){
  if(busy||!active||!button.isConnected)return;busy=true;
  try{
   if(!await current()){forget();return;}
   const result=await client.from('studio_notifications').select('id,account_id,kind,status,message,created_at,read_at').eq('account_id',user.id).order('created_at',{ascending:false}).limit(100);if(result.error)throw result.error;
   if(!await current()){forget();return;}
   if(!Array.isArray(result.data)||result.data.some(item=>item.account_id!==user.id)){records=[];acknowledged.clear();render();throw Error('Notification owner mismatch.');}
   records=result.data;render();
  }catch{if(!active)return;records=[];acknowledged.clear();render();const error=document.createElement('p');error.setAttribute('role','status');error.textContent=labels.unavailable;feed.replaceChildren(error);}finally{busy=false;markAll.disabled=!active||!records.some(item=>!item.read_at&&!acknowledged.has(item.id));}
 }
 await refresh();
 const poll=()=>setTimeout(async()=>{if(!active||!button.isConnected)return;if(document.visibilityState==='visible')await refresh();poll();},15000);poll();
}
