import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {configured,resolveUser,profileValues,privatePhone,validPhoto,requestGoogleSignIn,readAccountCallback} from '../app/account.js';
import {readConsentChoice} from '../app/appearance.js';
import {helpMarkup} from '../app/help-render.mjs';
test('Help topics use real routes and keep contact outside filtered results',async()=>{
 const site=JSON.parse(await readFile(new URL('../content/site.json',import.meta.url),'utf8'));
 const help=site.pages.find(page=>page.path==='/help/'),routes=new Set(site.pages.map(page=>page.path));
 assert.equal(new Set(help.sections.map(section=>section.id)).size,help.sections.length);
 for(const section of help.sections)for(const link of section.links){
  if(link.url.startsWith('/'))assert.ok(routes.has(link.url.split('#')[0]),link.url);
  else assert.ok(['https://docs.artanrecords.com','https://artanrecords.com'].includes(new URL(link.url).origin));
 }
 const markup=helpMarkup(help,String,()=>'<span></span>');
 assert.ok(markup.includes('data-help-search'));
 assert.ok(!markup.includes('data-store-search'));
 assert.equal((markup.match(/data-help-link/g)||[]).length,16);
 assert.ok(markup.indexOf('studio-help-contact')>markup.lastIndexOf('data-help-link'));
});
test('expired and invalid consent cannot authorize persistent appearance storage',()=>{
 const record={state:'accepted',expires:100,preferences:{'experience-preferences':true}};
 const storage={getItem:()=>JSON.stringify(record)};assert.equal(readConsentChoice(storage,99),'allow');assert.equal(readConsentChoice(storage,100),null);record.expires='forever';assert.equal(readConsentChoice(storage,1),null);record.expires=100;record.state='pending';assert.equal(readConsentChoice(storage,1),null);
});
test('short biography accepts 250 characters and rejects overflow without truncation',()=>{
 const form=new FormData();form.set('biography','A'.repeat(250));assert.equal(profileValues(form).biography.length,250);
 form.set('biography','A'.repeat(251));assert.throws(()=>profileValues(form),/shorten/);
});
test('account callbacks support same-tab Google and cross-tab email token hashes',()=>{
  assert.equal(readAccountCallback(new URL('https://studio.artanrecords.com/account/?code=test-code')).code,'test-code');
  assert.deepEqual(readAccountCallback(new URL('https://studio.artanrecords.com/account/?flow=recovery#token_hash=test-hash&type=recovery')),{code:null,token:'test-hash',type:'recovery',recovery:true,error:false});
  assert.equal(readAccountCallback(new URL('https://studio.artanrecords.com/account/?error=access_denied')).error,true);
});
test('Google uses the shared Studio account callback and propagates provider failures',async()=>{
  let called=false;
  const client={auth:{signInWithOAuth:async input=>{called=true;assert.deepEqual(input,{provider:'google',options:{redirectTo:'https://studio.artanrecords.com/account/'}});return {data:{url:'https://accounts.google.com/'},error:null};}}};
  await assert.rejects(requestGoogleSignIn(client,{providers:{google:false}},'https://studio.artanrecords.com/account/'));
  assert.equal(called,false);
  assert.equal((await requestGoogleSignIn(client,{providers:{google:true}},'https://studio.artanrecords.com/account/')).url,'https://accounts.google.com/');
  await assert.rejects(requestGoogleSignIn({auth:{signInWithOAuth:async()=>({error:new Error('Provider unavailable')})}},{providers:{google:true}},'https://studio.artanrecords.com/account/'),/Provider unavailable/);
  await assert.rejects(requestGoogleSignIn({auth:{signInWithOAuth:async()=>{throw Error('Network unavailable');}}},{providers:{google:true}},'https://studio.artanrecords.com/account/'),/Network unavailable/);
});
test('unconfigured Studio stays disconnected and rejects other ecosystem backends',()=>{
  assert.equal(configured({supabase:{url:'',publishableKey:''}}),false);
  for(const host of ['hahtbepdrjkjluhespbs','dwlgvujubkpycrvhngku'])assert.throws(()=>configured({supabase:{url:`https://${host}.supabase.co`,publishableKey:'public'}}));
  const payload=btoa(JSON.stringify({role:'service_role'}));assert.throws(()=>configured({supabase:{url:'https://studio-only.supabase.co',publishableKey:`x.${payload}.x`}}));
});
test('approved shared identity is explicit and cannot point at Neuroartan',()=>{
  assert.equal(configured({supabase:{url:'https://hahtbepdrjkjluhespbs.supabase.co',publishableKey:'sb_publishable_public',identityMode:'shared-store'}}),true);
  assert.throws(()=>configured({supabase:{url:'https://dwlgvujubkpycrvhngku.supabase.co',publishableKey:'sb_publishable_public',identityMode:'shared-store'}}));
});
test('simultaneous account checks share only the in-flight verification, never a stale identity',async()=>{
 let checks=0,release;const ready=new Promise(resolve=>release=resolve),client={auth:{getSession:async()=>({data:{session:{}}}),getUser:async()=>{checks++;await ready;return {data:{user:{id:'first'}}};}}};
 const first=resolveUser(client),second=resolveUser(client);release();assert.equal((await first).id,'first');assert.equal((await second).id,'first');assert.equal(checks,1);
 client.auth.getUser=async()=>({data:{user:{id:'changed'}}});assert.equal((await resolveUser(client)).id,'changed');
});
test('a failed verification never resolves as a guest',async()=>{
  assert.equal(await resolveUser({auth:{getSession:async()=>({data:{session:null}})}}),null);
  await assert.rejects(resolveUser({auth:{getSession:async()=>({data:{session:{}}}),getUser:async()=>({error:true})}}));
});
test('profile values exclude roles and verification; photos reject SVG and oversized content',()=>{
  const values=profileValues(new Map([['artist_name',' Artan '],['role','admin']]));assert.equal(values.artist_name,'Artan');assert.equal(values.role,undefined);
  assert.equal(profileValues(new Map([['phone','+1 (202) 555-0123'],['phone_verified',true]])).contact_phone,undefined);
  assert.equal(privatePhone('+1 (202) 555-0123'),'+12025550123');
  assert.equal(values.phone_verified,undefined);
  assert.throws(()=>privatePhone('not a phone'));
  assert.throws(()=>profileValues(new Map([['website','javascript:alert(1)']])));
  assert.equal(validPhoto({type:'image/svg+xml',size:100}),false);assert.equal(validPhoto({type:'image/png',size:3*1024*1024}),false);
});
test('public sitemap excludes workspace routes and profile HTML contains no financial records',async()=>{
  const sitemap=await readFile('sitemap.xml','utf8');assert.match(sitemap,/studio.artanrecords.com\//);assert.doesNotMatch(sitemap,/\/profile\/|\/royalties\/|\/payouts\/|\/agreements\//);
  const html=await readFile('profile/index.html','utf8');assert.match(html,/noindex,follow/);assert.match(html,/data-profile-form hidden/);
  assert.equal((await readFile('index.html','utf8')).match(/class="label-wordmark"/g),null);
});
test('private data policies never grant client financial or contract writes',async()=>{
  const sql=await readFile('supabase/migrations/202610180001_studio_accounts.sql','utf8');
  for(const table of ['studio_profiles','studio_memberships','studio_submissions','studio_contracts'])assert.ok(sql.includes(`alter table public.${table} enable row level security`));
  assert.doesNotMatch(sql,/grant (?:all|insert|update|delete).*studio_contracts/i);assert.match(sql,/'studio-avatars','studio-avatars',false/);
});
test('platform header keeps Studio identity and search without promotional chrome',async()=>{
  const home=await readFile('index.html','utf8'),search=await readFile('search/index.html','utf8');
  const main=home.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1],header=home.match(/<header\b[^>]*>([\s\S]*?)<\/header>/)[1];
  assert.doesNotMatch(main,/type="search"|class="studio-tools"|data-account-view/);
  assert.match(header,/studio-brand-label">Studio/);assert.match(header,/data-studio-search-open/);
  assert.doesNotMatch(header,/data-studio-account-open|studio-header-mobile|label-header-logo|label-header-actions|label-home-actions/);
  assert.match(search,/<dialog id="store-search-dialog"/);assert.match(home,/<dialog id="account-dialog"/);
  assert.match(search,/data-search-close aria-label="Close search"/);
  assert.match(search,/class="dialog-close global-close-button"/);
});
test('workspace menu is responsive and separate from label resources',async()=>{
  const {renderMenu}=await import('../app/platform-render.mjs');
  const html=renderMenu({e:String});
  assert.match(html,/class="studio-menu-workspace"/);
  assert.match(html,/href="\/help\/"/);
  const css=await readFile('app/platform.css','utf8');
  assert.match(css,/@media\(max-width:1024px\).*studio-platform-rail \{ display:none/s);
  assert.match(css,/studio-menu-workspace \{ display:contents/);
  assert.match(css,/justify-content:flex-start; text-align:start/);
});
test('Studio uses the Store search ranking and configured categories',async()=>{
  const {searchStore}=await import('../app/shared/search.js');
  const index=JSON.parse(await readFile('search-index.json','utf8'));
  assert.equal(searchStore(index,'royalties')[0].path,'/royalties/');
  assert.ok(searchStore(index,'account',{category:'account'}).every(item=>item.category==='account'));
  assert.deepEqual(searchStore(index,''),[]);
});
test('billing addresses have owner-only policies and client field limits',async()=>{
  const sql=await readFile('supabase/migrations/202610180002_studio_billing.sql','utf8');
  assert.match(sql,/enable row level security/);assert.match(sql,/revoke all.*anon,authenticated/);assert.match(sql,/with check\(account_id=\(select auth.uid\(\)\)\)/);
  const config=JSON.parse(await readFile('content/account.json','utf8'));assert.ok(config.billingFields.every(field=>field.autocomplete.startsWith('billing ')&&field.max<=200));
});
test('platform navigation resolves every configured destination and keeps private workspace routes noindex',async()=>{
  const platform=JSON.parse(await readFile('content/platform.json','utf8')),site=JSON.parse(await readFile('content/site.json','utf8'));
  for(const item of platform.groups.flatMap(group=>group.items))assert.ok(site.pages.some(page=>page.path===new URL(item.path,'https://studio.artanrecords.com').pathname));
  const settings=await readFile('settings/index.html','utf8');assert.match(settings,/data-platform-layout/);assert.match(settings,/data-theme-option="dark"/);assert.match(settings,/noindex,follow/);
  for(const page of ['analytics','royalties','statements','payouts','profile'])assert.match(await readFile(page+'/index.html','utf8'),/noindex,follow/);
});
test('public platform metadata identifies the app without inventing reviews or financial results',async()=>{
  const html=await readFile('index.html','utf8'),manifest=JSON.parse(await readFile('manifest.webmanifest','utf8'));
  assert.match(html,/"@type":"SoftwareApplication"/);assert.match(html,/content="index,follow"/);assert.match(html,/rel="manifest"/);
  assert.doesNotMatch(html,/aggregateRating|ratingValue/);assert.equal(manifest.display,'standalone');assert.equal(manifest.start_url,'/');
  assert.match(html,/<title>Artanrecords Studio<\/title>/);
  assert.doesNotMatch(html,/Artan\s+Records/);
});
test('prepared partnership terms are agreement-owned and never client-writable',async()=>{
  const sql=await readFile('supabase/migrations/202610190001_studio_partnerships.sql','utf8');
  assert.match(sql,/references public.studio_contracts\(id\)/);
  assert.match(sql,/artist_share_bps \+ artanrecords_share_bps = 10000/);
  assert.match(sql,/unique \(agreement_id,version\)/);
  assert.match(sql,/enable row level security/);
  assert.match(sql,/revoke all on public.studio_partnerships from anon, authenticated/);
  assert.match(sql,/c.account_id=\(select auth.uid\(\)\)/);
  assert.doesNotMatch(sql,/grant (?:insert|update|delete|all)/i);
});
test('referrals and Stripe foundations remain inactive and cannot create client credits',async()=>{
  const programmes=JSON.parse(await readFile('content/programmes.json','utf8'));
  for(const name of ['referrals','payments','royaltyWithdrawals'])assert.equal(programmes[name].enabled,false);
  assert.equal(programmes.referrals.awardAmount,null);
  assert.equal(programmes.referrals.cashRedemptionEnabled,false);
  const sql=await readFile('supabase/migrations/202610190002_studio_referral_foundation.sql','utf8');
  assert.equal((sql.match(/enable row level security/g)||[]).length,2);
  assert.match(sql,/idempotency_key text not null unique/);
  assert.doesNotMatch(sql,/grant (?:insert|update|delete|all)/i);
});
test('appearance respects consent expiry and preserves both saved modes',async()=>{
  const {restoreAppearance,saveAppearance}=await import('../app/appearance.js');
  const config={choiceKey:'choice',themeKey:'theme'},values=new Map();
  const storage={getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)};
  values.set('choice',JSON.stringify({choice:'allow',expires:Date.now()+60000}));
  for(const theme of ['dark','light']){saveAppearance(storage,config,theme);assert.equal(restoreAppearance(storage,config),theme);}
  values.set('choice',JSON.stringify({choice:'skip',expires:Date.now()+60000}));
  assert.equal(restoreAppearance(storage,config),null);
  saveAppearance(storage,config,'dark');assert.equal(values.get('theme'),'light');
  values.set('choice',JSON.stringify({choice:'allow',expires:1}));assert.equal(restoreAppearance(storage,config),null);
});
test('settings use labelled selection panels without dropdowns and the primary menu excludes legal notices',async()=>{
  const platform=JSON.parse(await readFile('content/platform.json','utf8'));
  assert.ok(platform.menu.every(item=>!['/privacy/','/terms/'].includes(item.path)));
  const html=await readFile('settings/index.html','utf8');
  assert.equal((html.match(/data-settings-tab=/g)||[]).length,platform.settings.length);
  assert.equal((html.match(/data-settings-panel=/g)||[]).length,platform.settings.length);
  assert.equal((html.match(/data-domain-tab=/g)||[]).length,2);
  assert.equal((html.match(/data-domain-panel=/g)||[]).length,2);
  assert.match(html,/class="studio-settings-surface surface studio-surface"/);
  const navigation=html.match(/class="studio-settings-navigation"[\s\S]*?<\/div>/)?.[0];
  assert.equal((navigation?.match(/class="studio-icon"/g)||[]).length,platform.settings.length);
  for(const item of platform.settings){assert.ok(html.includes(`aria-controls="settings-${item.id}"`));assert.ok(html.includes(`aria-labelledby="settings-tab-${item.id}"`));}
  assert.match(html,/data-settings-tab="subscription" hidden/);
  assert.match(html,/data-settings-panel="subscription"[^>]*hidden/);
  assert.equal(platform.settings.find(item=>item.id==='subscription').visible,false);
  assert.doesNotMatch(html,/<details class="studio-settings-group"|<p class="eyebrow">Artanrecords Studio/);
  assert.match(html,/appearance.js\?v=/);
});
test('platform storage uses session continuity without silently granting persistent consent',async()=>{
  const {installPreferenceStorage}=await import('../app/appearance.js');
  const fake=()=>{const values=new Map();return {getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};};
  const original={window:globalThis.window,localStorage:globalThis.localStorage,sessionStorage:globalThis.sessionStorage};
  try{
    globalThis.window={};globalThis.localStorage=fake();globalThis.sessionStorage=fake();
    const storage=installPreferenceStorage();storage.setItem('rail','closed');
    assert.equal(localStorage.getItem('rail'),null);assert.equal(storage.getItem('rail'),'closed');
    localStorage.setItem('neuroartan.cookieConsent',JSON.stringify({state:'customized',preferences:{'experience-preferences':true}}));
    storage.setItem('rail','closed');assert.equal(localStorage.getItem('rail'),'closed');
    storage.removeItem('rail');assert.equal(localStorage.getItem('rail'),null);assert.equal(sessionStorage.getItem('rail'),null);
  }finally{Object.assign(globalThis,original);}
});
test('cookie publication and platform controls use verified shared sources',async()=>{
  const {execFileSync}=await import('node:child_process');execFileSync(process.execPath,['tools/sync-platform.mjs']);
  const html=await readFile('settings/index.html','utf8');assert.match(html,/<template data-studio-workspace>/);assert.match(html,/data-cookie-consent="root"/);assert.match(html,/data-cookie-consent-toggle="experience"/);assert.match(html,/platform-menue-settings-appearance.svg/);
  const consent=await readFile('app/preferences.js','utf8');assert.match(consent,/overlays\/cookie\/cookie-consent.js/);const settings=JSON.parse(await readFile('content/account.json','utf8'));assert.ok(settings.preferences.unavailableCategories.includes('analytics-performance'));
  const notice=await readFile('cookies/index.html','utf8');assert.match(notice,/2026-10-19/);assert.match(notice,/session storage/);
  const royalties=await readFile('royalties/index.html','utf8');assert.doesNotMatch(royalties,/Read the financial context|Read the guidance|Accepted standard releases/);
});
test('Studio workspace omits the footer and public notices retain a single website owner',async()=>{
  const html=await readFile('index.html','utf8');assert.doesNotMatch(html,/<footer class="studio-footer">/);
  const publication=JSON.parse(await readFile('assets/data/studio-legal.json','utf8'));const site=JSON.parse(await readFile('content/site.json','utf8'));
  for(const notice of publication.notices){assert.equal(site.pages.find(page=>page.path===notice.legacyPath).sections.length,0);assert.ok(notice.path.startsWith('/studio-'));}
  const preferences=await readFile('app/preferences.js','utf8');assert.doesNotMatch(preferences,/information-links|append\(settings\)/);
});
test('overview distinguishes active private profiles from inactive artist operations',async()=>{
  const platform=JSON.parse(await readFile('content/platform.json','utf8'));
  const cards=platform.overview.actions.map(item=>item.detail).join(' ');
  assert.match(cards,/label review/);assert.match(cards,/Review and sign your agreements/);
  assert.doesNotMatch(cards,/Plans and partnerships|\/month|\/year/);
  const account=JSON.parse(await readFile('content/account.json','utf8'));
  assert.equal(account.workspace.submissions,false);assert.equal(account.workspace.contracts,false);assert.equal(account.payments.enabled,false);
});
test('scroll containers do not own column borders and registered close artwork is preserved',async()=>{
  const html=await readFile('settings/index.html','utf8');assert.match(html,/studio-platform-rail-scroll/);assert.match(html,/studio-settings-navigation-items/);
  const css=await readFile('app/platform.css','utf8');assert.match(css,/\.studio-platform-rail \{[^}]*border-inline-end/);const settingsCss=await readFile('app/settings-layout.css','utf8');assert.match(settingsCss,/\.studio-settings-navigation \{[^}]*border-inline-end/);
  const primitive=await readFile('app/shared/close-button.js','utf8');assert.match(primitive,/if \(!hasGlobalLineSystem\)/);
  const chrome=await readFile('app/chrome.js','utf8');assert.ok(chrome.indexOf("classList.toggle('is-arriving',animate)")<chrome.indexOf('openDialog(search)'));
});
