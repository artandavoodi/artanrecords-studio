import {readFile} from 'node:fs/promises';
import {countries,phoneCountries,phoneCountryLabel} from './shared/identity-fields.js';
const config=JSON.parse(await readFile(new URL('../content/agreement-intake.json',import.meta.url),'utf8'));
function fieldMarkup(field,e){
 let control;
 if(field.name==='country_code')control=`<select class="ui-field" name="country_code" autocomplete="country" required><option value="">Choose country or region</option>${countries.map(country=>`<option value="${country.code}">${e(country.flag)} ${e(country.name)} (${country.code})</option>`).join('')}</select>`;
 else if(field.name==='phone')control=`<span class="ui-identity-phone-grid"><select class="ui-field" name="phone_country" aria-label="Country calling code"><option value="">Country code</option>${phoneCountries.map(country=>`<option value="${country.code}">${e(phoneCountryLabel(country))}</option>`).join('')}</select><input class="ui-field" type="tel" name="phone" autocomplete="tel-national" aria-label="Phone number" maxlength="40"${field.required?' required':''}></span>`;
 else if(field.name==='date_of_birth')control='<input type="hidden" name="date_of_birth"><span class="ui-identity-date-grid"><select class="ui-field" data-birth-month required aria-label="Birth month"><option value="">Month</option></select><select class="ui-field" data-birth-day required aria-label="Birth day"><option value="">Day</option></select><select class="ui-field" data-birth-year required aria-label="Birth year"><option value="">Year</option></select></span>';
 else control=`<input class="ui-field" name="${field.name}" maxlength="${field.max||300}"${field.required?' required':''}${field.autocomplete?` autocomplete="${field.autocomplete}"`:''}${field.pattern?` pattern="${field.pattern}"`:''}>`;
 return `<label${field.company?' data-intake-company hidden':''}><span class="ui-field-label">${e(field.label)}${field.required||field.company?'<span class="ui-required-mark" aria-hidden="true"> *</span>':''}</span>${control}</label>`;
}
export function agreementIntakeMarkup(e,icon,{toolbar=false}={}){
 const heading=`<h2 class="studio-section-label">${icon('contract')}${e(config.title)}</h2>`;
 return `<section class="surface-section" id="contract-details" data-agreement-intake>
 ${toolbar?`<header class="studio-agreement-toolbar" aria-label="${e(config.title)} actions"><div data-intake-tools><button class="ui-icon-button studio-header-control" type="button" data-intake-refresh aria-label="Refresh details">${icon('refresh')}</button></div></header>`:heading}
 <p>${e(config.notice)}</p><p role="status" data-intake-status>Checking requested details...</p>${toolbar?`<details data-intake-history><summary><span>Previous requests</span>${icon('chevron-down')}</summary><div data-intake-list></div></details>`:'<div data-intake-list></div>'}
 <label data-intake-choice-label hidden>Details request<select class="ui-field" data-intake-choice></select></label>
 <form class="studio-account" data-intake-form hidden><p data-intake-message></p>
 <div class="studio-verified-email"><span>Verified reply email</span><output data-intake-reply-email></output><input name="reply_email" type="hidden">${toolbar?'<a href="/account/manage/">Manage account email</a>':''}</div>
 <label><span class="ui-field-label">Who will enter the agreement?<span class="ui-required-mark" aria-hidden="true"> *</span></span><select class="ui-field" name="recipient_type" required><option value="individual">Me personally</option><option value="company">A registered company</option></select></label>
 ${config.fields.map(field=>fieldMarkup(field,e)).join('')}
 <button class="ui-button" type="button" data-intake-address>${icon('address')}Use saved address</button>
 <p>Check your contracting address. Do not enter bank details, tax numbers or identity-document copies.</p>
 <label class="studio-sharing"><input type="checkbox" name="confirm_accuracy" required><span data-intake-confirm>I confirm these details are accurate and ask Artanrecords to review them for my agreement.</span></label>
 <button class="ui-button studio-primary" type="submit">${icon('document')}Submit contract details</button></form></section>`;
}
