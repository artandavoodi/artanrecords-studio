import {bindPhoneFields,normalizedPhone} from './shared/identity-fields.js';
import {showSaveConfirmation} from './neuroartan/assets/js/core/02-systems/toast.js';
import {bindEmailChange} from './email-change.js';
export async function bindAccountSecurity({client,resolveUser,config}){
 const root=document.querySelector('[data-account-security]');if(!root||!client)return;
 const form=root.querySelector('[data-contact-phone-form]'),status=root.querySelector('[data-account-security-status]'),phoneFields=bindPhoneFields(form),button=form.querySelector('button');let owner,savedPhone='';
 const sync=()=>{try{button.disabled=normalizedPhone(form.elements.phone.value,form.elements.phone_country.value||undefined)===savedPhone;}catch{button.disabled=true;}};
 try{
  owner=await resolveUser(client);if(!owner)return;
  const {data,error}=await client.from('studio_profiles').select('contact_phone').eq('id',owner.id).maybeSingle();if(error)throw error;
  root.querySelector('[data-security-email]').value=owner.email||'';
  root.querySelector('[data-security-email-status]').textContent=owner.email_confirmed_at?'Email verified':'Email confirmation required';
  form.elements.phone.value=data?.contact_phone||owner.phone||'';
  savedPhone=form.elements.phone.value;
  phoneFields.sync();
  root.querySelector('[data-security-phone-status]').textContent=config.phoneNotice;
  form.hidden=false;status.textContent='';sync();
 }catch{status.textContent='Private account details could not be loaded. Refresh to retry.';return;}
 bindEmailChange({root,client,resolveUser,owner});
 form.addEventListener('input',sync);form.addEventListener('change',sync);
 form.onsubmit=async event=>{
  event.preventDefault();button.disabled=true;form.inert=true;
  try{
   const current=await resolveUser(client);if(current?.id!==owner.id)throw Error('Your session changed. Refresh before saving.');
   const phone=normalizedPhone(form.elements.phone.value,form.elements.phone_country.value||undefined);
   const exists=await client.from('studio_profiles').select('id').eq('id',owner.id).maybeSingle();if(exists.error)throw exists.error;
   const result=exists.data?await client.from('studio_profiles').update({contact_phone:phone}).eq('id',owner.id):await client.from('studio_profiles').insert({id:owner.id,contact_phone:phone});if(result.error)throw Error('Account information could not be saved.');
   savedPhone=phone;status.textContent='';showSaveConfirmation('Contact number saved.');
  }catch(error){status.textContent=error.message||'Contact number could not be saved.';}finally{form.inert=false;sync();}
 };
}
