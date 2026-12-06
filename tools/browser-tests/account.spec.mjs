import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';

const id='92000000-0000-0000-0000-000000000001';
const user={id,aud:'authenticated',role:'authenticated',email:'artist@example.test',email_confirmed_at:'2026-10-20T00:00:00Z',created_at:'2026-10-20T00:00:00Z',app_metadata:{provider:'email'},user_metadata:{full_name:'Test artist'}};
const access=[{alg:'HS256',typ:'JWT'},{sub:id,role:'authenticated',aud:'authenticated',exp:Math.floor(Date.now()/1000)+3600},'test-signature'].map(value=>Buffer.from(typeof value==='string'?value:JSON.stringify(value)).toString('base64url')).join('.');
const session={access_token:access,refresh_token:'test-refresh-not-a-real-credential',token_type:'bearer',expires_in:3600,user};
for(const path of ['/account/manage/','/settings/','/editor/','/shares/','/gallery/','/'])test(`signed-out workspace route ${path} shows sign-in without mounting tools or requesting private records`,async({page})=>{
 const requests=await mockBackend(page);
  await page.goto(path);await expect(page).toHaveURL(/\/account\/\?mode=login$/);
  await expect(page.locator('#account-title')).toHaveText('Sign in');
  await expect(page.locator('[data-auth-action=signup]')).toBeHidden();await expect(page.getByRole('button',{name:'Continue with Google',exact:true})).toBeHidden();
  await expect(page.locator('[data-auth-form]')).toBeVisible();
  await expect(page.locator('[data-platform-layout],[data-settings-tab],[data-artist-editor]')).toHaveCount(0);
  await expect(page.locator('[data-menu-toggle]')).toBeHidden();
 expect(requests.some(request=>request.path.startsWith('/rest/v1/'))).toBe(false);
});
test('first-visit consent persists an explicit choice and cannot be dismissed as consent',async({page})=>{
 await page.goto('/account/');const consent=page.locator('[data-cookie-consent="root"]');await expect(consent).toHaveAttribute('aria-hidden','false');
 await page.keyboard.press('Escape');await expect(consent).toHaveAttribute('aria-hidden','true');await page.reload();await expect(consent).toHaveAttribute('aria-hidden','false');
 await consent.getByRole('button',{name:'Allow all',exact:true}).click();await expect(consent).toHaveAttribute('aria-hidden','true');
 await page.reload();await expect(page.locator('#account-dialog')).toBeVisible();await expect(consent).toHaveAttribute('aria-hidden','true');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('neuroartan.cookieConsent')).preferences['experience-preferences'])).toBe(true);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('neuroartan.cookieConsent')).preferences['analytics-performance'])).toBe(false);
});
test('Help Center searches topics and keeps contact available',async({page})=>{
 await mockBackend(page);await signInFixture(page);await page.goto('/help/');
 await expect(page.locator('html')).not.toHaveAttribute('data-page-loading');
 await expect(page.getByRole('heading',{name:'Help Center',exact:true})).toBeVisible();
 await expect(page.locator('[data-help-topic]')).toHaveCount(5);
 const helpSearch=page.getByRole('searchbox',{name:'Search help',exact:true});
 await helpSearch.fill('artwork');
 await expect(page.locator('[data-help-link]:visible')).toHaveCount(1);
 await expect(page.locator('[data-help-link]:visible strong')).toHaveText('Artwork requirements');
 await helpSearch.fill('When will I get paid?');
 await expect(page.locator('[data-help-matches] strong')).toHaveText('Payment requirements');
 await expect(page.locator('[data-help-matches] a')).toHaveAttribute('href','https://docs.artanrecords.com/payments/');
 await expect(page.locator('.studio-help-contact a')).toHaveClass(/ui-button--primary/);
 for(const theme of ['light','dark']){
  await page.evaluate(theme=>window.NeuroartanTheme.applyThemeState({theme}),theme);
  const action=page.locator('.studio-help-contact a');
  expect(await action.locator('.studio-icon--mask').evaluate(node=>getComputedStyle(node).backgroundColor)).toBe(await action.evaluate(node=>getComputedStyle(node).color));
 }
 await page.locator('[data-help-center]').getByRole('button',{name:'Clear search',exact:true}).click();
 await expect(page.locator('[data-help-topic]:visible')).toHaveCount(5);
 await helpSearch.fill('no-such-topic');
 await expect(page.locator('[data-help-center] [role=status]')).toContainText('No matching topics');
 await expect(page.locator('main a[href="https://artanrecords.com/contact/"]')).toBeVisible();
 await page.locator('[data-help-center]').getByRole('button',{name:'Clear search',exact:true}).click();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:test.info().outputPath('help-center.png')});
});
test('Account is standalone and Help Center is last without a workspace footer',async({page})=>{
 await mockBackend(page);await signInFixture(page);await page.goto('/help/');
 await expect(page.locator('html')).not.toHaveAttribute('data-page-loading');
 await expect(page.getByRole('heading',{name:'Help Center',exact:true})).toBeVisible();
 await expect(page.locator('.studio-footer')).toHaveCount(0);
 await expect(page.locator('main a[href="https://artanrecords.com/contact/"]')).toBeVisible();
 const links=page.locator('#studio-workspace-navigation a');
 expect((await links.allTextContents()).slice(-4)).toEqual(['Artist profile','Account','Settings','Help Center']);
 await page.goto('/settings/#security');
 await expect(page).toHaveURL(/\/account\/manage\/$/);
 await expect(page.locator('[data-account-page]')).toBeVisible();
 await expect(page.getByRole('heading',{name:'Account',exact:true,level:1})).toBeVisible();
 await expect(page.locator('.studio-settings-navigation')).toHaveCount(0);
 await expect(page.locator('#studio-workspace-navigation a[aria-current=page]')).toHaveAttribute('href','/account/manage/');
 await expect(page.locator('#studio-workspace-navigation a[href="/account/manage/"] img')).toHaveAttribute('src','/app/icons/account.svg');
 await expect(page.locator('#studio-workspace-navigation a[href="/profile/"] img')).toHaveAttribute('data-artwork-status','pending');
 if(page.viewportSize().width>1024){const sizes=await page.locator('#studio-workspace-navigation .studio-icon').evaluateAll(icons=>icons.map(icon=>{const box=icon.getBoundingClientRect();return [box.width,box.height];}));expect(sizes.every(size=>Math.abs(size[0]-sizes[0][0])<1&&Math.abs(size[1]-sizes[0][1])<1)).toBe(true);}
 await page.screenshot({path:test.info().outputPath('standalone-account.png')});
 await page.goto('/settings/');
 await expect(page.locator('[data-settings-tab=security],[data-account-page]')).toHaveCount(0);
});
test('subscription billing stays hidden even through a direct settings link',async({page})=>{
 await mockBackend(page);await signInFixture(page);await page.goto('/settings/#subscription');
 await expect(page.locator('[data-settings-tab=subscription]')).toBeHidden();
 await expect(page.locator('[data-settings-panel=subscription]')).toBeHidden();
 await expect(page.locator('[data-settings-panel=appearance]')).toBeVisible();
 await expect(page.locator('html')).not.toHaveAttribute('data-page-loading');
 await page.locator('[data-settings-tab=appearance]').focus();
 await page.keyboard.press('End');
 await expect(page.locator('[data-settings-tab=connections]')).toBeFocused();
});
test('Privacy uses category switches and the Settings divider spans its surface',async({page})=>{
 await mockBackend(page);await signInFixture(page);await page.goto('/settings/#privacy');
 await expect(page.locator('[data-settings-panel=privacy]')).toBeVisible();
 if(page.viewportSize().width>1024){const surface=await page.locator('.studio-settings-surface').boundingBox(),rail=await page.locator('.studio-settings-navigation').boundingBox();expect(Math.abs(surface.y+surface.height-rail.y-rail.height)).toBeLessThanOrEqual(1);}
 await page.getByRole('button',{name:'Cookies & preferences',exact:true}).click();const consent=page.locator('[data-cookie-consent="root"]');await expect(consent).toHaveAttribute('aria-hidden','false');await expect(consent.getByRole('switch',{name:'Toggle analytics cookies',exact:true})).toBeDisabled();
 await consent.getByRole('button',{name:'Expand experience cookie details',exact:true}).click();const preference=consent.getByRole('switch',{name:'Toggle preference memory cookies',exact:true});await expect(preference).toBeVisible();if(await preference.getAttribute('aria-checked')==='false')await preference.click();await consent.getByRole('button',{name:'Save preferences',exact:true}).click();await expect(consent).toHaveAttribute('aria-hidden','true');
 await page.getByRole('button',{name:'Cookies & preferences',exact:true}).click();await consent.getByRole('button',{name:'Expand experience cookie details',exact:true}).click();await expect(preference).toHaveAttribute('aria-checked','true');
});
test('withdrawn Studio access never mounts artist tools or loads private drafts',async({page})=>{
 const requests=await mockBackend(page);await signInFixture(page);
 await page.route('**/rpc/studio_workspace_access',route=>route.fulfill({json:false}));
 requests.length=0;
 await page.goto('/gallery/');
 await expect(page.getByRole('heading',{name:'Studio access withdrawn',exact:true})).toBeVisible();
 await expect(page.locator('[data-workspace-account]')).toContainText(id);await expect(page.getByRole('button',{name:'Use another account',exact:true})).toBeVisible();
 await expect(page.locator('[data-artist-portfolio]')).toHaveCount(0);
 await expect(page.locator('.studio-platform')).toHaveCount(0);
 expect(requests.some(request=>/studio_profiles|studio_artist_portfolio|studio_release_drafts/.test(request.path))).toBe(false);
});
test('Account requests use the global tokenized close control',async({page})=>{
 await mockBackend(page);
 await page.route('**/rest/v1/studio_account_change_requests*',route=>route.fulfill({json:[]}));
 await signInFixture(page);await page.goto('/settings/#security');
 await page.getByRole('button',{name:'Request account deletion',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Request account deletion',exact:true}),close=dialog.getByRole('button',{name:'Close request',exact:true});
 await expect(close.locator('.global-close-button__line')).toHaveCount(2);
 await expect(close.locator('img')).toHaveCount(0);
 await expect(close).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
 const size=await close.evaluate(el=>{const probe=document.createElement('div');probe.style.width=getComputedStyle(el).getPropertyValue('--global-close-button-size');document.body.append(probe);const token=probe.getBoundingClientRect().width;probe.remove();return {width:el.getBoundingClientRect().width,token};});
 expect(size.width).toBeCloseTo(size.token,0);
 await close.click();await expect(dialog).toBeHidden();
 await expect(page.getByRole('button',{name:'Request account deletion',exact:true})).toBeFocused();
});
test('Account security submits a deletion request without erasing or signing anything',async({page})=>{
 const requests=await mockBackend(page);let rows=[],submitted;
 await page.route('**/rest/v1/studio_account_change_requests*',route=>route.fulfill({json:rows}));
 await page.route('**/rpc/studio_request_account_change',route=>{submitted=route.request().postDataJSON();rows=[{id:'request-reference',kind:submitted.request_kind,status:'submitted',review_note:'',created_at:'2026-11-03T12:00:00Z'}];return route.fulfill({json:'request-reference'});});
 await signInFixture(page);await page.goto('/settings/#security');const root=page.locator('[data-account-requests]'),form=root.locator('form');await expect(root).toBeHidden();await page.getByRole('button',{name:'Request account deletion',exact:true}).click();await expect(root).toBeVisible();const bounds=await root.boundingBox();expect(bounds.width).toBe(page.viewportSize().width);expect(bounds.height).toBe(page.viewportSize().height);await expect(form).toBeVisible();await expect(page.locator('html')).not.toHaveAttribute('data-page-loading');await form.getByLabel('Reason for your request',{exact:true}).fill('Please review my Studio data deletion request.');await form.getByRole('checkbox').check();await form.getByRole('button',{name:'Submit request',exact:true}).click();await expect(root.getByText('request-reference',{exact:true})).toBeVisible();expect(submitted).toMatchObject({request_kind:'studio_deletion',confirmed:true});await root.getByRole('button',{name:'Close request',exact:true}).click();await expect(root).toBeHidden();await page.reload();await page.getByRole('button',{name:'Request account deletion',exact:true}).click();await expect(root.getByText('request-reference',{exact:true})).toBeVisible();await page.keyboard.press('Escape');await expect(root).toBeHidden();expect(requests.some(request=>request.method==='DELETE')).toBe(false);
});
test('named themes survive sign-out and keep authentication fields and destructive icons consistent',async({page})=>{
 test.setTimeout(90000);
 await mockBackend(page);await signInFixture(page);
 for(const label of ['Silver','Gold','Platinum']){
  await page.goto('/settings/#appearance');await page.getByRole('button',{name:label,exact:true}).click();
  await page.goto('/profile/');await expect(page.locator('html')).toHaveAttribute('data-partnership-theme',label.toLowerCase());await expect(page.locator('[data-profile-form]')).toBeVisible();await expect(page.locator('html')).not.toHaveAttribute('data-page-loading');const fill=await page.locator('[data-profile-form] [name=display_name]').evaluate(el=>getComputedStyle(el).backgroundColor);
  await page.goto('/settings/#security');const signout=page.locator('[data-account-page] [data-signout]');
  await expect(signout).toHaveCSS('color','rgb(255, 85, 85)');await expect(signout.locator('.studio-signout-icon')).toHaveCSS('background-color','rgb(255, 85, 85)');await expect(signout.locator('.studio-signout-icon')).toHaveCSS('filter','none');await signout.click();
  await expect(page).toHaveURL(/\/account\/$/);await expect(page.locator('#account-dialog')).toBeVisible();await expect(page.locator('html')).toHaveAttribute('data-partnership-theme',label.toLowerCase());
  await expect(page.locator('[data-auth-form] [name=email]')).toHaveCSS('background-color',fill);await expect(page.locator('[data-auth-form] [name=password]')).toHaveCSS('background-color',fill);
  await expect(page.locator('[data-auth-action=signup]')).toBeHidden();await expect(page.locator('[data-auth-form] [name=password]')).toHaveCSS('background-color',fill);await signInFixture(page);
 }
});
for(const tier of ['silver','gold','platinum'])test('activated '+tier+' agreement restores its default theme from account preferences',async({page})=>{
 await mockBackend(page);await signInFixture(page);
 await page.route('**/rest/v1/studio_user_preferences*',route=>route.fulfill({json:{appearance:{partnershipTheme:tier,theme:{theme:'custom',tokens:{}},toggles:{}}}}));
 await page.goto('/profile/');await expect(page.locator('html')).toHaveAttribute('data-partnership-theme',tier);await expect(page.locator('html')).toHaveAttribute('data-theme-effective',tier==='silver'?'light':'dark');
});
test('Platinum restores button-matched fields and uniform hairlines from stale saved tokens',async({page})=>{
 await mockBackend(page);await signInFixture(page);
 await page.route('**/rest/v1/studio_user_preferences*',route=>route.fulfill({json:{appearance:{partnershipTheme:'platinum',theme:{theme:'custom',effective:'dark',tokens:{accent:'#917c6f',accentHover:'#917c6f',background:'#100c08',surface:'#917c6f',border:'#917c6f',text:'#ffffff'}},toggles:{}}}}));
 await page.goto('/settings/#addresses');await expect(page.locator('html')).toHaveAttribute('data-partnership-theme','platinum');
 await expect(page.locator('html')).toHaveCSS('--control-border','#252525');
 await page.locator('.studio-billing summary').click();
 const fields=page.locator('.studio-billing .ui-field');await expect(fields.first()).toBeVisible();
 const buttonFill=await page.locator('.studio-billing .ui-button').first().evaluate(el=>getComputedStyle(el).backgroundColor);
 for(const field of await fields.all()){await expect(field).toHaveCSS('border-top-color','rgb(37, 37, 37)');await expect(field).toHaveCSS('background-color',buttonFill);}
 const lines=page.locator('.studio-header-frame,.studio-footer,.studio-partnership-themes');
 for(const line of await lines.all()){
  const border=await line.evaluate(el=>{const css=getComputedStyle(el);return ['Top','Right','Bottom','Left'].filter(side=>css['border'+side+'Style']!=='none'&&parseFloat(css['border'+side+'Width'])>0).map(side=>({width:css['border'+side+'Width'],color:css['border'+side+'Color']}));});
  const expectedWidth=await page.evaluate(()=>{const probe=document.createElement('div');probe.style.borderTop='var(--border-width-hairline) solid';document.body.append(probe);const width=getComputedStyle(probe).borderTopWidth;probe.remove();return width;});
  for(const edge of border){expect(edge.width).toBe(expectedWidth);expect(edge.color).toBe('rgb(37, 37, 37)');}
 }
});
test('founder-sponsored artist access is not shown as a partnership or paid subscription',async({page})=>{
 await mockBackend(page);const dialog=await openAccount(page);await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();await expect(page.locator('[data-profile-form]')).toBeVisible();
 await page.route('**/rest/v1/studio_artist_applications*',route=>route.fulfill({json:{status:'pending',requested_tier:'silver'}}));await page.route('**/rpc/studio_subscription_status',route=>route.fulfill({json:{plan:'studio-pro',status:'active',entitled:true,period_ends_at:'2099-01-01T00:00:00Z',entitlement_source:'FOUNDER_SPONSORED'}}));
 await page.goto('/');await expect(page.locator('[data-overview-tier]')).toHaveText('Under review');await expect(page.locator('[data-overview-access]')).toHaveText('Studio Pro active');await expect(page.locator('[data-overview-entitlement]')).toHaveCount(0);await page.goto('/settings/#subscription');await expect(page.locator('[data-subscription-status]')).toHaveText('Studio Pro · Founder-sponsored access');
});
test('overview shows approved tier separately from active software access',async({page})=>{
 await mockBackend(page);const dialog=await openAccount(page);await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();await expect(page.locator('[data-profile-form]')).toBeVisible();
 await page.route('**/rest/v1/studio_artist_applications*',route=>route.fulfill({json:{status:'approved',approved_tier:'gold',requested_tier:'gold'}}));
 await page.goto('/');await page.getByRole('tab',{name:'Access',exact:true}).click();await expect(page.locator('[data-overview-tier]')).toHaveText('Gold');await expect(page.locator('[data-overview-access]')).toHaveText('Studio Pro included');await expect(page.locator('[data-overview-entitlement]')).toHaveCount(0);await expect(page.locator('[data-partnership-icon=gold]')).toBeVisible();await expect(page.locator('[data-studio-overview]')).not.toContainText('Plans and partnerships');await expect(page.locator('[data-studio-overview]')).not.toContainText('/month');expect(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth)).toBe(true);
});
for(const [tier,plan,label] of [['silver','studio','Studio'],['gold','studio-pro','Studio Pro'],['platinum','studio-pro','Studio Pro']])test('active '+tier+' agreement determines overview without a legacy application',async({page})=>{
 await mockBackend(page);await signInFixture(page);
 await page.route('**/rest/v1/studio_artist_applications*',route=>route.fulfill({json:null}));
 await page.route('**/rest/v1/studio_included_access*',route=>route.fulfill({json:[{partnership_tier:tier,signed_at:'2026-01-01T00:00:00Z',verified_at:'2026-01-02T00:00:00Z',starts_at:'2026-01-02T00:00:00Z',ends_at:'2099-01-01T00:00:00Z',revoked_at:null}]}));
 await page.route('**/rpc/studio_subscription_status',route=>route.fulfill({json:{plan,status:'active',entitled:true,period_ends_at:'2099-01-01T00:00:00Z',entitlement_source:'PARTNERSHIP_INCLUDED'}}));
 await page.goto('/');await page.getByRole('tab',{name:'Access',exact:true}).click();await expect(page.locator('[data-overview-tier]')).toHaveText(tier[0].toUpperCase()+tier.slice(1));await expect(page.locator('[data-overview-partnership]')).toHaveCount(0);await expect(page.locator('[data-overview-access]')).toHaveText(label+' active');await expect(page.locator('[data-overview-entitlement]')).toHaveCount(0);await expect(page.locator('[data-partnership-icon='+tier+']')).toBeVisible();await expect(page.locator('.studio-page-header p')).toHaveCount(0);
});
test('connectors color verified catalogue services without activating reporting and themes sync privately',async({page})=>{
 await mockBackend(page);const dialog=await openAccount(page);await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();await expect(page.locator('[data-profile-form]')).toBeVisible();
 await page.route('**/functions/v1/artist-discovery',route=>route.fulfill({json:{artists:[],unavailable:[]}}));let saved;
 await page.route('**/rest/v1/studio_user_preferences*',route=>{if(route.request().method()==='GET')return route.fulfill({json:null});saved=route.request().postDataJSON();return route.fulfill({status:201,json:null});});
 await page.goto('/settings/#connections');await expect(page.locator('[data-service=account]')).toHaveAttribute('data-connected','true');await page.getByRole('button',{name:'Check catalogue services',exact:true}).click();
 for(const service of ['spotify','apple']){const row=page.locator(`[data-service=${service}]`);await expect(row).toHaveAttribute('data-connected','true');const color=await row.locator('[data-service-status]').evaluate(el=>getComputedStyle(el).color);await expect(row.locator('.studio-connection-icon')).toHaveCSS('background-color',color);expect(await row.locator('[data-service-status]').evaluate(el=>getComputedStyle(el,'::before').backgroundColor)).not.toBe(color);}
 for(const service of ['musickit','reports','payments','signatures'])await expect(page.locator(`[data-service=${service}]`)).toHaveAttribute('data-connected','false');
 await page.goto('/settings/#appearance');await page.getByRole('button',{name:'Gold',exact:true}).click();await expect(page.locator('html')).toHaveAttribute('data-partnership-theme','gold');await expect.poll(()=>saved?.appearance?.partnershipTheme).toBe('gold');
});
test('appearance circles remain visible and complete themes survive account restoration',async({page})=>{
 await mockBackend(page);let saved;
 await page.route('**/rest/v1/studio_user_preferences*',route=>{if(route.request().method()==='GET')return route.fulfill({json:saved?{appearance:saved.appearance}:null});saved=route.request().postDataJSON();return route.fulfill({status:201,json:null});});
 const dialog=await openAccount(page);await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();await expect(page.locator('[data-profile-form]')).toBeVisible();
 await page.goto('/settings/#appearance');await expect(page.getByRole('heading',{name:'Theme',exact:true})).toBeVisible();
 await expect(page.locator('[data-settings-panel=appearance]')).not.toContainText('Partnership-inspired');
 for(const [label,effective] of [['Silver','light'],['Gold','dark'],['Platinum','dark']]){
  await page.getByRole('button',{name:label,exact:true}).click();await expect(page.getByRole('button',{name:label,exact:true})).toHaveAttribute('aria-pressed','true');await expect(page.locator('html')).toHaveAttribute('data-theme-effective',effective);
  await expect.poll(()=>saved?.appearance?.partnershipTheme).toBe(label.toLowerCase());expect(Object.values(saved.appearance.theme.tokens).every(value=>/^#[0-9a-f]{6}$/i.test(value))).toBe(true);
  if(label==='Gold')expect(saved.appearance.theme.tokens.accent).toBe('#917c6f');
 }
 await page.reload();await expect(page.locator('html')).toHaveAttribute('data-partnership-theme','platinum');await expect(page.locator('html')).toHaveAttribute('data-theme-effective','dark');
 const restored=JSON.stringify(saved);await page.mouse.dblclick(page.viewportSize().width-8,120);await page.evaluate(()=>document.dispatchEvent(new CustomEvent('neuroartan:theme-changed')));await page.waitForTimeout(800);expect(JSON.stringify(saved)).toBe(restored);await expect(page.locator('.system-save-confirmation[data-visible=true]')).toHaveCount(0);
 await page.getByRole('button',{name:'Custom colors',exact:true}).click();
 const field=page.getByLabel('Custom background color',{exact:true});await expect(field).toBeVisible();
 const size=await field.evaluate(el=>{const s=getComputedStyle(el);return {width:el.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight),height:el.clientHeight-parseFloat(s.paddingTop)-parseFloat(s.paddingBottom),radius:s.borderRadius};});expect(size.width).toBeGreaterThan(10);expect(size.height).toBeGreaterThan(10);expect(size.radius).toBe('50%');
 await field.fill('#234567');await expect(page.locator('body')).toHaveCSS('background-color','rgb(35, 69, 103)');await expect.poll(()=>saved?.appearance?.theme?.tokens.background).toBe('#234567');await expect(page.locator('.system-save-confirmation')).toHaveCSS('box-shadow','none');
 const toast=await page.locator('.system-save-confirmation').boundingBox(),viewport=page.viewportSize();expect(Math.abs(toast.x+toast.width/2-viewport.width/2)).toBeLessThan(2);expect(toast.y).toBeGreaterThan(viewport.height/2);expect(toast.y+toast.height).toBeLessThan(viewport.height);
 await page.locator('[data-home-platform-theme-palette-select]').selectOption('mono');await expect(page.locator('body')).not.toHaveCSS('background-color','rgb(35, 69, 103)');
});
test('Spotify PKCE sign-in is isolated from Studio login and verifies the listening account',async({page})=>{
 await mockBackend(page);
 await page.route('**/functions/v1/music-connections',route=>route.fulfill({json:{spotify:{clientId:'a'.repeat(32),redirectUri:new URL('/settings/?music-provider=spotify',page.url()).href},storage:'tab-only'}}));
 const dialog=await openAccount(page);await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();await expect(page.locator('[data-profile-form]')).toBeVisible();
 await page.route('https://accounts.spotify.com/authorize**',route=>route.fulfill({contentType:'text/html',body:'Spotify authorization fixture'}));
 await page.goto('/settings/#connections');await page.getByRole('button',{name:'Connect Spotify',exact:true}).click();await page.waitForURL('https://accounts.spotify.com/authorize**');
 const authorization=new URL(page.url());expect(authorization.searchParams.get('code_challenge_method')).toBe('S256');const state=authorization.searchParams.get('state');
 await page.route('https://accounts.spotify.com/api/token',route=>route.fulfill({json:{access_token:'fixture-not-a-real-token',expires_in:3600}}));
 await page.route('https://api.spotify.com/v1/me',route=>route.fulfill({json:{id:'fixture-account',display_name:'Test listener'}}));
 await page.goto(authorization.searchParams.get('redirect_uri')+'&code=fixture-code&state='+state);
 await expect(page.locator('[data-service=spotify-account]')).toHaveAttribute('data-connected','true');await expect(page.locator('[data-music-message=spotify]')).toHaveText('Test listener');await expect(page.locator('[data-music-message=spotify] img')).toHaveAttribute('src','/app/icons/spotify.svg');expect(new URL(page.url()).search).toBe('');
 await page.getByRole('button',{name:'Disconnect',exact:true}).click();await expect(page.locator('[data-service=spotify-account]')).toHaveAttribute('data-connected','false');await expect(page.locator('[data-connect-music=apple]')).toHaveCount(0);
});
test('agreement help uses registered disclosure icons without exposing the obsolete signing demo',async({page})=>{
 await mockBackend(page);await signInFixture(page);await page.goto('/agreements/');
 await page.getByRole('tab',{name:'Help',exact:true}).click();
 await expect(page.locator('[data-signing-preview]')).toHaveCount(0);const summary=page.locator('[data-settings-panel=contract-help] summary');await expect(summary.locator('.studio-icon')).toHaveAttribute('src','/app/icons/chevron-down.svg');await summary.click();await expect(summary.locator('..')).toHaveAttribute('open','');
 for(const tab of await page.locator('.studio-agreements [role=tab]').all())await expect(tab.locator('.studio-icon')).toHaveCount(1);
});
test('agreement headers keep compact controls aligned and previous requests out of the active form',async({page})=>{
 await mockBackend(page);
 await page.route('**/rest/v1/studio_agreement_intake_requests*',route=>route.fulfill({json:[{id,status:'approved',rehearsal:false,current_version_id:id,created_at:'2026-11-02T10:00:00Z'},{id:'previous-request',status:'closed',rehearsal:false,current_version_id:null,created_at:'2026-11-01T10:00:00Z'}]}));
 await page.route('**/rest/v1/studio_agreement_intake_versions*',route=>route.fulfill({json:{details:{recipient_type:'individual',legal_name:'Reviewed Person',artist_name:'Artist'},reply_email:user.email}}));
 await signInFixture(page);await page.goto('/agreements/#contract-details');await expect(page.locator('[data-intake-form]')).toBeVisible();await expect(page.locator('.studio-page-header p')).toHaveCount(0);
 const header=page.locator('[data-agreement-intake] > .studio-agreement-toolbar'),refresh=header.getByRole('button',{name:'Refresh details',exact:true}),more=header.getByRole('button',{name:'More',exact:true});
 await expect(header.locator('h2')).toHaveCount(0);
 await expect(refresh).toHaveText('');await expect(more).toHaveText('');await expect(refresh).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
 const contentBounds=await page.locator('.studio-platform-content > .studio-surface').boundingBox(),formBounds=await page.locator('[data-intake-form]').boundingBox();expect(Math.abs(contentBounds.x-formBounds.x)).toBeLessThan(2);expect(Math.abs(contentBounds.width-formBounds.width)).toBeLessThan(2);
 const positions=await header.evaluate(el=>{const h=el.getBoundingClientRect(),buttons=[...el.querySelectorAll('button')].map(x=>x.getBoundingClientRect());return {centres:buttons.map(x=>Math.abs((x.top+x.bottom-h.top-h.bottom)/2)),right:Math.abs(buttons.at(-1).right-h.right),overflow:document.documentElement.scrollWidth>innerWidth};});expect(positions.centres.every(delta=>delta<2)).toBe(true);expect(positions.right).toBeLessThan(2);expect(positions.overflow).toBe(false);
 await expect(page.locator('[data-intake-status]')).toHaveAttribute('data-intake-state','approved');if(test.info().project.name==='chromium-desktop')await page.screenshot({path:'/tmp/studio-agreement-centered.png'});const history=page.locator('[data-intake-history]');await expect(history).not.toHaveAttribute('open','');await expect(history.locator('[data-intake-list] > div')).toHaveCount(1);await history.locator('summary').click();await expect(history.locator('[data-intake-list]')).toContainText('Request closed');
 await page.getByRole('tab',{name:'Review & sign',exact:true}).click();await expect(page.locator('[data-signing-rehearsal] > .studio-agreement-toolbar')).toBeVisible();await expect(page.locator('[data-signing-rehearsal] > .studio-agreement-toolbar button')).toHaveAttribute('aria-label','Refresh documents');await expect(page.locator('[data-signing-rehearsal] > .studio-agreement-toolbar h2')).toHaveCount(0);
 await page.getByRole('tab',{name:'Help',exact:true}).click();await expect(page.locator('[aria-label="Agreement help"] h2')).toHaveCount(0);await page.screenshot({path:test.info().outputPath('agreement-help-layout.png')});
});
test('workspace content has equal side margins outside the navigation rail',async({page})=>{
 await mockBackend(page);await signInFixture(page);
 for(const path of ['/','/agreements/','/releases/','/projects/','/gallery/','/settings/']){
  await page.goto(path);await expect(page.locator('.studio-platform-content > .studio-surface')).toBeVisible();
  const geometry=await page.locator('.studio-platform-content').evaluate(el=>{const parent=el.getBoundingClientRect(),content=el.querySelector('.studio-surface').getBoundingClientRect();return {left:content.left-parent.left,right:parent.right-content.right,overflow:document.documentElement.scrollWidth>innerWidth};});
  expect(Math.abs(geometry.left-geometry.right)).toBeLessThan(2);expect(geometry.overflow).toBe(false);
 }
});
test('Account displays email and saves a country-coded phone without claiming verification',async({page})=>{
 const requests=await mockBackend(page);await signInFixture(page);await page.goto('/settings/#security');
 const root=page.locator('[data-account-security]');
 await expect(page.locator('html')).not.toHaveAttribute('data-page-loading');
 await expect(root.locator('output[data-security-email]')).toHaveText(user.email);
 await expect(root.locator('input[data-security-email]')).toHaveCount(0);
 const emailSpacing=await root.evaluate(el=>{const email=el.querySelector('[data-security-email]').getBoundingClientRect(),edit=el.querySelector('[data-email-change-open]').getBoundingClientRect();return {gap:edit.left-email.right,vertical:Math.abs(edit.top+edit.height/2-email.top-email.height/2)};});expect(emailSpacing.gap).toBeGreaterThan(0);expect(emailSpacing.gap).toBeLessThan(32);expect(emailSpacing.vertical).toBeLessThan(2);
 await expect(root.getByRole('button',{name:'Save contact number',exact:true})).toBeDisabled();
 await root.getByLabel('Country code',{exact:true}).selectOption('HR');
 await root.getByLabel('Contact phone number',{exact:true}).fill('0911234567');
 await root.getByRole('button',{name:'Save contact number',exact:true}).click();
 await expect(page.getByText('Contact number saved.',{exact:true})).toBeVisible();
 await expect(root.getByRole('button',{name:'Save contact number',exact:true})).toBeDisabled();
 expect(requests.findLast(request=>request.path.endsWith('/studio_profiles')&&request.method==='POST').body).toMatchObject({id,contact_phone:'+385911234567'});
 expect(requests.some(request=>request.path.endsWith('/verify'))).toBe(false);
 await expect(root.locator('[data-security-phone-status]')).toContainText('not available');
 await page.screenshot({path:test.info().outputPath('account-contact.png')});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
test('email changes require verification and preserve the existing address until both codes are accepted',async({page})=>{
 await mockBackend(page);let current={...user},requested,checks=0,releaseCodes;const codesReady=new Promise(resolve=>releaseCodes=resolve);
 await page.route('**/auth/v1/user*',async route=>{if(route.request().method()==='PUT'){requested=route.request().postDataJSON();await codesReady;return route.fulfill({json:{...current,new_email:requested.email}});}return route.fulfill({json:current});});
 await page.route('**/auth/v1/verify',route=>{const payload=route.request().postDataJSON();expect(payload.type).toBe('email_change');checks++;const expected=payload.token==='87654321'?'changed@example.test':user.email;if(payload.token==='00000000'||payload.email!==expected)return route.fulfill({status:403,json:{code:'otp_expired',msg:'Expired or wrong inbox'}});if(payload.token==='12345678')return route.fulfill({json:{msg:'Confirmation accepted',code:'200'}});current={...current,email:requested.email};return route.fulfill({json:{...session,user:current}});});
 await signInFixture(page);await page.goto('/settings/#security');await page.getByRole('button',{name:'Change email',exact:true}).click();const form=page.locator('[data-email-change]');await form.locator('[name=email]').fill('changed@example.test');await form.getByRole('button',{name:'Send verification codes',exact:true}).click();const loading=page.getByRole('status',{name:'Checking email change',exact:true});await expect(loading.locator('.ui-loader-circle')).toBeVisible();const alignment=await loading.evaluate(el=>{const parent=el.getBoundingClientRect(),spinner=el.firstElementChild.getBoundingClientRect();return Math.abs(parent.x+parent.width/2-spinner.x-spinner.width/2);});expect(alignment).toBeLessThan(2);releaseCodes();await expect(page.locator('[data-email-change-status]')).toContainText('current and new inboxes');await expect(page.locator('[data-security-email]')).toHaveText(user.email);
 const digits=form.locator('.ui-verification-code__digits input');for(const code of ['00000000','12345678','87654321']){for(let i=0;i<8;i++)await digits.nth(i).fill(code[i]);await form.getByRole('button',{name:'Verify code',exact:true}).click();if(code==='00000000')await expect(page.locator('[data-email-change-status]')).toContainText('could not be verified');if(code==='12345678'){await expect(page.locator('[data-email-change-status]')).toContainText('other inbox');await expect(page.locator('[data-security-email]')).toHaveText(user.email);}}
 await expect(page.locator('[data-email-change-status]')).toHaveText('Email verified and updated.');await expect(page.locator('[data-security-email]')).toHaveText('changed@example.test');await expect(form).toBeHidden();
 await page.getByRole('button',{name:'Change email',exact:true}).click();await expect(form.locator('[name=inbox] option').first()).toHaveText('changed@example.test');
});
async function mockBackend(page,{releaseCover}={}){
  const requests=[];
  let artistMetadata=null,handle=null,application=null,artistContent=null;const drafts=new Map(),concerts=new Map(),covers=new Map();
  await page.route('https://hahtbepdrjkjluhespbs.supabase.co/**',async route=>{
    const request=route.request(),url=new URL(request.url());
    requests.push({path:url.pathname,query:url.search,body:request.headers()['content-type']?.includes('application/json')?request.postDataJSON():null,method:request.method()});
    let body={},status=200;
    if(url.pathname.endsWith('/user'))body=user;
    else if(url.pathname.endsWith('/token')||url.pathname.endsWith('/verify'))body=session;
    else if(url.pathname.endsWith('/signup'))body={user,session:null};
    else if(url.pathname.endsWith('/recover'))body={};
    else if(url.pathname.endsWith('/logout'))status=204;
    else if(url.pathname.endsWith('/functions/v1/studio-connect')){status=503;body={error:'Payout connection is not configured.'};}
    else if(url.pathname.endsWith('/studio_artist_metadata')){
      if(request.method()==='GET')body=artistMetadata?[{account_id:id,metadata:artistMetadata}]:[];
      else{artistMetadata=request.postDataJSON().metadata;body=null;status=201;}
    }
    else if(url.pathname.endsWith('/studio_release_drafts')){
      if(request.method()==='GET'){const selected=url.searchParams.get('id')?.replace('eq.','');body=selected?{metadata:drafts.get(selected)?.metadata}:[...drafts].map(([id,draft])=>({id,title:draft.title}));}
      else{const selected=url.searchParams.get('id')?.replace('eq.','')||'94000000-0000-0000-0000-000000000001';drafts.set(selected,{...drafts.get(selected),...request.postDataJSON()});body={id:selected};status=201;}
    }
    else if(url.pathname.endsWith('/studio_concerts')){
      if(request.method()==='GET')body=[...concerts.values()];
      else{const selected=url.searchParams.get('id')?.replace('eq.','')||'95000000-0000-0000-0000-000000000001';const data=request.postDataJSON();concerts.set(selected,{status:'draft',...concerts.get(selected),...data,id:selected});body={id:selected};}
    }
    else if(url.pathname.endsWith('/rpc/studio_set_concert_status')){const data=request.postDataJSON();concerts.get(data.concert).status=data.new_status;body=null;}
    else if(url.pathname.endsWith('/studio_artist_handles'))body=handle?[handle]:[];
    else if(url.pathname.endsWith('/studio_artist_applications'))body=application?[application]:[];
    else if(url.pathname.endsWith('/studio_included_access'))body=[];
    else if(url.pathname.endsWith('/rpc/studio_username_check'))body='available';
    else if(url.pathname.endsWith('/rpc/studio_request_username')){handle={requested_username:request.postDataJSON().candidate,approved_username:null,status:'pending',notice:'Your username is awaiting label review.'};body=null;}
    else if(url.pathname.endsWith('/rpc/studio_apply_partnership')){application={requested_tier:request.postDataJSON().tier,approved_tier:null,status:'pending',decision_note:''};body=null;}
    else if(url.pathname.endsWith('/rpc/studio_set_artist_media_visibility'))body=null;
    else if(url.pathname.endsWith('/rpc/studio_save_artist_graphics_v2'))body=null;
    else if(url.pathname.endsWith('/rpc/studio_workspace_access'))body=true;
    else if(url.pathname.endsWith('/rpc/studio_subscription_status'))body={plan:'studio',status:'none',entitled:false};
    else if(url.pathname.endsWith('/studio_artist_content'))body=artistContent?[{content:artistContent}]:[];
    else if(url.pathname.endsWith('/rpc/studio_save_artist_content')){artistContent=request.postDataJSON().value;body=null;}
    else if(url.pathname.includes('/rest/v1/studio_')){body=request.method()==='GET'?[]:null;status=request.method()==='POST'?201:200;}
    else if(/\/storage\/v1\/object\/(authenticated\/)?studio-release-artwork\//.test(url.pathname)){
      const key=url.pathname.split('studio-release-artwork/')[1];
      if(request.method()==='GET'){const image=covers.get(key);return route.fulfill({status:image?200:404,contentType:image?'image/png':'application/json',body:image||'{}'});}
      // WebKit's intercepted multipart body omits file bytes; retain the explicit upload fixture.
      const upload=await new Response(request.postDataBuffer(),{headers:{'content-type':request.headers()['content-type']}}).formData();const file=Buffer.from(await upload.get('').arrayBuffer());covers.set(key,file.length?file:releaseCover);body={Key:key};
    }
    else if(url.pathname.includes('/storage/v1/object/list/'))body=[];
    else if(url.pathname.includes('/storage/v1/object/studio-logos/')){status=request.method()==='GET'?404:200;body=request.method()==='GET'?{message:'Not found'}:{Key:'logo'};}
    else if(url.pathname.endsWith('/functions/v1/music-connections')){status=503;body={error:'Not configured in this fixture'};}
    else if(url.pathname.endsWith('/functions/v1/artist-discovery'))body={artists:[],unavailable:[]};
    else throw Error('Unexpected mocked request: '+url.pathname);
    await route.fulfill({status,contentType:'application/json',body:status===204?undefined:JSON.stringify(body)});
  });
  await page.addInitScript(()=>localStorage.setItem('neuroartan.cookieConsent',JSON.stringify({state:'rejected',preferences:{essential:true,analytics:false,experience:false,'analytics-performance':false,'analytics-usage':false,'experience-preferences':false,'experience-continuity':false},updatedAt:new Date().toISOString()})));
  return requests;
}
async function openAccount(page){
  await page.goto('/account/');
  const dialog=page.locator('#account-dialog');
  await expect(dialog).toBeVisible();
  return dialog;
}
async function signInFixture(page){
 const account=await openAccount(page);await account.locator('[name=email]').fill(user.email);await account.locator('[data-auth-form] [name=password]').fill('Test-password-123');await account.locator('[data-auth-submit]').click();await expect(page.locator('[data-profile-form]')).toBeVisible();
}
test('Home separates recent drafts, shortcuts and access and keeps collapsed rail spacing',async({page})=>{
 await mockBackend(page);await signInFixture(page);await page.goto('/');await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible();await expect(page.getByRole('tab',{name:'Overview',exact:true})).toHaveAttribute('aria-selected','true');await expect(page.locator('.studio-overview-membership')).toBeHidden();await expect(page.locator('[data-home-recent-status]')).toHaveText('No release drafts yet.');
 await page.getByRole('tab',{name:'Shortcuts',exact:true}).click();await expect(page.locator('[data-overview-shortcuts]')).toBeVisible();await expect(page.getByRole('link',{name:'Customize shortcuts',exact:true})).toHaveAttribute('href','/settings/#overview');await page.getByRole('tab',{name:'Access',exact:true}).click();await expect(page.locator('.studio-overview-membership')).toBeVisible();
 if(test.info().project.name.endsWith('desktop')){await page.getByRole('button',{name:'Collapse navigation',exact:true}).click();const gaps=await page.locator('.studio-platform-rail').evaluate(rail=>{const toggle=rail.querySelector('[data-platform-rail-toggle]').getBoundingClientRect(),groups=rail.querySelectorAll('.studio-platform-group'),first=groups[0].querySelector('a').getBoundingClientRect(),last=groups[0].querySelector('a:last-child').getBoundingClientRect(),business=groups[1].querySelector('a').getBoundingClientRect();return {first:first.top-toggle.bottom,groups:business.top-last.bottom};});expect(Math.abs(gaps.first-gaps.groups)).toBeLessThan(1);await expect(page.locator('#studio-workspace-navigation a[href="/"] img')).toHaveAttribute('src','/app/icons/home.svg');}
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);if(test.info().project.name==='chromium-desktop')await page.screenshot({path:'/tmp/studio-home-refined.png'});
});
test('editor uses bounded scrolling and shared top-label icon controls',async({page})=>{
 await mockBackend(page);await signInFixture(page);await page.goto('/editor/');await expect(page.locator('html')).not.toHaveAttribute('data-page-loading');const layout=page.locator('.studio-editor-layout');const sizes=await layout.evaluate(el=>({height:el.getBoundingClientRect().height,viewport:innerHeight,page:document.documentElement.scrollHeight}));expect(sizes.height).toBeLessThanOrEqual(sizes.viewport);expect(sizes.page).toBeLessThan(sizes.viewport*3);
 for(const name of ['Save draft','Publish design']){const button=page.getByRole('button',{name,exact:true});await expect(button).toHaveText('');await expect(button).toHaveAttribute('data-tooltip-position','top');await expect(button).toHaveClass(/ui-hover-tooltip/);await expect(button.locator('img')).toHaveCount(1);}
 const back=page.getByRole('link',{name:'Back to Studio',exact:true});await back.focus();expect(await back.evaluate(el=>getComputedStyle(el,'::after').content)).toBe('"Back to Studio"');expect(await back.evaluate(el=>getComputedStyle(el,'::after').visibility)).toBe('visible');if(test.info().project.name==='chromium-desktop')await page.screenshot({path:'/tmp/studio-editor-refined.png'});
});
test('release preparation starts with a type and validates each visible step',async({page})=>{
 const requests=await mockBackend(page);await signInFixture(page);await page.goto('/releases/#release-drafts');const view=page.locator('[data-release-metadata]'),form=view.locator('form');await expect(form).toBeHidden();await expect(view.locator('[data-release-kind]')).toBeVisible();await view.locator('[data-release-type=EP]').click();await expect(form.locator('[data-track]')).toHaveCount(2);await expect(view.locator('[data-release-flow-title]')).toHaveText('EP');
 await view.locator('[data-release-next]').click();await expect(view.locator('[data-release-step=details]')).toBeVisible();await expect(view.locator('[data-release-step=details] [name=title]')).toBeFocused();await view.locator('[data-release-step=details] [name=title]').fill('A private EP');await view.locator('[data-release-next]').click();await expect(view.locator('[data-release-step=artwork]')).toBeVisible();await view.locator('[data-release-next]').click();await expect(view.locator('[data-release-step=tracks]')).toBeVisible();
 await view.locator('[data-track] [name=title]').nth(0).fill('First track');await view.locator('[data-release-next]').click();await expect(view.locator('[data-release-step=tracks]')).toBeVisible();await expect(view.locator('[data-track] [name=title]').nth(1)).toBeFocused();await view.locator('[data-track] [name=title]').nth(1).fill('Second track');await view.locator('[data-release-next]').click();await expect(view.locator('[data-release-summary]')).toHaveText('A private EP · EP · 2 tracks');await expect(view.locator('[data-release-next]')).toBeHidden();await view.getByRole('button',{name:'Save release draft',exact:true}).click();await expect(view.locator('[data-metadata-status]')).toContainText('Nothing is submitted');
 expect(requests.filter(request=>request.path.endsWith('/studio_release_drafts')&&request.method==='POST')).toHaveLength(1);expect(requests.some(request=>request.path.endsWith('/studio_submit_release'))).toBe(false);const overflow=await page.evaluate(()=>({extra:document.documentElement.scrollWidth-innerWidth,nodes:[...document.querySelectorAll('main *')].filter(el=>{const r=el.getBoundingClientRect();return r.width&&r.right>innerWidth;}).slice(0,8).map(el=>({tag:el.tagName,class:el.className,right:el.getBoundingClientRect().right,text:el.textContent.slice(0,80)}))}));expect(overflow.extra,JSON.stringify(overflow.nodes)).toBeLessThanOrEqual(0);if(test.info().project.name==='chromium-desktop')await page.screenshot({path:'/tmp/studio-release-flow.png'});
});
test('Home resumes an owned release draft without showing an empty new release',async({page})=>{
 const requests=await mockBackend(page);await signInFixture(page);await page.goto('/releases/#release-drafts');const view=page.locator('[data-release-metadata]');await view.locator('[data-release-type=Single]').click();await view.locator('[data-release-step=details] [name=title]').fill('A saved single');await view.locator('[data-release-go=tracks]').click();await view.locator('[data-track] [name=title]').fill('Saved song');await view.getByRole('button',{name:'Save release draft',exact:true}).click();await expect(view.locator('[data-metadata-status]')).toContainText('Nothing is submitted');await page.goto('/');await page.getByRole('link',{name:'A saved single',exact:true}).click();await expect(page.locator('html')).not.toHaveAttribute('data-page-loading');await expect(view.locator('[data-release-kind]')).toBeHidden();await expect(view.locator('[data-release-step=details] [name=title]')).toHaveValue('A saved single');expect(requests.filter(row=>row.path.endsWith('/studio_release_drafts')&&row.method==='GET').every(row=>row.query.includes('account_id=eq.'+id))).toBe(true);
});
test('requested contract details reuse confirmed account information without signing or tier activation',async({page})=>{
 await mockBackend(page);let state='awaiting_details',details=null,submitted;
 await page.route('**/rest/v1/studio_agreement_intake_requests*',route=>route.fulfill({json:[{id,status:state,current_version_id:details?id:null,artist_message:'Please confirm the legal contracting party.',created_at:'2026-11-02T10:00:00Z'}]}));
 await page.route('**/rest/v1/studio_agreement_intake_versions*',route=>route.fulfill({json:{details,reply_email:user.email}}));
 await page.route('**/rest/v1/studio_billing_addresses*',route=>route.fulfill({json:{line1:'1 Synthetic Street',line2:'',city:'Test City',postal_code:'10000',country:'HR'}}));
 await page.route('**/rest/v1/rpc/studio_submit_agreement_details',route=>{submitted=route.request().postDataJSON();details=submitted.payload;state='submitted';return route.fulfill({json:id});});
 await signInFixture(page);await page.goto('/agreements/#contract-details');const form=page.locator('[data-intake-form]');await expect(form).toBeVisible();await expect(page.locator('html')).not.toHaveAttribute('data-page-loading');await expect(form.locator('[name=reply_email]')).toHaveValue(user.email);await expect(form.locator('[name=reply_email]')).toHaveAttribute('type','hidden');await expect(form.locator('[data-intake-reply-email]')).toHaveText(user.email);
 await form.locator('[name=legal_name]').fill('Synthetic Legal Name');await form.locator('[name=artist_name]').fill('Test Artist');await form.locator('[name=username]').fill('identity.recipient');await form.locator('[name=phone]').fill('+12025550123');await form.locator('[data-birth-year]').selectOption('2000');await form.locator('[data-birth-month]').selectOption('1');await form.locator('[data-birth-day]').selectOption('1');await form.getByRole('button',{name:'Use saved address',exact:true}).click();await expect(form.locator('[name=address_line1]')).toHaveValue('1 Synthetic Street');
 await form.locator('[name=recipient_type]').selectOption('company');await expect(form.locator('[name=company_name]')).toBeVisible();await expect(form.locator('[name=company_name]')).toHaveAttribute('required','');await form.locator('[name=recipient_type]').selectOption('individual');await expect(form.locator('[name=company_name]')).toBeHidden();
 await form.locator('[name=confirm_accuracy]').check();await form.getByRole('button',{name:'Submit contract details',exact:true}).click();await expect(page.locator('[data-intake-status]')).toHaveText('Submitted for review');await expect(form.locator('[name=legal_name]')).toBeDisabled();expect(submitted).toMatchObject({request:id,expected_version:null,confirm_accuracy:true,payload:{legal_name:'Synthetic Legal Name',recipient_type:'individual',country_code:'HR'}});expect(submitted.payload).not.toHaveProperty('reply_email');expect(submitted.payload).not.toHaveProperty('company_name');expect(submitted.payload.date_of_birth).toBe('2000-01-01');
});
test('submitted legal identity stays locked while an authorized address correction is open',async({page})=>{
 await mockBackend(page);let state='needs_changes',submitted;const details={recipient_type:'individual',legal_name:'Reviewed Person',artist_name:'Artist',address_line1:'Existing address',city:'Existing city',postal_code:'10000',country_code:'HR'};
 await page.route('**/rest/v1/studio_agreement_intake_requests*',route=>route.fulfill({json:[{id,status:state,rehearsal:false,current_version_id:id,artist_message:'Please correct your city.',created_at:'2026-11-02T10:00:00Z'}]}));await page.route('**/rest/v1/studio_agreement_intake_versions*',route=>route.fulfill({json:{details,reply_email:user.email}}));await page.route('**/rest/v1/rpc/studio_submit_agreement_details',route=>{submitted=route.request().postDataJSON();state='submitted';return route.fulfill({json:id});});
 await signInFixture(page);await page.goto('/agreements/#contract-details');const form=page.locator('[data-intake-form]');await expect(form.locator('[name=legal_name]')).toHaveAttribute('readonly','');await expect(form.locator('[name=recipient_type]')).toBeDisabled();await expect(form.locator('[name=city]')).toBeEnabled();await page.getByRole('button',{name:'More',exact:true}).click();const options=page.getByRole('dialog',{name:'Details options',exact:true});await expect(options.getByRole('menuitem')).toHaveText(['Download PDF','Print']);await options.getByRole('button',{name:'Close details options',exact:true}).click();await form.locator('[name=city]').fill('Corrected city');await form.locator('[name=confirm_accuracy]').check();await form.getByRole('button',{name:'Submit contract details',exact:true}).click();await expect(page.locator('[data-intake-status]')).toHaveText('Submitted for review');expect(submitted.payload).toMatchObject({recipient_type:'individual',legal_name:'Reviewed Person',city:'Corrected city'});await expect(form.locator('[name=legal_name]')).toBeDisabled();
});
test('rehearsal details and test signature never overwrite the real contracting request',async({page})=>{
 await mockBackend(page);const rehearsalId='92000000-0000-0000-0000-000000000002',digest='b'.repeat(64);let state='offered',detailsState='awaiting_details',details=null,signature;
 const signatureEndpoints=[];page.on('request',request=>{const path=new URL(request.url()).pathname;if(request.method()==='POST'&&/\/rpc\/studio_record_agreement(?:_test)?_signature$/.test(path))signatureEndpoints.push(path);});
 const signatureLibrary=[];
 await page.route('**/rest/v1/rpc/signature_library_list',route=>route.fulfill({json:signatureLibrary}));
 await page.route('**/rest/v1/rpc/signature_library_save',route=>{const args=route.request().postDataJSON();signatureLibrary.push({id:rehearsalId,title:args.asset_title,image_base64:args.png_base64,is_default:true});return route.fulfill({json:rehearsalId});});
 await page.route('**/rest/v1/studio_agreement_intake_requests*',route=>route.fulfill({json:[{id:rehearsalId,status:detailsState,rehearsal:true,current_version_id:details?rehearsalId:null,artist_message:'TEST DATA ONLY',created_at:'2026-11-02T10:00:00Z'},{id,status:'awaiting_details',rehearsal:false,current_version_id:null,artist_message:'Real request',created_at:'2026-11-02T09:00:00Z'}]}));
 await page.route('**/rest/v1/studio_agreement_intake_versions*',route=>route.fulfill({json:{details,reply_email:user.email}}));
 await page.route('**/rest/v1/rpc/studio_submit_agreement_details',route=>{const args=route.request().postDataJSON();expect(args.request).toBe(rehearsalId);details=args.payload;detailsState='submitted';return route.fulfill({json:rehearsalId});});
 await page.route('**/rest/v1/studio_agreement_envelopes*',route=>route.fulfill({json:[{id:rehearsalId,version_id:rehearsalId,intake_version_id:rehearsalId,status:state,rehearsal:true,created_at:'2026-11-02T10:00:00Z'}]}));
 await page.route('**/rest/v1/studio_agreement_versions*',route=>route.fulfill({json:{id:rehearsalId,version_number:1,terms_digest:digest,terms:{kind:'non_binding_partnership_rehearsal',title:'TEST AGREEMENT',notice:'NON-BINDING',body:'TEST DOCUMENT',section_titles:['Complete document']}}}));
 await page.route('**/rest/v1/studio_agreement_signatures*',route=>route.fulfill({json:[]}));await page.route('**/rest/v1/studio_agreement_events*',route=>route.fulfill({json:[]}));
 await page.route('**/rest/v1/rpc/studio_record_agreement_test_signature',route=>{signature=route.request().postDataJSON();state='artist_signed';return route.fulfill({json:rehearsalId});});
 await signInFixture(page);await page.goto('/agreements/#contract-rehearsal');await page.getByRole('tab',{name:'Legal identity',exact:true}).click();const form=page.locator('[data-intake-form]');await expect(page.locator('[data-intake-status]')).toHaveText('REHEARSAL · Details requested');await expect(form.getByRole('button',{name:'Use saved address',exact:true})).toBeDisabled();
 for(const [key,value] of Object.entries({legal_name:'TEST ONLY',artist_name:'TEST ARTIST',address_line1:'Fictional test address',city:'Test City',postal_code:'00000',country_code:'HR'}))await (key==='country_code'?form.locator(`[name=${key}]`).selectOption(value):form.locator(`[name=${key}]`).fill(value));await form.locator('[name=confirm_accuracy]').check();await form.getByRole('button',{name:'Submit contract details',exact:true}).click();await expect(page.locator('[data-intake-status]')).toHaveText('REHEARSAL · Submitted for review');
 await page.getByRole('tab',{name:'Review & sign',exact:true}).click();const root=page.locator('[data-signing-rehearsal]');await root.getByRole('button',{name:'Refresh documents',exact:true}).click();await root.getByRole('button',{name:'Open document',exact:true}).click();const signing=root.locator('[data-rehearsal-signature]');await expect(signing.locator('[name=signer]')).toBeVisible();await signing.getByLabel('Your initials',{exact:true}).fill('TA');await signing.getByRole('button',{name:'Initial and continue',exact:true}).click();await expect(signing.locator('[name=signer]')).toHaveValue('TEST ONLY');await expect(signing.locator('[name=signer]')).toHaveAttribute('readonly','');
 const more=root.getByRole('button',{name:'More',exact:true});await more.click();const options=root.getByRole('dialog',{name:'Document options',exact:true});await expect(options.getByRole('menuitem',{name:'Print',exact:true})).toBeVisible();await expect(options.getByRole('menuitem',{name:'Download PDF',exact:true})).toBeVisible();await expect(options.getByRole('menuitem',{name:/Archive|Delete|Revoke/})).toHaveCount(0);await options.getByRole('button',{name:'Close document options',exact:true}).click();
 await expect(signing.locator('[data-guide-sign]')).toBeHidden();await expect(signing.getByRole('button',{name:'Save prepared signature',exact:true})).toHaveCount(0);
 const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=200;c.height=60;const ctx=c.getContext('2d');ctx.fillStyle='black';ctx.fillRect(10,20,160,5);return c.toDataURL('image/png').split(',')[1];});await signing.getByRole('button',{name:'Add signature',exact:true}).click();await signing.locator('[name=signature]').setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await signing.getByRole('button',{name:'Use signature',exact:true}).click();await expect(signing.getByAltText('Prepared signature',{exact:true})).toBeVisible();await expect(signing.getByRole('button',{name:'Edit signature',exact:true})).toBeVisible();
 await signing.locator('[data-signature-step]').evaluate(el=>el.scrollIntoView({block:'start'}));await expect(signing.locator('[data-guide-sign]')).toBeVisible();await signing.locator('[name=consent]').check();await signing.getByRole('button',{name:'Record signature',exact:true}).click();const record=root.locator('article.agreement-rehearsal-card').first();await expect(record.locator(':scope > summary')).toHaveCount(0);await expect(record.locator(':scope > .agreement-document-summary')).toContainText('Waiting for label signature');expect(signature).toMatchObject({envelope:rehearsalId,expected_digest:digest,role_name:'artist',signer_name:'TEST ONLY',acknowledge_non_binding:true,initials:{1:'TA'}});expect(signatureEndpoints).toEqual(['/rest/v1/rpc/studio_record_agreement_test_signature']);await expect(root.locator('[data-rehearsal-signature]')).toHaveCount(0);
 await root.getByRole('button',{name:'Close document',exact:true}).click();await page.getByRole('tab',{name:'Legal identity',exact:true}).click();await page.locator('[data-intake-choice]').selectOption(id);await expect(page.locator('[data-intake-status]')).toHaveText('Details requested');await expect(form.locator('[name=legal_name]')).toHaveValue('');await expect(form.locator('[name=legal_name]')).not.toHaveAttribute('readonly','');
 detailsState='closed';await page.goto('/agreements/#contract-rehearsal');await page.reload();await expect(page.locator('[data-intake-form]')).toBeHidden();await expect(page.locator('[data-intake-status]')).toHaveText('No open rehearsal details request. Archived test records remain available below.');
});
test('agreement notifications lead to Agreements rather than partnership application settings',async({page})=>{
 await mockBackend(page);await page.route('**/rest/v1/studio_notifications*',route=>route.fulfill({json:[{id,account_id:user.id,kind:'agreement',status:'archived',message:'NON-BINDING REHEARSAL. Archived test record.',created_at:'2026-11-02T10:00:00Z',read_at:null}]}));
 await signInFixture(page);await page.locator('[data-studio-notifications]').click();await expect(page.getByText('Agreement · archived',{exact:true})).toBeVisible();const position=await page.locator('[data-studio-notification-count]').evaluate(node=>{const b=node.getBoundingClientRect(),bell=node.parentElement.querySelector('img').getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2,right:bell.right,top:bell.top,overlaps:b.left<bell.right&&b.right>bell.left&&b.top<bell.bottom&&b.bottom>bell.top};});expect(Math.abs(position.x-position.right)).toBeLessThan(1);expect(Math.abs(position.y-position.top)).toBeLessThan(1);expect(position.overlaps).toBe(true);const close=page.getByRole('button',{name:'Close notifications',exact:true});await expect(close.locator('.global-close-button__line')).toHaveCount(2);await close.click();await expect(page.locator('#studio-notifications')).not.toBeVisible();await page.locator('[data-studio-notifications]').click();await page.getByRole('button',{name:'View agreements',exact:true}).click();await expect(page).toHaveURL(/\/agreements\/$/);await expect(page.locator('[data-signing-rehearsal]')).toBeVisible();
});
test('subscription billing is separate from payouts and only verified access displays Pro',async({page})=>{
 await mockBackend(page);const dialog=await openAccount(page);
 await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();
 await expect(page.locator('[data-profile-form]')).toBeVisible();
 await page.goto('/settings/#subscription');await expect(page.getByRole('tabpanel',{name:'Subscription & billing',exact:true})).toBeHidden();
 await expect(page.locator('[data-subscription-status]')).toHaveText('No active paid subscription or verified included access');
 await expect(page.locator('#settings-subscription')).not.toContainText('€9.99');await expect(page.locator('#settings-subscription [data-billing-period]')).toHaveCount(0);
 await expect(page.locator('.studio-pro-badge')).toHaveCount(0);await expect(page.locator('#settings-subscription input:not([type=checkbox])')).toHaveCount(0);
 await page.route('**/rpc/studio_subscription_status',route=>route.fulfill({json:{plan:'studio-pro',status:'active',entitled:true,period_ends_at:'2099-01-01T00:00:00Z'}}));
 await page.reload();await expect(page.locator('.studio-pro-badge')).toHaveText('Pro');
 await page.getByRole('tab',{name:'Artist payout setup',exact:true}).click();await expect(page.locator('[data-payout-application-form]')).toBeVisible();
});
test('hidden subscription card setup never loads Stripe or accepts card details',async({page})=>{
 const requests=await mockBackend(page);const dialog=await openAccount(page);
 await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();await expect(page.locator('[data-profile-form]')).toBeVisible();
 await page.route('**/functions/v1/studio-billing',route=>route.fulfill({status:503,json:{error:'Secure card setup is not configured yet. No card details were collected.'}}));
 await page.goto('/settings/#subscription');const card=page.locator('[data-card-setup]');
 await expect(card).toBeHidden();await expect(card.locator('[data-card-element-form]')).toBeHidden();await expect(page.locator('script[src="https://js.stripe.com/v3/"]')).toHaveCount(0);
 expect(requests.some(request=>request.path.endsWith('/functions/v1/studio-billing'))).toBe(false);
});
test('portfolio projects save private drafts then require a distinct publish action',async({page})=>{
 await mockBackend(page);const dialog=await openAccount(page);
 await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();await expect(page.locator('[data-profile-form]')).toBeVisible();
 const rows=[],portfolioId='98100000-0000-0000-0000-000000000011';let publication;
 await page.route('**/rest/v1/studio_artist_portfolio*',route=>route.fulfill({json:rows}));
 await page.route('**/rpc/studio_save_portfolio',route=>{const data=route.request().postDataJSON();publication=data.publication;rows.splice(0,rows.length,{id:portfolioId,kind:'project',details:data.value,status:data.publication});return route.fulfill({json:portfolioId});});
 await page.goto('/projects/');await page.getByRole('button',{name:'Add project',exact:true}).click();const edit=page.getByRole('dialog',{name:'Edit project',exact:true});await edit.locator('[name=title]').fill('New creative project');await edit.locator('[name=description]').fill('A private project story.');await edit.getByRole('button',{name:'Save draft',exact:true}).click();
 await expect(edit).toBeHidden();expect(publication).toBe('draft');await expect(page.locator('[data-portfolio-list]')).toContainText('New creative project');await page.locator('[data-portfolio-list]').getByRole('button',{name:'Edit',exact:true}).click();await edit.getByRole('button',{name:'Publish',exact:true}).click();await expect(edit).toBeHidden();await expect(page.locator('[data-portfolio-list]')).toContainText('published');expect(publication).toBe('published');
});
test('gallery previews private photographs, filters collections and validates typed fields',async({page})=>{
 await mockBackend(page);const dialog=await openAccount(page);await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();await expect(page.locator('[data-profile-form]')).toBeVisible();
 const png=Buffer.from(await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=160;canvas.height=100;const ctx=canvas.getContext('2d');ctx.fillStyle='#917c6f';ctx.fillRect(0,0,160,100);return canvas.toDataURL('image/png').split(',')[1];}),'base64');
 const rows=[1,2,3].map((n)=>({id:'98100000-0000-0000-0000-00000000001'+n,kind:'gallery',details:{title:'Photograph '+n,collection:n<3?'Portraits':'Landscapes',year:'2024',tags:['test'],image_alt:'Private photograph '+n,image_path:id+'/98100000-0000-0000-0000-00000000001'+n+'/image'},status:'draft'}));
 await page.route('**/rest/v1/studio_artist_portfolio*',route=>route.fulfill({json:rows}));
 await page.route('**/storage/v1/object/sign/studio-portfolio/**',route=>route.fulfill({json:{signedURL:'/object/sign/studio-portfolio/fixture?token=private-test'}}));
 await page.route('**/storage/v1/object/sign/studio-portfolio/fixture?*',route=>route.fulfill({contentType:'image/png',body:png}));
 await page.goto('/gallery/');await expect(page.locator('[data-portfolio-list] article')).toHaveCount(3);await expect(page.locator('.studio-portfolio-preview img').first()).toHaveJSProperty('naturalWidth',160);
 await page.getByRole('button',{name:'View Photograph 1',exact:true}).click();const viewer=page.getByRole('dialog',{name:'Image viewer',exact:true});await expect(viewer).toBeVisible();await expect(viewer.locator('[data-viewer-image]')).toHaveJSProperty('naturalWidth',160);await expect(viewer.locator('[data-viewer-count]')).toHaveText('1 / 3');await viewer.locator('[data-viewer-next]').click();await expect(viewer.locator('[data-viewer-count]')).toHaveText('2 / 3');await viewer.press('ArrowRight');await expect(viewer.locator('[data-viewer-count]')).toHaveText('3 / 3');await viewer.locator('[data-viewer-close]').click();await expect(viewer).toBeHidden();
 await page.locator('[data-filter-collection]').selectOption('Portraits');await expect(page.locator('[data-portfolio-list] article')).toHaveCount(2);await page.getByRole('button',{name:'Add gallery item',exact:true}).click();const edit=page.getByRole('dialog',{name:'Edit gallery item',exact:true});await edit.locator('[data-portfolio-collection]').selectOption('Portraits');await expect(edit.locator('[name=collection]')).toHaveValue('Portraits');await edit.locator('[name=year]').selectOption('2024');await expect(edit.locator('[name=description]')).toHaveAttribute('maxlength','500');await edit.locator('[name=description]').fill('A private caption');await expect(edit.locator('[data-portfolio-count]')).toContainText('17 / 500');await edit.locator('[name=tags]').fill('portrait, test');await edit.getByRole('button',{name:'Clear tags',exact:true}).click();await expect(edit.locator('[name=tags]')).toHaveValue('');await edit.locator('[data-portfolio-close]').click();expect(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth)).toBe(true);
});
test('gallery collections and video edits preserve owner metadata',async({page})=>{
 await mockBackend(page);const account=await openAccount(page);await account.locator('[name=email]').fill(user.email);await account.locator('[data-auth-form] [name=password]').fill('Test-password-123');await account.locator('[data-auth-submit]').click();await expect(page.locator('[data-profile-form]')).toBeVisible();
 const collections=[],rows=[{id:'98100000-0000-0000-0000-000000000011',kind:'gallery',status:'draft',details:{title:'Video portrait',media_type:'video',video_url:'https://www.youtube.com/watch?v=abcdefghijk',tags:[]}}];let saved;
 await page.route('**/rest/v1/studio_artist_portfolio*',route=>route.fulfill({json:rows}));
 await page.route('**/rest/v1/studio_gallery_collections*',route=>route.fulfill({json:collections}));
 await page.route('**/rpc/studio_save_gallery_collection',route=>{const value=route.request().postDataJSON(),collectionId=value.collection_id||'98200000-0000-0000-0000-000000000011';collections.splice(0,collections.length,{id:collectionId,name:value.collection_name,description:value.collection_description,status:value.publication});return route.fulfill({json:collectionId});});
 await page.route('**/rpc/studio_rename_gallery_collection',route=>{collections[0].name=route.request().postDataJSON().collection_name;return route.fulfill({json:null});});
 await page.route('**/rpc/studio_save_portfolio',route=>{saved=route.request().postDataJSON();rows[0].details=saved.value;return route.fulfill({json:rows[0].id});});
 await page.goto('/gallery/');await page.getByRole('button',{name:'Collections',exact:true}).click();const form=page.locator('[data-gallery-collections] form');await form.getByLabel('Collection name',{exact:true}).fill('Performance');await form.getByRole('button',{name:'Save draft',exact:true}).click();await expect(page.locator('[data-collections-list]')).toContainText('Performance');
 await page.getByRole('button',{name:'Edit collection',exact:true}).click();await form.getByLabel('Collection name',{exact:true}).fill('Performances');await expect(form.getByRole('button',{name:'Save draft',exact:true})).toBeDisabled();await form.getByRole('button',{name:'Rename collection',exact:true}).click();await expect(page.locator('[data-collections-list]')).toContainText('Performances');
 await page.getByRole('button',{name:'Photographs & videos',exact:true}).click();await page.locator('[data-portfolio-list]').getByRole('button',{name:'Edit',exact:true}).click();const edit=page.getByRole('dialog',{name:'Edit gallery item',exact:true});await expect(edit.locator('[name=media_type]')).toHaveValue('video');await expect(edit.locator('[name=video_url]')).toBeVisible();await expect(edit.locator('[name=video_url]')).toHaveValue('https://www.youtube.com/watch?v=abcdefghijk');await edit.locator('[data-portfolio-collection]').selectOption('Performances');await edit.getByRole('button',{name:'Save draft',exact:true}).click();await expect(edit).toBeHidden();expect(saved.value).toMatchObject({media_type:'video',video_url:'https://www.youtube.com/watch?v=abcdefghijk',collection:'Performances'});
});
test('appearance reuses all canonical visual layers and disables controls in plain themes',async({page})=>{
 await mockBackend(page);await signInFixture(page);await page.goto('/settings/#appearance');
 await page.locator('[data-theme-option=custom]').click();
 const breathing=page.locator('[data-toggle-scope=homepage-theme][data-toggle-key=breathing-circle]');
 await expect(breathing).toBeEnabled();await breathing.click();
 await expect(page.locator('html')).toHaveAttribute('data-homepage-theme-breathing-circle','true');
 await expect(page.locator('.home-breathing-circle')).toHaveCSS('visibility','visible');
 const cinematic=page.locator('[data-toggle-scope=homepage-theme][data-toggle-key=cinematic-background]');
 await expect(cinematic).toBeEnabled();await cinematic.click();
 await expect(page.locator('html')).toHaveAttribute('data-homepage-theme-cinematic-background','true');
 await expect(page.locator('[data-neuroartan-wallpaper] svg')).toHaveCount(1);
 await expect(page.locator('.stage-wallpaper')).toHaveCSS('visibility','visible');
 const shader=page.locator('[data-toggle-scope=homepage-theme][data-toggle-key=hero-shader]');
 await expect(shader).toBeEnabled();if(await shader.getAttribute('aria-checked')!=='true')await shader.click();
 await expect(page.locator('html')).toHaveAttribute('data-homepage-theme-hero-shader','true');
 await expect(page.locator('#home-hero-shader')).toHaveCSS('visibility','visible');
 await page.locator('[data-theme-option=light]').click();
 await expect(breathing).toBeDisabled();
 await expect(page.locator('[data-toggle-key=hero-shader][role=switch]')).toBeDisabled();
});
test('account appearance restores private server preferences and saves custom colours',async({page})=>{
 await mockBackend(page);let saved;
 await page.route('**/rest/v1/studio_user_preferences*',route=>{
  if(route.request().method()==='POST'){saved=route.request().postDataJSON();return route.fulfill({json:[]});}
  return route.fulfill({json:{appearance:{theme:{theme:'custom',contrast:'standard',palette:'mono',tokens:{background:'#123456',text:'#ffffff'}},toggles:{'breathing-circle':false,'hero-shader':false,'cinematic-background':false,'matte-atmosphere':false}}}});
 });
 const dialog=await openAccount(page);await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();
 await expect(page.locator('[data-profile-form]')).toBeVisible();
 await page.goto('/settings/#appearance');await expect(page.locator('html')).toHaveAttribute('data-theme','custom');
 await expect(page.locator('body')).toHaveCSS('background-color','rgb(18, 52, 86)');
 await page.locator('[data-theme-token=background]').evaluate(field=>{field.value='#234567';field.dispatchEvent(new Event('input',{bubbles:true}));});
 await expect.poll(()=>saved?.appearance?.theme?.tokens?.background).toBe('#234567');
 await expect(page.locator('body')).toHaveCSS('background-color','rgb(35, 69, 103)');
});
test('page editor uses only the signed-in artist handle and isolated preview controls',async({page})=>{
 await mockBackend(page);const dialog=await openAccount(page);
 await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();
 await expect(page.locator('[data-profile-form]')).toBeVisible();
 await page.route('**/rest/v1/studio_artist_handles*',route=>route.fulfill({json:{approved_username:'testartist95'}}));
 await page.route('**/rest/v1/studio_artist_pages*',route=>route.fulfill({json:{username:'testartist95'}}));
 await page.goto('/editor/');
 await expect(page.locator('[data-editor-frame]')).toHaveAttribute('src','http://127.0.0.1:8912/testartist95/?editor-preview=1');
 await expect(page.locator('[data-editor-font-select]')).toBeDisabled();
 await expect(page.locator('[data-editor-status]')).toContainText('Opening your public page preview.');
});
test('unpublished editor shows setup instead of a broken public page',async({page})=>{
 await mockBackend(page);await signInFixture(page);
 await page.route('**/rest/v1/studio_artist_handles*',route=>route.fulfill({json:{approved_username:'testartist95'}}));
 await page.route('**/rest/v1/studio_artist_pages*',route=>route.fulfill({json:null}));
 await page.goto('/editor/');await expect(page.locator('[data-editor-frame]')).toBeHidden();await expect(page.getByRole('link',{name:'Set up artist page',exact:true})).toHaveAttribute('href','/profile/#profile-publication');await expect(page.locator('[data-editor-empty]')).toContainText('not published');
 const action=page.locator('[data-editor-setup]');await expect(action.locator('.studio-icon')).toHaveCount(1);const geometry=await action.evaluate(el=>{const c=getComputedStyle(el);return {radius:parseFloat(c.borderRadius),border:c.borderTopWidth,gap:parseFloat(c.columnGap),button:el.getBoundingClientRect(),icon:el.querySelector('.studio-icon').getBoundingClientRect()};});expect(geometry.radius).toBeGreaterThan(0);expect(geometry.border).toBe('0px');expect(geometry.gap).toBeGreaterThan(0);expect(Math.abs(geometry.button.y+geometry.button.height/2-geometry.icon.y-geometry.icon.height/2)).toBeLessThan(1);
 for(const theme of ['light','dark','custom']){await page.evaluate(theme=>window.NeuroartanTheme.applyThemeState({theme,...(theme==='custom'?{effective:'dark',tokens:{background:'#070909',text:'#dddfe0',accent:'#b8bbbd'}}:{})}),theme);const colors=await action.evaluate(el=>({text:getComputedStyle(el).color,background:getComputedStyle(el).backgroundColor,icon:getComputedStyle(el.querySelector('.studio-icon')).backgroundColor}));expect(colors.icon).toBe(colors.text);expect(colors.text).not.toBe(colors.background);}
});
test('workspace page headers use one compact size and inactive introductions stay out of navigation',async({page})=>{
 await mockBackend(page);await signInFixture(page);let size;
 for(const path of ['/','/projects/','/gallery/','/royalties/','/statements/','/payouts/']){
  await page.goto(path);await expect(page.locator('html')).not.toHaveAttribute('data-page-loading');const heading=page.locator('.studio-page-header h1');await expect(heading).toBeVisible();const current=await heading.evaluate(el=>({size:getComputedStyle(el).fontSize,margin:getComputedStyle(el).marginTop}));size??=current.size;expect(current.size).toBe(size);expect(current.margin).toBe('0px');await expect(page.locator('#studio-workspace-navigation a[href="/referrals/"]')).toHaveCount(0);
 }
});
test('Overview settings persist shortcut visibility and keyboard ordering without changing appearance',async({page})=>{
 await mockBackend(page);let saved={shortcuts:['profile','releases','agreements','connections']};
 await page.route('**/rest/v1/studio_user_preferences*',route=>route.fulfill({json:{overview:saved}}));
 await page.route('**/rpc/studio_save_overview_preferences',route=>{saved=route.request().postDataJSON().value;return route.fulfill({json:null});});
 await signInFixture(page);await page.goto('/settings/#overview');const settings=page.locator('[data-overview-settings]');await expect(settings).toBeVisible();await settings.locator('[data-overview-option=connections] input').uncheck();await settings.getByRole('button',{name:'Reorder Agreements',exact:true}).focus();await page.keyboard.press('Home');await settings.getByRole('button',{name:'Save',exact:true}).click();await expect(settings.locator('[role=status]')).toHaveText('Overview saved.');expect(saved.shortcuts).toEqual(['agreements','profile','releases']);
 await expect(settings.getByRole('heading',{name:'Overview',exact:true})).toHaveCSS('font-size',await page.locator('#settings-privacy > h2').evaluate(el=>getComputedStyle(el).fontSize));
 for(const theme of ['light','dark']){await page.evaluate(value=>document.documentElement.dataset.themeEffective=value,theme);const handle=settings.getByRole('button',{name:'Reorder Agreements',exact:true}),graphic=handle.locator('.studio-icon--mask');await expect(handle).not.toHaveClass(/ui-button/);await expect(handle).toHaveCSS('background-color','rgba(0, 0, 0, 0)');await expect(graphic).toHaveCSS('mask-image',/\/drag.svg/);await expect(graphic).toHaveCSS('background-color',await handle.evaluate(el=>getComputedStyle(el).color));}
 await page.goto('/');await expect(page.locator('html')).not.toHaveAttribute('data-page-loading');await expect(page.locator('[data-overview-shortcut=connections]')).toBeHidden();await expect(page.locator('[data-overview-shortcuts] > article').first()).toHaveAttribute('data-overview-shortcut','agreements');await page.reload();await expect(page.locator('[data-overview-shortcut=connections]')).toBeHidden();
});
test('profile native checkboxes align with the first text line and portrait stays clear of the cover',async({page})=>{
 await mockBackend(page);await signInFixture(page);await page.goto('/profile/');await expect(page.locator('html')).not.toHaveAttribute('data-page-loading');const cover=await page.locator('.studio-profile-header').boundingBox(),avatar=await page.locator('.studio-avatar').boundingBox();expect(avatar.y).toBeGreaterThan(cover.y+cover.height);
 for(const tab of ['Profile','Graphics','Links & catalogue']){
  await page.getByRole('tab',{name:tab,exact:true}).click();const label=page.locator('[role=tabpanel]:visible .studio-sharing').first();if(!await label.count())continue;
  const layout=await label.evaluate(el=>{const input=el.querySelector('input'),text=el.querySelector('span'),a=input.getBoundingClientRect(),b=text.getBoundingClientRect();return {gap:b.x-a.right,offset:Math.abs(a.y+a.height/2-b.y-parseFloat(getComputedStyle(el).lineHeight)/2),appearance:getComputedStyle(input).appearance};});expect(layout.gap).toBeGreaterThan(8);expect(layout.offset).toBeLessThan(1.5);expect(layout.appearance).not.toBe('none');
 }
});
test('approved username can request a reviewed replacement without changing the current address',async({page})=>{
 await mockBackend(page);let pending=false;
 await page.route('**/rest/v1/studio_artist_handles*',route=>route.fulfill({json:{approved_username:'testartist95',requested_username:pending?'newmusician95':'testartist95',status:pending?'pending':'approved',notice:pending?'Awaiting review.':'Approved.'}}));
 await page.route('**/rest/v1/studio_artist_pages*',route=>route.fulfill({json:{username:'testartist95'}}));
 await page.route('**/rpc/studio_request_username',route=>{expect(route.request().postDataJSON()).toEqual({candidate:'newmusician95'});pending=true;return route.fulfill({json:null});});
 await signInFixture(page);
 await page.goto('/profile/#profile-publication');const form=page.locator('[data-username-form]');await expect(form.getByRole('textbox')).toBeEditable();await form.getByRole('textbox').fill('newmusician95');await form.getByRole('button',{name:'Request change',exact:true}).click();await expect(page.locator('#username-status')).toContainText('current address stays active');await expect(page.locator('[data-public-page]')).toHaveAttribute('href','https://artanrecords.com/testartist95/');await expect(form.getByRole('textbox')).not.toBeEditable();await expect(form.getByRole('button',{name:'Awaiting review',exact:true})).toBeDisabled();
});
test('artist website navigation saves privately before explicit sharing',async({page})=>{
 await mockBackend(page);let saved;
 await page.route('**/rest/v1/studio_artist_navigation*',async route=>{if(route.request().method()==='GET')return route.fulfill({json:saved?[saved]:[]});saved=route.request().postDataJSON();return route.fulfill({status:201,json:saved});});
 const dialog=await openAccount(page);await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();
 await page.getByRole('tab',{name:'Website',exact:true}).click();
 const form=page.locator('[data-artist-navigation]');await form.locator('[data-navigation-add=menu]').click();await form.getByLabel('Link name',{exact:true}).fill('My music');await form.getByLabel('Address',{exact:true}).fill('#artist-releases');await form.getByRole('button',{name:'Save',exact:true}).click();
 await expect.poll(()=>saved?.menu).toEqual([{label:'My music',url:'#artist-releases'}]);expect(saved.published).toBe(false);
 await form.locator('[name=published]').check();await form.getByRole('button',{name:'Save',exact:true}).click();await expect.poll(()=>saved.published).toBe(true);
 await form.locator('[data-navigation-add=menu]').click();const second=form.locator('[data-navigation-links=menu] [data-navigation-row]').last();await second.getByLabel('Link name',{exact:true}).fill('Journal');await second.getByLabel('Address',{exact:true}).fill('https://example.test/journal');await second.getByRole('button',{name:'Reorder Journal',exact:true}).focus();await page.keyboard.press('ArrowUp');await form.getByRole('button',{name:'Save',exact:true}).click();await expect.poll(()=>saved.menu.map(item=>item.label)).toEqual(['Journal','My music']);
});
test('shared priority handle reorders rows with desktop pointer dragging',async({page})=>{
 if(!test.info().project.name.endsWith('desktop')){test.skip(true,'Touch surfaces use the shared pointer handler; keyboard ordering is covered in the artist tests.');return;}
 await page.route('**/reorder-test',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><head><link rel="stylesheet" href="/app/dist/studio.css"></head><body><div id="priority">${['spotify','amazon_music'].map(id=>`<div data-row data-reorder-id="${id}" draggable="true"><button data-handle type="button" aria-label="Move ${id}"><img class="studio-icon" src="/app/neuroartan/registry/icons/public/assets/core/actions/drag/drag.svg" alt=""></button><span>${id}</span></div>`).join('')}</div><script type="module">import {bindReorderList} from '/app/neuroartan/assets/js/core/02-systems/reorder-list.js';const list=document.getElementById('priority');bindReorderList(list,{rowSelector:'[data-row]',handleSelector:'[data-handle]',onChange:rows=>list.dataset.order=rows.map(row=>row.dataset.reorderId).join(',')});list.dataset.ready='true';</script></body></html>`}));
 await page.goto('/reorder-test');await expect(page.locator('#priority')).toHaveAttribute('data-ready','true');
 await page.getByRole('button',{name:'Move amazon_music',exact:true}).dragTo(page.getByRole('button',{name:'Move spotify',exact:true}),{targetPosition:{x:8,y:1}});
 await expect(page.locator('#priority')).toHaveAttribute('data-order','amazon_music,spotify');
});
test('artist pages save private drafts separately from published snapshots',async({page})=>{
 await mockBackend(page);let record=null;
 await page.route('**/rest/v1/studio_artist_site_pages*',route=>{const request=route.request();if(request.method()==='GET')return route.fulfill({json:record?[record]:[]});const values=request.postDataJSON();record={id:'98400000-0000-0000-0000-000000000001',...record,...values};return route.fulfill({status:200,json:record});});
 const dialog=await openAccount(page);await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();await expect(page.locator('[data-profile-form]')).toBeVisible();
 await page.locator('[data-settings-tab=profile-website]').click();const pages=page.locator('[data-artist-pages]');await expect(pages.locator('[data-site-page-status]')).toContainText('0 of 12');
 await pages.locator('[data-site-page-new]').click();await pages.locator('[name=title]').fill('My Hub');await pages.locator('[name=slug]').fill('hub');await pages.locator('[name=body]').fill('My private page');await pages.getByRole('button',{name:'Save draft',exact:true}).click();await expect.poll(()=>record?.draft?.title).toBe('My Hub');expect(record.published).toBeUndefined();
 await pages.getByRole('button',{name:'My Hub · Private draft',exact:true}).click();await pages.getByRole('button',{name:'Publish page',exact:true}).click();await expect.poll(()=>record?.published?.body).toBe('My private page');
 await pages.getByRole('button',{name:'My Hub · Published',exact:true}).click();await pages.locator('[name=body]').fill('Private revision');await pages.getByRole('button',{name:'Save draft',exact:true}).click();await expect.poll(()=>record?.draft?.body).toBe('Private revision');expect(record.published.body).toBe('My private page');
 await pages.getByRole('button',{name:'My Hub · Published',exact:true}).click();await pages.getByRole('button',{name:'Hide page',exact:true}).click();await expect.poll(()=>record?.published).toBeNull();
});
test('editor search keeps its field stable and links directly to Store tools',async({page})=>{
 await mockBackend(page);await signInFixture(page);
 await page.goto('/search/?scope=editor');
 const search=page.locator('[data-studio-search-page]'),input=search.getByRole('searchbox');
 await expect(input).toBeEnabled();
 const before=await input.boundingBox(),filters=await search.locator('[data-search-filters]').boundingBox();
 for(const query of ['s','Spotify','collections','']){
  await input.fill(query);
  const after=await input.boundingBox(),nextFilters=await search.locator('[data-search-filters]').boundingBox();
  expect(Math.abs(after.x-before.x)).toBeLessThan(1);expect(Math.abs(after.width-before.width)).toBeLessThan(1);
  expect(Math.abs(nextFilters.y-filters.y)).toBeLessThan(1);
 }
 await input.fill('collections');await expect(search.getByRole('link',{name:'Collections Manage your private Store preparation.',exact:true})).toHaveAttribute('href','/store/#store-collections');
 await expect(page.getByRole('link',{name:'Back to editor',exact:true})).toHaveAttribute('href','/editor/');
});
test('artist canvas opens focused and corner editing updates only its preview',async({page})=>{
 test.setTimeout(90000);
 await mockBackend(page);const dialog=await openAccount(page);
 let savedDesign;
 await page.route('**/rest/v1/studio_artist_designs*',route=>{if(route.request().method()==='GET')return route.fulfill({json:null});savedDesign=route.request().postDataJSON();return route.fulfill({status:201,json:savedDesign});});
 await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();
 await expect(page.locator('[data-profile-form]')).toBeVisible();
 await page.route('**/rest/v1/studio_artist_handles*',route=>route.fulfill({json:{approved_username:'testartist95'}}));
 const config=JSON.parse(await readFile(new URL('../../assets/data/artists/editor.json',import.meta.url),'utf8'));
 await page.route('**/rest/v1/studio_artist_pages*',route=>route.fulfill({json:{username:'testartist95'}}));
 const module=await readFile(new URL('../../assets/js/layers/site/artist-editor-preview.js',import.meta.url),'utf8');
 const designModule=await readFile(new URL('../../assets/js/layers/site/artist-design.js',import.meta.url),'utf8');
 const showcaseModule=await readFile(new URL('../../assets/js/layers/site/artist-showcase.js',import.meta.url),'utf8');
 const reorderModule=await readFile(new URL('../../assets/js/core/02-systems/reorder-list.js',import.meta.url),'utf8');
 await page.route('http://127.0.0.1:8912/**',route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/assets/js/layers/site/artist-editor-preview.js')return route.fulfill({contentType:'text/javascript',body:module});
  if(path==='/assets/js/layers/site/artist-design.js')return route.fulfill({contentType:'text/javascript',body:designModule});
  if(path==='/assets/js/layers/site/artist-showcase.js')return route.fulfill({contentType:'text/javascript',body:showcaseModule});
  if(path==='/assets/js/core/02-systems/reorder-list.js')return route.fulfill({contentType:'text/javascript',body:reorderModule});
  if(path==='/testartist95/')return route.fulfill({contentType:'text/html',body:`<!doctype html><html><head></head><body><nav class="site-menu__links"><a href="#music">Music</a><a href="#journal">Journal</a></nav><article data-public-artist><div data-artist-portrait></div><h1 data-artist-name>Test artist</h1><section data-artist-fields><h2>Biography</h2><p>Artist story</p><p data-artist-since>Since 2024</p></section><section data-artist-links><section data-artist-group="streaming"><h2>Listen</h2><div class="hub__group-links"><a data-artist-link-key="spotify" aria-label="Spotify" href="https://open.spotify.com/artist/test">Spotify</a><a data-artist-link-key="amazon_music" aria-label="Amazon Music" href="https://music.amazon.com/artists/test">Amazon Music</a></div></section></section></article><script type="module">import {bindArtistEditorPreview} from '/assets/js/layers/site/artist-editor-preview.js';bindArtistEditorPreview(document.querySelector('article'),${JSON.stringify(config)});</script></body></html>`});
  return route.fulfill({body:''});
 });
 await page.goto('/editor/');
 await expect(page.locator('[data-artist-editor]')).toHaveAttribute('data-focus','true');
 await expect(page.locator('.studio-header-frame')).toBeHidden();await expect(page.locator('.studio-platform-rail')).toBeHidden();
 const canvas=page.frameLocator('[data-editor-frame]');await canvas.getByRole('button',{name:'Edit Artist name',exact:true}).click();
 const devices=JSON.parse(await readFile(new URL('../../content/editor.json',import.meta.url),'utf8'));
 for(const device of devices.views){await page.getByRole('button',{name:device.label,exact:true}).click();await expect.poll(()=>canvas.locator('body').evaluate(element=>element.ownerDocument.defaultView.innerWidth)).toBe(device.width);await expect(page.getByRole('button',{name:device.label,exact:true})).toHaveAttribute('aria-pressed','true');}
 await page.getByRole('button',{name:'Desktop preview',exact:true}).click();
 await expect(page.locator('.studio-editor-toolbar')).toHaveCSS('border-bottom-style','solid');
 await expect(page.locator('[data-editor-save] img')).toHaveAttribute('src','/app/icons/editor-save.svg');await expect(page.locator('[data-editor-publish] img')).toHaveAttribute('src','/app/icons/editor-publish.svg');
 await expect(page.getByRole('region',{name:'Page design'})).toBeVisible();
 await expect(page.locator('[data-editor-profile-tools]')).toBeHidden();
 await expect(page.locator('[data-editor-release-link]')).toBeHidden();
 const designNavigation=page.getByRole('navigation',{name:'Editing tools'}),closeBox=await page.locator('[data-editor-panel-close]').boundingBox(),navBox=await designNavigation.boundingBox();
 expect(closeBox.y+closeBox.height).toBeLessThanOrEqual(navBox.y);
 const toolConfig=JSON.parse(await readFile(new URL('../../content/editor.json',import.meta.url),'utf8'));
 for(const tool of toolConfig.tools)await expect(designNavigation.locator('[data-editor-context="'+tool.id+'"] img')).toHaveAttribute('src','/app/icons/'+tool.icon+'.svg');
 const groups=page.locator('[data-editor-design-tools] > section');await expect(groups).toHaveCount(10);
 for(let index=1;index<10;index++)await expect(groups.nth(index)).toHaveCSS('border-top-style','solid');
 await expect(page.locator('[data-editor-ribbon]')).toHaveCount(0);
 await canvas.locator('[data-public-artist]').evaluate(root=>{
  const archive=document.createElement('section');archive.dataset.artistArchive='';for(const id of ['example-release','second-release']){const card=document.createElement('article'),heading=document.createElement('h3');card.dataset.releaseId=id;card.dataset.releaseStatus='Released';heading.textContent=id;card.append(heading);archive.append(card);}root.append(archive);
  parent.postMessage({type:'artanrecords:artist-preview-ready',showcase:[{id:'music',items:[{id:'example-release',label:'example-release'},{id:'second-release',label:'second-release'}]}]},'*');
 });
 await designNavigation.getByRole('button',{name:'Selected music',exact:true}).click();await page.locator('[data-showcase-choices=music]').getByRole('button',{name:'example-release',exact:true}).click();await page.locator('[data-showcase-choices=music]').getByRole('button',{name:'second-release',exact:true}).click();
 await expect(canvas.locator('[data-artist-showcase=music] [data-release-id]')).toHaveCount(2);
 await page.getByRole('button',{name:'Reorder second-release',exact:true}).focus();await page.keyboard.press('ArrowUp');await expect(canvas.locator('[data-artist-showcase=music] [data-release-id]').first()).toHaveAttribute('data-release-id','second-release');
 await page.getByRole('button',{name:'Back to Design',exact:true}).click();
 await designNavigation.getByRole('button',{name:'Graphics',exact:true}).click();await expect(page.locator('[data-graphics-form]')).toBeVisible();await expect(page.locator('[data-editor-design-tools]')).toBeHidden();await page.getByRole('button',{name:'Back to Design',exact:true}).click();
 await page.emulateMedia({reducedMotion:'no-preference'});
 const drawer=page.locator('.studio-editor-controls'),drawerToggle=page.locator('[data-editor-tools]');
 const closeMotion=await drawerToggle.evaluate(button=>{button.click();const panel=document.querySelector('.studio-editor-controls'),layout=document.querySelector('.studio-editor-layout');panel.getBoundingClientRect();return {hidden:panel.hidden,inert:panel.inert,animated:[...layout.getAnimations(),...panel.getAnimations()].some(animation=>animation.effect.getTiming().duration>0)};});
 expect(closeMotion).toEqual({hidden:false,inert:true,animated:true});await expect(drawer).toBeHidden();
 const openMotion=await drawerToggle.evaluate(button=>{button.click();const panel=document.querySelector('.studio-editor-controls'),layout=document.querySelector('.studio-editor-layout');panel.getBoundingClientRect();return {hidden:panel.hidden,inert:panel.inert,animated:[...layout.getAnimations(),...panel.getAnimations()].some(animation=>animation.effect.getTiming().duration>0)};});
 expect(openMotion).toEqual({hidden:false,inert:false,animated:true});
 await drawer.evaluate(async panel=>{await Promise.all([...panel.getAnimations(),...panel.parentElement.getAnimations()].map(animation=>animation.finished.catch(()=>{})));});
 await drawerToggle.evaluate(button=>{button.click();document.querySelector('.studio-editor-controls').getBoundingClientRect();button.click();});await expect(drawerToggle).toHaveAttribute('aria-expanded','true');
 await drawer.evaluate(async panel=>{await Promise.all([...panel.getAnimations(),...panel.parentElement.getAnimations()].map(animation=>animation.finished.catch(()=>{})));});await expect(drawer).toBeVisible();await expect(drawer).not.toHaveAttribute('inert','');
 await page.emulateMedia({reducedMotion:'reduce'});await drawerToggle.click();await expect(drawer).toBeHidden();await drawerToggle.click();await expect(drawer).toBeVisible();
 await page.getByRole('navigation',{name:'Editing tools'}).getByRole('button',{name:'Copyright',exact:true}).click();
 await expect(page.locator('[data-editor-copyright]')).toBeFocused();
 await expect(page.locator('[data-editor-footer]')).toHaveCSS('border-top-style','none');
 await expect(page.getByRole('navigation',{name:'Editing tools'})).toBeHidden();
 await page.getByRole('button',{name:'Back to Design',exact:true}).click();
 await expect(page.locator('[data-editor-font-select]')).toBeFocused();
 await expect(page.getByRole('navigation',{name:'Editing tools'}).getByRole('link',{name:'Store',exact:true})).toHaveAttribute('href','/store/');
 await page.getByRole('navigation',{name:'Editing tools'}).getByRole('button',{name:'Profile',exact:true}).click();await expect(page.locator('[data-editor-profile-tools] .studio-profile-tabs')).toBeHidden();await expect(page.locator('[data-profile-form]')).toBeVisible();await page.getByRole('button',{name:'Back to Design',exact:true}).click();
 if(page.viewportSize().width>1024){
  const resize=page.getByRole('separator',{name:'Resize design tools'}),box=await resize.boundingBox();const before=await page.locator('.studio-editor-canvas').boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2+80,box.y+box.height/2);await page.mouse.up();
  await expect.poll(async()=>Math.round((await page.locator('.studio-editor-canvas').boundingBox()).width)).toBeGreaterThan(Math.round(before.width));
  const minimum=devices.views.find(view=>view.id==='mobile').width;
  const grip=await resize.boundingBox(),panelWidth=(await page.locator('.studio-editor-controls').boundingBox()).width;
  await page.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2);await page.mouse.down();await page.mouse.move(grip.x+grip.width/2+panelWidth-minimum+8,grip.y+grip.height/2);await page.mouse.up();
  await expect.poll(async()=>Math.round((await page.locator('.studio-editor-controls').boundingBox()).width)).toBe(minimum);
  const closeGrip=await resize.boundingBox();await page.mouse.move(closeGrip.x+closeGrip.width/2,closeGrip.y+closeGrip.height/2);await page.mouse.down();await page.mouse.move(closeGrip.x+closeGrip.width/2+minimum/2,closeGrip.y+closeGrip.height/2);await page.mouse.up();
  await expect(page.locator('.studio-editor-controls')).toBeHidden();await expect(page.getByRole('button',{name:'Design tools',exact:true})).toHaveAttribute('aria-expanded','false');
  await page.getByRole('button',{name:'Design tools',exact:true}).click();await expect(page.locator('.studio-editor-controls')).toBeVisible();await expect.poll(async()=>Math.round((await page.locator('.studio-editor-controls').boundingBox()).width)).toBe(minimum);
  await resize.focus();await page.keyboard.press('ArrowRight');await expect(page.locator('.studio-editor-controls')).toBeHidden();await expect(page.getByRole('button',{name:'Design tools',exact:true})).toBeFocused();await page.getByRole('button',{name:'Design tools',exact:true}).click();
 }
 await page.locator('[data-editor-font-select]').selectOption('mono');
 await page.locator('[data-editor-gallery-view]').selectOption('compact');await expect(canvas.locator('[data-public-artist]')).toHaveAttribute('data-artist-gallery-view','compact');await page.locator('[data-editor-gallery-grain]').click();await expect(canvas.locator('[data-public-artist]')).toHaveAttribute('data-artist-gallery-grain','false');await expect(page.locator('[data-editor-gallery-strength]')).toBeDisabled();await page.locator('[data-editor-gallery-grain]').click();await page.locator('[data-editor-gallery-strength]').fill('0.025');
 for(const selector of ['[data-editor-font-select]','[data-editor-portrait-align]','[data-editor-detail-size]','[data-editor-align=nameAlign]']){
  const arrow=page.locator(selector).locator('..').locator('.ui-inline-dropdown__icon-wrapper');
  await arrow.scrollIntoViewIfNeeded();
  expect(await arrow.evaluate(element=>{const rect=element.getBoundingClientRect();return document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)?.tagName;})).toBe('SELECT');
 }
 await page.locator('[data-editor-align=nameAlign]').selectOption('center');await expect(canvas.locator('[data-artist-name]')).toHaveAttribute('style',/text-align: center/);
 await page.locator('[data-editor-align=biographyAlign]').selectOption('right');await expect(canvas.locator('[data-artist-fields]')).toHaveAttribute('style',/text-align: right/);
 await page.locator('[data-editor-align=sinceAlign]').selectOption('right');await expect(canvas.locator('[data-artist-since]')).toHaveCSS('justify-content','flex-end');
 await page.locator('[data-editor-portrait-size]').fill('240');await page.locator('[data-editor-portrait-align]').selectOption('center');
 await expect(canvas.locator('[data-artist-portrait]')).toHaveAttribute('style',/--artist-portrait-size: 240px/);
 await expect(canvas.locator('[data-artist-portrait]')).toHaveAttribute('style',/justify-self: center/);
 await page.locator('[data-editor-biography-label]').click();await expect(canvas.locator('[data-artist-fields] h2')).toBeHidden();
 await page.locator('[data-editor-since]').click();await expect(canvas.locator('[data-artist-since]')).toBeHidden();
 await page.locator('[data-editor-detail-size]').selectOption('large');await expect(canvas.locator('[data-artist-fields]')).toHaveAttribute('style',/--artist-detail-size: var\(--font-size-h3\)/);
 await expect(canvas.locator('[data-artist-name]')).toHaveAttribute('style',/font-family: var\(--font-mono\)/);
 await expect(page.locator('.studio-editor-toolbar')).not.toContainText('Page editor');
 await page.getByRole('button',{name:'Separator before Biography',exact:true}).click();
 await expect(canvas.locator('[data-artist-fields]')).toHaveAttribute('data-artist-divider','');
 await page.locator('[data-editor-section=biography]').click();await expect(canvas.locator('[data-artist-fields]')).toBeHidden();await page.locator('[data-editor-section=biography]').click();
 await page.getByRole('button',{name:'Reorder Biography',exact:true}).focus();await page.keyboard.press('ArrowDown');
 await expect(page.locator('[data-editor-section-order] > div').first()).toHaveAttribute('data-reorder-id','connections');
 await page.getByRole('button',{name:'Reorder Amazon Music',exact:true}).focus();await page.keyboard.press('ArrowUp');
 await expect(canvas.locator('[data-artist-group=streaming] a').first()).toHaveAttribute('data-artist-link-key','amazon_music');
 await page.getByRole('button',{name:'Save draft',exact:true}).click();
 await expect.poll(()=>savedDesign?.draft?.dividers).toEqual(['biography']);expect(savedDesign.published_design).toBeUndefined();
 expect(savedDesign.draft.order[0]).toBe('connections');expect(savedDesign.draft.linkOrder.streaming).toEqual(['amazon_music','spotify']);
 expect(savedDesign.draft.showcase.music).toEqual(['second-release','example-release']);
 expect(savedDesign.draft.gallery).toEqual({view:'compact',grain:true,grainStrength:0.025});
 expect(savedDesign.draft.presentation).toEqual({portraitSize:240,portraitAlign:'center',biographyLabel:false,since:false,textSize:'large',nameAlign:'center',biographyAlign:'right',sinceAlign:'right'});
 await page.getByRole('button',{name:'Publish design',exact:true}).click();
 await expect.poll(()=>savedDesign?.published_design?.font).toBe('mono');
 await page.getByRole('link',{name:'Search tools and content',exact:true}).click();
 await expect(page).toHaveURL(/\/search\/\?scope=editor/);const toolSearch=page.locator('[data-studio-search-page]');await expect(toolSearch).toHaveAttribute('data-search-ready','true');await expect(page.locator('html')).not.toHaveAttribute('data-page-loading');await toolSearch.getByRole('searchbox').fill('main buttons');await toolSearch.getByRole('link',{name:'Main buttons & links',exact:false}).click();
 await expect(page.locator('[data-editor-selection]')).toHaveText('Main buttons');
 await expect(page.locator('[data-editor-button-label]').first()).toBeFocused();
 await page.locator('[data-editor-button-url]').first().fill('javascript:alert(1)');await expect(page.getByRole('button',{name:'Save draft',exact:true})).toBeDisabled();await expect(page.locator('[data-editor-button-status]')).not.toHaveText('');await page.locator('[data-editor-button-url]').first().fill('#artist-releases');
 await page.getByRole('button',{name:'Add button',exact:true}).click();const secondButton=page.locator('[data-editor-button-row]').nth(1);await secondButton.locator('[data-editor-button-label]').fill('Gallery');await expect(page.locator('[data-editor-save]')).toBeDisabled();await secondButton.locator('[data-editor-button-url]').fill('https://example.test/gallery');await page.locator('[data-editor-save]').click();await expect.poll(()=>savedDesign?.draft?.buttons?.length).toBe(2);expect(savedDesign.draft.buttons[1].label).toBe('Gallery');
 await canvas.getByRole('button',{name:'Reorder Journal',exact:true}).focus();await canvas.getByRole('button',{name:'Reorder Journal',exact:true}).press('ArrowUp');
 await expect(page.locator('[data-editor-profile-tools] [data-navigation-links=menu] [data-link-label]').first()).toHaveValue('Journal');
 await page.keyboard.press('Escape');await expect(page.locator('.studio-editor-controls')).toBeHidden();
 await expect(page.locator('[data-artist-editor]')).toHaveAttribute('data-focus','true');
 await page.getByRole('button',{name:'Exit focus mode',exact:true}).click();await expect(page.locator('.studio-header-frame')).toBeVisible();
});
test('Store prepares private products and collections without activating publication or payments',async({page})=>{
 await mockBackend(page);let prepared=false;const products=[],collections=[],domainRequests=[];
 const creator='a5000000-0000-0000-0000-000000000011',store='a5000000-0000-0000-0000-000000000021';
 await page.route('**/rpc/studio_prepare_store',route=>{prepared=true;return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(store)});});
 for(const table of ['studio_creators','studio_store_drafts','studio_store_products','studio_store_collections','studio_creator_domains'])await page.route('**/rest/v1/'+table+'*',route=>{
  const request=route.request();let body=[];
  if(table==='studio_creators')body=prepared?[{id:creator}]:[];
  else if(table==='studio_store_drafts')body=prepared?[{id:store,creator_id:creator,title:'Private store',introduction:'',status:'draft'}]:[];
  else{
   const rows=table==='studio_store_products'?products:table==='studio_store_collections'?collections:domainRequests;
   if(request.method()==='POST'){const record={...request.postDataJSON(),id:'a5000000-0000-0000-0000-'+String(rows.length+31).padStart(12,'0'),status:table==='studio_creator_domains'?'requested':'draft'};rows.push(record);body={id:record.id};}else body=rows;
  }
  return route.fulfill({status:request.method()==='POST'?201:200,contentType:'application/json',body:JSON.stringify(body)});
 });
 const account=await openAccount(page);await account.locator('[name=email]').fill(user.email);await account.locator('[data-auth-form] [name=password]').fill('Test-password-123');await account.locator('[data-auth-submit]').click();await expect(page.locator('[data-profile-form]')).toBeVisible();
 await page.goto('/store/');await page.getByRole('button',{name:'Prepare a private store',exact:true}).click();await expect(page.getByRole('tab',{name:'Products',exact:true})).toBeVisible();
 await page.getByRole('tab',{name:'Collections',exact:true}).click();await page.getByRole('button',{name:'New collection',exact:true}).click();const collection=page.locator('[data-commerce-editor=collection]');await collection.getByLabel('Collection name').fill('Music');await collection.getByLabel('Collection address').fill('music');await collection.getByRole('button',{name:'Save',exact:true}).click();await expect(page.locator('.system-save-confirmation')).toHaveText('Changes saved.');
 await page.getByRole('tab',{name:'Products',exact:true}).click();await page.getByRole('button',{name:'New product',exact:true}).click();const product=page.locator('[data-commerce-editor=product]');await product.getByLabel('Product name').fill('A score');await product.getByLabel('Product address').fill('a-score');await product.getByLabel('Product type').selectOption('digital');await product.getByLabel('Price (optional)',{exact:true}).fill('2.50');await product.getByRole('combobox',{name:'Currency',exact:true}).selectOption('EUR');await product.getByRole('combobox',{name:'Collection',exact:true}).selectOption(collections[0].id);await product.getByRole('button',{name:'Save',exact:true}).click();await expect(page.locator('[data-commerce-list=product]')).toContainText('A score');
 expect(products[0]).toMatchObject({creator_id:creator,store_id:store,price_minor:250,currency:'EUR',collection_id:collections[0].id});expect(products[0].details.variants).toEqual([]);
 await expect(page.getByRole('tab',{name:'Domains',exact:true})).toHaveCount(0);await expect(page.locator('[data-commerce-domain]')).toHaveCount(0);expect(domainRequests).toHaveLength(0);
 await page.getByRole('tab',{name:'Finance',exact:true}).click();await expect(page.locator('#store-finance')).toContainText('Commerce payments and withdrawals are not active.');await expect(page.getByRole('button',{name:/Withdraw|Publish|Checkout/})).toHaveCount(0);
 expect(await page.locator('body').evaluate(element=>element.scrollWidth<=innerWidth)).toBe(true);
 await page.reload();await expect(page.getByRole('tab',{name:'Finance',exact:true})).toHaveAttribute('aria-selected','true');
});
test('Domains separates website and store settings with keyboard tabs and private requests',async({page})=>{
 await mockBackend(page);let creator=null;const domains=[],calls=[];
 await page.route('**/rest/v1/studio_creators*',route=>route.fulfill({json:creator?{id:creator}:null}));
 await page.route('**/rest/v1/studio_creator_domains*',route=>{if(route.request().method()==='DELETE'){const match=new URL(route.request().url()).searchParams.get('id')?.slice(3),index=domains.findIndex(item=>item.id===match);const removed=domains.splice(index,1);return route.fulfill({json:removed});}return route.fulfill({json:domains});});
 await page.route('**/rpc/studio_request_domain',route=>{const body=route.request().postDataJSON();calls.push(body);creator='a5000000-0000-0000-0000-000000000011';domains.push({...body,id:'domain-'+domains.length,status:'requested',verified_at:null,tls_ready:false,is_primary:false});return route.fulfill({json:'saved-request'});});
 const account=await openAccount(page);await account.locator('[name=email]').fill(user.email);await account.locator('[data-auth-form] [name=password]').fill('Test-password-123');await account.locator('[data-auth-submit]').click();await expect(page.locator('[data-profile-form]')).toBeVisible();
 await expect(page.locator('a[href="/store/#store-domains"]')).toHaveCount(0);
 await page.goto('/settings/#domains');const website=page.locator('[data-domain-panel=profile]'),store=page.locator('[data-domain-panel=store]');await expect(website).toBeVisible();await expect(store).toBeHidden();
 await website.getByText('Connection steps',{exact:true}).click();await expect(website).toContainText('Verify ownership');await expect(website).toContainText('Connect hosting');
 await website.getByLabel('Domain',{exact:true}).fill('WWW.Creator.com');await website.getByRole('button',{name:'Add domain',exact:true}).click();await expect(website).toContainText('www.creator.com');expect(calls[0]).toEqual({surface:'profile',hostname:'www.creator.com'});
 await page.getByRole('tab',{name:'Website',exact:true}).focus();await page.keyboard.press('ArrowRight');await expect(store).toBeVisible();await expect(website).toBeHidden();expect(new URL(page.url()).hash).toBe('#domains');
 await store.getByLabel('Domain',{exact:true}).fill('shop.creator.com');await store.getByRole('button',{name:'Add domain',exact:true}).click();await expect(store).toContainText('shop.creator.com');expect(calls[1]).toEqual({surface:'store',hostname:'shop.creator.com'});
 await store.getByRole('button',{name:'Cancel request',exact:true}).click();await expect(store).not.toContainText('shop.creator.com');await expect(store).toContainText('No custom domain');
 expect(await page.locator('body').evaluate(element=>element.scrollWidth<=innerWidth)).toBe(true);
});
test('Revenue Shares saves exact proposals and prepares invitations without activating rights',async({page})=>{
 await mockBackend(page);const tables={studio_contributor_roles:[{id:'producer',family:'production',label:'Producer'}],studio_contributors:[],studio_contributions:[],studio_share_proposals:[],studio_share_versions:[],studio_share_invitations:[],studio_agreement_versions:[],studio_share_audit_events:[],studio_artist_portfolio:[{id:'project-fixture',kind:'project',details:{title:'Project from details'}}],studio_release_drafts:[{id:'release-fixture',title:'Test release',metadata:{tracks:[]}}]};let proposed;
 for(const [table,rows]of Object.entries(tables))await page.route('**/rest/v1/'+table+'*',route=>{if(table==='studio_artist_portfolio')expect(new URL(route.request().url()).searchParams.get('select')).toBe('id,details,kind');return route.fulfill({json:rows});});
 await page.route('**/rpc/studio_share_claim_invitations',route=>route.fulfill({json:null}));
 await page.route('**/rpc/studio_share_create_workspace',route=>route.fulfill({json:'workspace-fixture'}));
 await page.route('**/rpc/studio_share_add_contribution',route=>{const body=route.request().postDataJSON();tables.studio_contributors.push({id:'person',display_name:body.display_name,account_id:null});tables.studio_contributions.push({id:'contribution',workspace_id:body.workspace,contributor_id:'person',role_id:body.role,custom_role:''});return route.fulfill({json:'contribution'});});
 await page.route('**/rpc/studio_share_propose',route=>{proposed=route.request().postDataJSON();tables.studio_share_proposals.push({id:'proposal',workspace_id:'workspace-fixture',contribution_id:'contribution',status:'draft',current_version_id:'version'});tables.studio_share_versions.push({id:'version',proposal_id:'proposal',version_number:1,percentage_bps:proposed.percentage_bps,scope:proposed.scope,track_ids:[],effective_start:proposed.effective_start,effective_end:null});return route.fulfill({json:'proposal'});});
 await page.route('**/rpc/studio_share_prepare_invitation',route=>{expect(route.request().postDataJSON()).toEqual({proposal:'proposal',authority_declared:true});tables.studio_share_invitations.push({id:'invitation',version_id:'version',status:'ready',sent_at:null});return route.fulfill({json:'invitation'});});
 const account=await openAccount(page);await account.locator('[name=email]').fill(user.email);await account.locator('[data-auth-form] [name=password]').fill('Test-password-123');await account.locator('[data-auth-submit]').click();await expect(page.locator('[data-profile-form]')).toBeVisible();
 await page.goto('/shares/');await expect(page.getByRole('heading',{name:'Revenue Shares',exact:true})).toBeVisible();await page.locator('[data-share-work] select').selectOption('release:release-fixture');await page.getByRole('button',{name:'Open workspace',exact:true}).click();
 const contribution=page.locator('[data-share-contribution]');await contribution.getByLabel('Public / professional name').fill('Collaborator');await contribution.getByLabel('Invitation email').fill('collaborator@example.test');await contribution.getByRole('combobox',{name:'Role',exact:true}).selectOption('producer');await contribution.getByRole('button',{name:'Add contribution',exact:true}).click();await expect(page.locator('[data-share-contributions]')).toContainText('Collaborator');
 const proposal=page.locator('[data-share-proposal]');await proposal.getByLabel('Contributor and role').selectOption('contribution');await proposal.getByLabel('Proposed share (%)').fill('12.34');await proposal.getByLabel('Effective from').fill('2026-11-01');await proposal.getByRole('button',{name:'Save proposal',exact:true}).click();await expect(page.locator('[data-share-proposals]')).toContainText('Draft');expect(proposed.percentage_bps).toBe(1234);expect(proposed.scope).toBe('release');
 await page.locator('[data-share-proposals] input[type=checkbox]').check();await page.getByRole('button',{name:'Prepare invitation',exact:true}).click();await expect(page.locator('[data-share-proposals]')).toContainText('delivery pending');await expect(page.getByRole('button',{name:/Activate|Withdraw|Send payment/})).toHaveCount(0);
 expect(await page.locator('body').evaluate(element=>element.scrollWidth<=innerWidth)).toBe(true);
});
test('Store backend unavailability does not simulate a shop or expose an unusable editor',async({page})=>{
 await mockBackend(page);const account=await openAccount(page);await account.locator('[name=email]').fill(user.email);await account.locator('[data-auth-form] [name=password]').fill('Test-password-123');await account.locator('[data-auth-submit]').click();await expect(page.locator('[data-profile-form]')).toBeVisible();
 await page.route('**/rest/v1/studio_creators*',route=>route.fulfill({status:404,contentType:'application/json',body:'{"message":"Unavailable"}'}));
 await page.goto('/store/');await expect(page.locator('[data-commerce-status]')).toHaveText('Store preparation is not connected yet. Your existing shop has not changed.');await expect(page.locator('[data-commerce-controls]')).toBeHidden();await expect(page.locator('[data-commerce-prepare]')).toBeHidden();
});
test('Studio reuses magnetic navigation for drag collapse and reopening',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await mockBackend(page);await signInFixture(page);await page.goto('/profile/');
 const handle=page.getByRole('separator',{name:'Resize navigation',exact:true}),rail=page.locator('.studio-platform-rail');
 if(!test.info().project.name.endsWith('desktop')){await expect(handle).toBeHidden();return;}
 await expect(handle).toBeVisible();expect((await rail.boundingBox()).x).toBe(0);const maximum=await rail.evaluate(el=>el.getBoundingClientRect().width),iconLeft=await rail.locator('.studio-platform-group a img').first().evaluate(el=>el.getBoundingClientRect().left);
 expect(Math.abs((await page.locator('.studio-brand').boundingBox()).x-iconLeft)).toBeLessThanOrEqual(1);
 let box=await handle.boundingBox();await page.mouse.move(box.x+box.width/2,box.y+100);await page.mouse.down();await page.mouse.move(0,box.y+100,{steps:12});await page.mouse.up();await expect(page.locator('html')).toHaveAttribute('data-studio-rail','closed');
 const balance=await rail.evaluate(el=>{const icon=el.querySelector('.studio-platform-group a img').getBoundingClientRect(),bounds=el.getBoundingClientRect();return Math.abs((icon.left-bounds.left)-(bounds.right-icon.right));});expect(balance).toBeLessThanOrEqual(1.1);expect(Math.abs(await rail.locator('.studio-platform-group a img').first().evaluate(el=>el.getBoundingClientRect().left)-iconLeft)).toBeLessThanOrEqual(1);
 box=await handle.boundingBox();await page.mouse.move(box.x+box.width/2,box.y+100);await page.mouse.down();await page.mouse.move(maximum,box.y+100,{steps:12});await page.mouse.up();await expect(page.locator('html')).toHaveAttribute('data-studio-rail','open');
 await expect(rail.locator('.studio-platform-group a span').first()).toHaveCSS('white-space','nowrap');
});
test('released catalogue keeps artwork spacing and exposes complete release and track details',async({page})=>{
 await mockBackend(page);
 await page.route('**/rest/v1/studio_artist_handles*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify([{approved_username:'testartist'}])}));
 await page.route('https://artanrecords.com/assets/data/artists/platform.json',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({routes:{fixture:'testartist'}})}));
 const links=[{platform:'amazonMusic',label:'Amazon Music',url:'https://music.amazon.com/albums/test'},{platform:'youtubeMusic',label:'YouTube Music',url:'https://music.youtube.com/watch?v=test'}];
 await page.route('https://artanrecords.com/assets/data/music/releases.json',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({items:[{id:'fixture',artistId:'fixture',title:'Released album',status:'Released',type:'Album',releaseDate:'2026-10-24',cover:{src:'assets/fixture.png'},productionProcess:'Recorded at the piano.',releaseInformation:'Released with permission.',credits:'Piano: Artist',links,tracks:[{title:'Opening',duration:'3:20',isrc:'USABC2600001',story:'A track story.',links}]}]})}));
 await page.route('https://artanrecords.com/assets/fixture.png',route=>route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aDV8AAAAASUVORK5CYII=','base64')}));
 const account=await openAccount(page);await account.locator('[name=email]').fill(user.email);await account.locator('[data-auth-form] [name=password]').fill('Test-password-123');await account.locator('[data-auth-submit]').click();await expect(page.locator('[data-profile-form]')).toBeVisible();
 await page.goto('/releases/');await expect(page.locator('.ui-loading-surface')).toBeHidden();const card=page.locator('.studio-published-release');await expect(card.getByRole('heading',{name:'Released album',exact:true})).toBeVisible();
 const gap=await card.evaluate(el=>{const image=el.querySelector(':scope > img').getBoundingClientRect(),copy=el.querySelector('.studio-release-copy').getBoundingClientRect();return copy.top-image.bottom;});expect(gap).toBeGreaterThanOrEqual(24);
 await card.locator('summary').click();await expect(card).toContainText('Recorded at the piano.');await expect(card).toContainText('Released with permission.');await expect(card).toContainText('USABC2600001');await expect(card).toContainText('A track story.');
 await expect(card.getByRole('link',{name:'Amazon Music'}).first().locator('img')).toHaveAttribute('src','/app/icons/amazon_music.svg');await expect(card.getByRole('link',{name:'YouTube Music'}).first().locator('img')).toHaveAttribute('src','/app/icons/youtube_music.svg');
});
test('artist content edits stay private unless a specific field is shared',async({page})=>{
 const requests=await mockBackend(page),account=await openAccount(page);await account.locator('[name=email]').fill(user.email);await account.locator('[data-auth-form] [name=password]').fill('Test-password-123');await account.locator('[data-auth-submit]').click();
 await page.getByRole('tab',{name:'Artist content',exact:true}).click();const card=page.locator('.studio-content-card').filter({has:page.getByRole('heading',{name:'About',exact:true})});await card.getByRole('button',{name:'Edit'}).click();
 const dialog=page.getByRole('dialog',{name:'Edit artist content'});await dialog.getByLabel('Other names',{exact:true}).fill('Stage name');await dialog.getByLabel('Born',{exact:true}).fill('1990-01-01');await dialog.getByRole('button',{name:'Save',exact:true}).click();await expect(dialog).toBeHidden();
 const saved=requests.find(item=>item.path.endsWith('/rpc/studio_save_artist_content')).body.value;expect(saved.born).toBe('1990-01-01');expect(saved.visibility.born).toBe(false);expect(saved.visibility.other_names).toBe(false);
 await expect(page.locator('.system-save-confirmation')).toHaveText('About saved.');
});
test('artist graphics isolate their tab and save explicit palette visibility',async({page})=>{
 const requests=await mockBackend(page),dialog=await openAccount(page);
 await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();
 await expect(page.locator('[data-profile-form]')).toBeVisible();
 await page.getByRole('tab',{name:'Graphics',exact:true}).click();
 const form=page.locator('[data-graphics-form]');await expect(form).toBeVisible();await expect(page.locator('html')).not.toHaveAttribute('data-page-loading');await expect(page.locator('[data-profile-form]')).toBeHidden();
 await expect(form.locator('[data-colour-swatch]')).toHaveCount(2);await expect(form.locator('summary')).toHaveCount(0);
 await form.getByRole('button',{name:'Custom colour'}).click();await form.getByLabel('Artist colour hex code').fill('#123456');
 await form.getByRole('combobox',{name:'Assign colour',exact:true}).selectOption('icons');
 await expect(form.getByLabel('Choose artist colour')).toHaveValue('#123456');
 await expect(form.locator('[data-colour-swatch]')).toHaveCount(1);await expect(form.locator('[data-colour-swatch]')).toHaveAttribute('data-colour-swatch','#123456');
 await expect(form.locator('.studio-color-field')).toHaveCSS('display','grid');await expect(form.getByRole('button',{name:'Remove colour'})).toHaveText('');
 const colours=page.getByRole('dialog',{name:'Custom artist colours'});await expect(colours).toBeVisible();await expect(colours.getByRole('button',{name:'Close custom colours'}).locator('.global-close-button__line')).toHaveCount(2);
 const headings=colours.locator('.studio-colour-column-headings');
 if(page.viewportSize().width<=1024)await expect(headings).toBeHidden();else{
  const labels=await headings.locator('span').all(),inputs=[colours.getByLabel('Artist colour hex code'),colours.getByRole('combobox',{name:'Assign colour',exact:true})];
  for(let index=0;index<2;index++)expect(Math.abs((await labels[index].boundingBox()).x-(await inputs[index].boundingBox()).x)).toBeLessThan(1);
 }
 expect(await colours.evaluate(el=>getComputedStyle(el,'::backdrop').backdropFilter)).not.toBe('none');
 if(test.info().project.name==='chromium-desktop')await page.screenshot({path:'/tmp/studio-graphics-refined-proof.png'});
 await colours.getByRole('button',{name:'Close custom colours'}).click();await expect(colours).toBeHidden();await expect(form.getByRole('button',{name:'Custom colour'})).toBeFocused();
 await form.getByLabel('Share my artist colours').check();await form.getByRole('button',{name:'Save',exact:true}).click();
 await expect(page.locator('.system-save-confirmation')).toHaveText('Graphics saved.');
 expect(requests.find(item=>item.path.endsWith('/rpc/studio_save_artist_graphics_v2')).body).toEqual({colors:['#123456'],assignments:{icons:0,header_fade:null,header_ribbon:null,logo:null,name:null,biography:null,details:null,headings:null,tabs:null,separators:null,copyright:null},share_logo:false,share_palette:true});
 await form.getByRole('button',{name:'Edit #123456'}).click();await colours.getByRole('button',{name:'Remove colour'}).click();await colours.getByRole('button',{name:'Close custom colours'}).click();await expect(form.locator('[data-colour-swatch]')).toHaveCount(2);await expect(form.getByRole('button',{name:'Use black'})).toBeVisible();await expect(form.getByRole('button',{name:'Use white'})).toBeVisible();
 await form.getByRole('button',{name:'Custom colour'}).click();for(let index=1;index<12;index++)await colours.locator('[data-add-color]').click();
 await expect(colours.locator('.studio-color-field')).toHaveCount(12);await expect(colours.locator('[data-add-color]')).toBeDisabled();
 const assignments=colours.getByRole('combobox',{name:'Assign colour',exact:true});
 await assignments.nth(0).selectOption('icons');await expect(assignments.nth(1).locator('option[value=icons]')).toHaveAttribute('disabled','');
 await assignments.nth(1).selectOption('logo');await expect(assignments.nth(2).locator('option[value=logo]')).toHaveAttribute('disabled','');
 await assignments.nth(0).selectOption('header');await expect(assignments.nth(2).locator('option[value=fade]')).toHaveAttribute('disabled','');await expect(assignments.nth(2).locator('option[value=ribbon]')).toHaveAttribute('disabled','');
 expect(await colours.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 expect(await colours.locator('.studio-color-field').evaluateAll(rows=>rows.map(row=>row.dataset.colourRole))).toEqual(Array.from({length:12},(_,index)=>'primary-'+(index+1)));
 const picker=colours.getByLabel('Choose artist colour').first();await expect(picker).toHaveCSS('border-radius','50%');expect(await picker.evaluate(input=>input.closest('label'))).toBeNull();
 await colours.getByRole('button',{name:'Close custom colours'}).click();
 await expect(page.locator('body')).toHaveJSProperty('scrollWidth',await page.locator('body').evaluate(node=>node.clientWidth));
});
test('artist logos reject active SVG and export safe artwork without distortion',async({page})=>{
 const requests=await mockBackend(page),dialog=await openAccount(page);
 await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();
 await expect(page.locator('[data-profile-form]')).toBeVisible();await page.getByRole('tab',{name:'Graphics',exact:true}).click();
 const form=page.locator('[data-graphics-form]'),input=form.locator('[name=logo]');
 const logoDialog=page.getByRole('dialog',{name:'Preview logo'});
 await input.setInputFiles({name:'unsafe.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')});
 await expect(logoDialog).toBeVisible();await expect(logoDialog.getByRole('alert')).toContainText('vector shapes only');await expect(logoDialog.getByRole('button',{name:'Use logo',exact:true})).toBeDisabled();
 await logoDialog.getByRole('button',{name:'Close logo preview'}).click();await expect(logoDialog).toBeHidden();await expect(form.getByRole('button',{name:'Edit',exact:true})).toBeFocused();
 await input.setInputFiles({name:'fixture.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" width="200" height="100" viewBox="0 0 200 100" inkscape:version="1.4"><sodipodi:namedview pagecolor="#505050"/><metadata>Private editor description</metadata><g style="stroke-width:0.5"><rect x="20" y="20" width="100" height="50" style="font-family:Example;fill:#917c6f;fill-opacity:1;stroke-width:0.5"/></g></svg>')});
 await expect(logoDialog).toBeVisible();await expect(logoDialog.locator('[data-logo-candidate]')).toHaveCount(2);await expect(logoDialog.locator('[data-logo-candidate]').first()).toHaveJSProperty('naturalWidth',100);await expect(logoDialog.locator('[data-logo-candidate]').first()).toHaveJSProperty('naturalHeight',50);await expect(form.locator('[data-logo-preview]')).toBeHidden();
 expect(await logoDialog.locator('[data-logo-candidate]').first().evaluate(image=>{const canvas=document.createElement('canvas');canvas.width=200;canvas.height=100;const context=canvas.getContext('2d');context.drawImage(image,0,0);return [...context.getImageData(40,40,1,1).data];})).toEqual([145,124,111,255]);
 await expect(logoDialog.locator('.global-close-button__line')).toHaveCount(2);await expect(logoDialog.locator('.global-close-button')).not.toHaveClass(/ui-button/);await expect(logoDialog.locator('.global-close-button')).toHaveCSS('background-color','rgba(0, 0, 0, 0)');expect(await logoDialog.evaluate(el=>getComputedStyle(el,'::backdrop').backdropFilter)).not.toBe('none');await expect(logoDialog.locator('[data-logo-backdrop=light]')).toHaveCSS('background-color','rgb(255, 255, 255)');await expect(logoDialog.locator('[data-logo-backdrop=dark]')).toHaveCSS('background-color','rgb(0, 0, 0)');
 expect(requests.filter(item=>item.method==='POST'&&item.path.includes('/object/studio-logos/'))).toHaveLength(0);
 if(test.info().project.name==='chromium-desktop')await page.screenshot({path:'/tmp/studio-logo-preview-dialog.png'});
 await logoDialog.getByRole('button',{name:'Use logo',exact:true}).click();await expect(logoDialog).toBeHidden();
 await expect(form.locator('[data-logo-preview]')).toBeVisible();await expect(form.locator('[data-logo-preview]')).toHaveJSProperty('naturalWidth',100);await expect(form.locator('[data-logo-preview]')).toHaveJSProperty('naturalHeight',50);
 await form.getByRole('button',{name:'Edit',exact:true}).click();await expect(logoDialog).toBeVisible();await expect(logoDialog.locator('[data-logo-candidate]').first()).toHaveJSProperty('naturalWidth',100);await logoDialog.getByRole('button',{name:'Use logo',exact:true}).click();await expect(logoDialog).toBeHidden();
 await form.getByRole('button',{name:'Save',exact:true}).click();await expect(page.locator('.system-save-confirmation')).toHaveText('Graphics saved.');
 expect(requests.filter(item=>item.method==='POST'&&item.path.includes('/object/studio-logos/')).map(item=>item.path.split('/').at(-1))).toEqual(['source','logo']);
 const retained=await form.locator('[data-logo-preview]').getAttribute('src');await input.setInputFiles({name:'replacement.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="20" fill="white"/></svg>')});await expect(logoDialog.getByRole('button',{name:'Use logo',exact:true})).toBeEnabled();await page.keyboard.press('Escape');await expect(logoDialog).toBeHidden();await expect(form.locator('[data-logo-preview]')).toHaveAttribute('src',retained);
 const png=async opaque=>Buffer.from(await page.evaluate(opaque=>{const canvas=document.createElement('canvas');canvas.width=300;canvas.height=150;const context=canvas.getContext('2d');context.fillStyle='white';context.fillRect(0,0,opaque?300:100,opaque?150:50);return canvas.toDataURL('image/png').split(',')[1];},opaque),'base64');
 await input.setInputFiles({name:'transparent.png',mimeType:'image/png',buffer:await png(false)});await expect(logoDialog.getByRole('button',{name:'Use logo',exact:true})).toBeEnabled();await expect(logoDialog.locator('[data-logo-candidate]').first()).toHaveJSProperty('naturalWidth',100);await page.keyboard.press('Escape');
 await input.setInputFiles({name:'opaque.png',mimeType:'image/png',buffer:await png(true)});await expect(logoDialog.getByRole('alert')).toContainText('transparent background');await expect(logoDialog.getByRole('button',{name:'Use logo',exact:true})).toBeDisabled();await logoDialog.getByRole('button',{name:'Close logo preview'}).click();await expect(form.locator('[data-logo-preview]')).toHaveAttribute('src',retained);
 for(const vector of ['<rect width="10" height="10" style="fill:url(https://external.example/logo)"/>','<image href="https://external.example/logo"/>','<foreignObject><div xmlns="http://www.w3.org/1999/xhtml">unsafe</div></foreignObject>']){await input.setInputFiles({name:'external.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">'+vector+'</svg>')});await expect(logoDialog.getByRole('alert')).not.toBeEmpty();await expect(logoDialog.getByRole('button',{name:'Use logo',exact:true})).toBeDisabled();await logoDialog.getByRole('button',{name:'Close logo preview'}).click();}
});
test('profile saves show shared feedback and text fields resize only vertically',async({page})=>{
  const requests=await mockBackend(page);
  const account=await openAccount(page);await account.locator('[name=email]').fill(user.email);await account.locator('[data-auth-form] [name=password]').fill('Test-password-123');await account.locator('[data-auth-submit]').click();
  const form=page.locator('[data-profile-form]');await expect(form).toBeVisible();await expect(page.locator('html')).not.toHaveAttribute('data-page-loading');
  await expect(form.locator('textarea')).toHaveCSS('resize','none');
  const biography=form.locator('[name=biography]');await expect(biography).toHaveAttribute('maxlength','250');
  await biography.fill('A'.repeat(200));await expect(form.locator('[data-biography-counter]')).toHaveAttribute('data-character-state','warning');
  await expect(form.locator('[data-biography-counter]')).toHaveAttribute('aria-label','200 of 250 characters');
  await expect(form.locator('[data-media-visibility]')).toHaveCSS('border-top-width','0px');
  await expect(form.locator('[data-signout],[data-reset-password]')).toHaveCount(0);
  await expect(form.locator('[name=contact_phone],[name=email]')).toHaveCount(0);
  await form.locator('[name=artist_name]').fill('Test artist');
  await form.locator('[type=submit]').click();
  const feedback=page.locator('.system-save-confirmation');await expect(feedback).toHaveText('Profile saved.');await expect(feedback).toHaveAttribute('data-visible','true');await expect(feedback).toHaveAttribute('data-visible','false',{timeout:6500});
  const update=requests.findLast(request=>request.path.endsWith('/studio_profiles')&&request.method!=='GET');expect(update.body).not.toHaveProperty('contact_phone');
});
test('concert drafts save separately from explicit publication and cancellation',async({page})=>{
 const requests=await mockBackend(page),dialog=await openAccount(page);
 await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();
 await expect(page.locator('[data-profile-form]')).toBeVisible();
 await page.goto('/concerts/');const root=page.locator('[data-concerts]');await expect(page.locator('html')).not.toHaveAttribute('data-page-loading','true',{timeout:15000});await expect(root.locator('[data-concert-controls]')).toBeVisible();
 await root.locator('[name=title]').fill('Piano night');await root.locator('[name=starts_at]').fill('2026-12-01T20:00');await root.locator('[name=timezone]').fill('Europe/Berlin');await root.locator('[name=venue]').fill('Concert hall');await root.locator('[name=city]').fill('Berlin');await root.locator('[name=country]').fill('DE');
 await root.getByRole('button',{name:'Save',exact:true}).click();await expect(page.locator('.system-save-confirmation')).toHaveText('Concert saved.');
 expect(requests.some(row=>row.path.endsWith('/rpc/studio_set_concert_status'))).toBe(false);
 await root.getByRole('button',{name:'Publish concert',exact:true}).click();await expect(root.locator('[data-concert-status]')).toHaveText('Concert: published.');
 await root.getByRole('button',{name:'Cancel concert',exact:true}).click();await expect(root.locator('[data-concert-status]')).toHaveText('Concert: cancelled.');
 await root.getByRole('button',{name:'Return to draft',exact:true}).click();await expect(root.locator('[data-concert-status]')).toHaveText('Concert: draft.');
 const saved=requests.find(row=>row.path.endsWith('/studio_concerts')&&row.method==='POST');expect(saved.body.starts_at).toBe('2026-12-01T19:00:00.000Z');expect(saved.body.status).toBeUndefined();
});
test('album preparation selects track count and single preparation permits only one track',async({page})=>{
 await mockBackend(page);const dialog=await openAccount(page);await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();await expect(page.locator('[data-profile-form]')).toBeVisible();
 await page.goto('/releases/#release-drafts');await page.locator('[data-release-type=Single]').click();const form=page.locator('[data-release-metadata] form');await form.locator('[data-release-step=details] [name=title]').fill('Test release');await expect(form.locator('[data-track]')).toHaveCount(1);await expect(form.locator('[data-add-track]')).toBeDisabled();
 await form.locator('[name=type]').selectOption('Album');await expect(form.locator('[data-track]')).toHaveCount(2);
 await form.locator('[data-track-count]').fill('3');await form.locator('[data-track-count]').press('Tab');await expect(form.locator('[data-track]')).toHaveCount(3);
 await form.locator('[data-release-go=tracks]').click();await form.locator('[data-add-track]').click();await expect(form.locator('[data-track]')).toHaveCount(4);await expect(form.locator('[data-add-track] img')).toHaveAttribute('src',/\/app\/icons\//);
 await form.locator('[data-release-go=details]').click();page.once('dialog',dialog=>dialog.accept());await form.locator('[name=type]').selectOption('Single');await expect(form.locator('[data-track]')).toHaveCount(1);await expect(form.locator('[data-track-count]')).toHaveValue('1');await expect(form.locator('[data-add-track]')).toBeDisabled();
});
test('profile tabs isolate sections, retain the selected address and use standard rail icons',async({page,isMobile})=>{
  await mockBackend(page);
  const account=await openAccount(page);await account.locator('[name=email]').fill(user.email);await account.locator('[data-auth-form] [name=password]').fill('Test-password-123');await account.locator('[data-auth-submit]').click();
  const profile=page.getByRole('tab',{name:'Profile',exact:true});
  const catalogue=page.getByRole('tab',{name:'Links & catalogue',exact:true});
  await expect(profile).toHaveAttribute('aria-selected','true');
  await expect(page.locator('#profile-catalogue')).toBeHidden();
  await expect(page.locator('#profile-publication')).toBeHidden();
  await catalogue.click();
  await expect(page.locator('#profile-details')).toBeHidden();
  await expect(page.locator('#profile-catalogue')).toBeVisible();
  expect(Number(await catalogue.evaluate(el=>getComputedStyle(el).opacity))).toBeGreaterThan(Number(await profile.evaluate(el=>getComputedStyle(el).opacity)));
  await expect(catalogue).toHaveCSS('align-items','center');
  await catalogue.press('ArrowRight');
  await expect(page.getByRole('tab',{name:'Website',exact:true})).toBeFocused();
  await page.getByRole('tab',{name:'Website',exact:true}).press('ArrowRight');
  await expect(page.getByRole('tab',{name:'Publication',exact:true})).toBeFocused();
  await expect(page.locator('#profile-publication')).toBeVisible();
  await expect(page.locator('#profile-catalogue')).toBeHidden();
  await page.reload();
  await expect(page.getByRole('tab',{name:'Publication',exact:true})).toHaveAttribute('aria-selected','true');
  await expect(page.locator('#profile-details')).toBeHidden();
  if(!isMobile&&await page.locator('[data-platform-rail-toggle]').isVisible()){
    const toggle=await page.locator('[data-platform-rail-toggle] img').boundingBox();
    const item=await page.locator('.studio-platform-group a .studio-icon').first().boundingBox();
    expect(toggle.width).toBe(item.width);expect(toggle.height).toBe(item.height);
  }
});
test('shared portrait editor crops only after confirmation and preserves the camera size',async({page})=>{
  await mockBackend(page);
  await page.addInitScript(()=>{const encode=HTMLCanvasElement.prototype.toBlob;HTMLCanvasElement.prototype.toBlob=function(callback,...args){return encode.call(this,blob=>{window.__testCrop={width:this.width,height:this.height,type:blob?.type};callback(blob);},...args);};});
  let releaseListings;const listingsReady=new Promise(resolve=>{releaseListings=resolve;});
  await page.route('**/storage/v1/object/list/**',async route=>{await listingsReady;await route.fulfill({status:200,contentType:'application/json',body:'[]'});});
  let uploads=0;
  await page.route('**/storage/v1/object/studio-avatars/**',async route=>{
    uploads++;expect(route.request().method()).toBe('POST');
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({Key:id+'/avatar'})});
  });
  await page.route('**/storage/v1/object/sign/studio-avatars/**',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({signedURL:'/object/sign/studio-avatars/'+id+'/avatar?token=fixture'})}));
  const account=await openAccount(page);await account.locator('[name=email]').fill(user.email);await account.locator('[data-auth-form] [name=password]').fill('Test-password-123');await account.locator('[data-auth-submit]').click();
  await expect(page.locator('.ui-loading-surface')).toBeVisible();
  releaseListings();
  await expect(page.locator('[data-profile-form]')).toBeVisible({timeout:15000});
  const avatar=await page.locator('.studio-avatar').boundingBox(),header=await page.locator('.studio-profile-header').boundingBox();
  expect(avatar.width).toBeGreaterThan(90);expect(Math.abs(avatar.width-avatar.height)).toBeLessThan(1);expect(avatar.y).toBeGreaterThan(header.y+header.height);
  const photoAction=page.getByRole('button',{name:'Change profile photograph',exact:true});await expect(photoAction).not.toHaveClass(/ui-button/);await expect(photoAction).toHaveClass(/profile-media-action/);expect((await photoAction.boundingBox()).width).toBeLessThan(30);
  const camera=await page.locator('.studio-avatar .studio-photo-action .studio-icon').boundingBox();expect(camera.width).toBeLessThan(30);await expect(photoAction.locator('img')).toHaveClass(/ui-icon-theme-aware/);
  await page.getByRole('button',{name:'Change profile photograph',exact:true}).click();
  const editor=page.getByRole('dialog',{name:'Edit Profile Image',exact:true});await expect(editor).toBeVisible();
  const titleBox=await editor.getByRole('heading').boundingBox(),closeBox=await editor.getByRole('button',{name:'Close image editor'}).boundingBox();expect(closeBox.x).toBeGreaterThan(titleBox.x+titleBox.width);
  await editor.getByRole('button',{name:'Close image editor'}).click();expect(uploads).toBe(0);
  const image=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=300;canvas.height=180;const c=canvas.getContext('2d');c.fillStyle='#d2691e';c.fillRect(0,0,150,180);c.fillStyle='#006b54';c.fillRect(150,0,150,180);return canvas.toDataURL('image/png').split(',')[1];});
  await page.locator('[name=photo]').setInputFiles({name:'crop-test.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')});await expect(editor).toBeVisible();
  await editor.getByRole('slider',{name:'Crop zoom'}).fill('1.8');await editor.getByRole('combobox',{name:'Image filter'}).selectOption('mono');await expect(editor.locator('[data-profile-media-editor-filter-label]')).toHaveText('Mono');
  expect(uploads).toBe(0);await editor.getByRole('button',{name:'Save',exact:true}).click();await expect(editor).toBeHidden();expect(uploads).toBe(1);await expect(page.locator('[data-profile-status]')).toHaveText('Profile photograph saved privately.');
  expect(await page.evaluate(()=>window.__testCrop)).toEqual({width:1024,height:1024,type:'image/jpeg'});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  await page.getByRole('button',{name:'Change header image',exact:true}).click();await expect(page.getByRole('dialog',{name:'Edit Header Image',exact:true})).toBeVisible();await page.getByRole('button',{name:'Close image editor'}).click();
  await page.screenshot({path:test.info().outputPath('portrait-over-header.png')});
});
test('empty artist portrait has a themed circular surface without overlapping its header',async({page})=>{
 await mockBackend(page);await signInFixture(page);await page.goto('/profile/');await expect(page.locator('[data-profile-form]')).toBeVisible();
 const avatar=page.locator('.studio-avatar'),header=page.locator('.studio-profile-header');await expect(avatar.locator('[data-avatar-placeholder]')).toBeVisible();
 for(const theme of ['light','dark']){await page.evaluate(theme=>{document.documentElement.dataset.themeEffective=theme;},theme);const style=await avatar.evaluate(el=>{const actual=getComputedStyle(el),reference=document.createElement('div');reference.style.cssText='background:var(--control-bg-hover);border:var(--border-width-hairline) solid var(--cv-border);border-radius:var(--radius-circle)';el.append(reference);const expected=getComputedStyle(reference),result={background:actual.backgroundColor,expectedBackground:expected.backgroundColor,border:actual.borderTopColor,expectedBorder:expected.borderTopColor,borderWidth:parseFloat(actual.borderTopWidth),radius:actual.borderTopLeftRadius,expectedRadius:expected.borderTopLeftRadius,width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height};reference.remove();return result;});expect(style.background).toBe(style.expectedBackground);expect(style.border).toBe(style.expectedBorder);expect(style.borderWidth).toBeGreaterThan(0);expect(style.radius).toBe(style.expectedRadius);expect(style.width).toBe(style.height);}
 const cover=await header.boundingBox(),portrait=await avatar.boundingBox();expect(portrait.y).toBeGreaterThanOrEqual(cover.y+cover.height);await expect(avatar.getByRole('button',{name:'Change profile photograph',exact:true})).toBeEnabled();if(test.info().project.name==='chromium-desktop'){await avatar.scrollIntoViewIfNeeded();await page.screenshot({path:'/tmp/studio-profile-portrait.png'});}
});
test('notification history can be acknowledged without deleting records',async({page})=>{
 await mockBackend(page);let read=false,failed=false;const rows=[1,2].map(n=>({id:'notice-'+n,account_id:user.id,kind:'agreement',status:'archived',message:'Previous own agreement '+n,created_at:'2026-11-01T00:00:00Z'}));
 await page.route('**/rest/v1/studio_notifications*',route=>{expect(new URL(route.request().url()).searchParams.get('account_id')).toBe('eq.'+user.id);if(failed)return route.fulfill({status:503,json:{message:'Unavailable'}});return route.fulfill({json:rows.map(row=>({...row,read_at:read?'2026-11-28T00:00:00Z':null}))});});
 await page.route('**/rest/v1/rpc/studio_read_all_notifications',route=>{read=true;return route.fulfill({json:2});});
 await signInFixture(page);await page.goto('/profile/');await page.getByRole('button',{name:'Notifications, 2 unread',exact:true}).click();const panel=page.getByRole('dialog',{name:'Notifications',exact:true});
 await panel.getByRole('button',{name:'Close notifications',exact:true}).click();failed=true;await page.getByRole('button',{name:'Notifications, 2 unread',exact:true}).click();await expect(panel).toContainText('Notifications could not be loaded');await expect(panel).not.toContainText('Previous own agreement');await expect(page.getByRole('button',{name:'Notifications',exact:true})).toBeVisible();await expect(panel.getByRole('button',{name:'Mark all as read',exact:true})).toBeDisabled();
 await panel.getByRole('button',{name:'Close notifications',exact:true}).click();failed=false;await page.getByRole('button',{name:'Notifications',exact:true}).click();await expect(page.getByRole('button',{name:'Notifications, 2 unread',exact:true})).toBeVisible();await panel.getByRole('button',{name:'Mark all as read',exact:true}).click();await expect(panel).toContainText("You're all caught up.");await expect(page.getByRole('button',{name:'Notifications',exact:true})).toBeVisible();await panel.getByRole('button',{name:'History',exact:true}).click();await expect(panel).toContainText('Previous own agreement 1');await expect(panel).toContainText('Previous own agreement 2');await expect(panel.getByRole('button',{name:'Mark all as read',exact:true})).toBeDisabled();
});
test('notifications reject foreign records and discard a response after account switching',async({page})=>{
 await mockBackend(page);let current={...user},response='foreign',release,count=0;const delayed=new Promise(resolve=>release=resolve);
 await page.route('**/auth/v1/user*',route=>route.fulfill({json:current}));
 await page.route('**/rest/v1/studio_notifications*',async route=>{count++;if(response==='delayed')await delayed;return route.fulfill({json:[{id:'private-notice',account_id:response==='foreign'?'other-artist':user.id,kind:'agreement',status:'approved',message:'Private notice must never appear',created_at:'2026-11-01T00:00:00Z',read_at:null}]});});
 await signInFixture(page);await page.goto('/profile/');const trigger=page.getByRole('button',{name:'Notifications',exact:true});await trigger.click();const panel=page.getByRole('dialog',{name:'Notifications',exact:true});await expect(panel).toContainText('Notifications could not be loaded');await expect(page.getByText('Private notice must never appear',{exact:true})).toHaveCount(0);await panel.getByRole('button',{name:'Close notifications',exact:true}).click();
 response='delayed';const before=count;await trigger.click();await expect.poll(()=>count).toBeGreaterThan(before);current={...user,id:'another-account'};release();await expect(trigger).toBeDisabled();await expect(panel).toBeHidden();await expect(page.getByText('Private notice must never appear',{exact:true})).toHaveCount(0);await expect(trigger.locator('[data-studio-notification-count]')).toBeHidden();
});
test('artist notifications retain decisions and mark only the selected item read',async({page})=>{
 await mockBackend(page);let read=false;
 const notification='95000000-0000-4000-8000-000000000001';
 await page.route('https://hahtbepdrjkjluhespbs.supabase.co/rest/v1/studio_notifications*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify([{id:notification,account_id:user.id,kind:'username',status:'approved',message:'Your username is approved.',created_at:'2026-10-22T10:00:00Z',read_at:read?'2026-10-22T10:01:00Z':null}])}));
 await page.route('https://hahtbepdrjkjluhespbs.supabase.co/rest/v1/rpc/studio_read_notification',route=>{expect(route.request().postDataJSON()).toEqual({notification});read=true;return route.fulfill({status:200,contentType:'application/json',body:'null'});});
 const dialog=await openAccount(page);await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();
 const trigger=page.getByRole('button',{name:'Notifications, 1 unread',exact:true});await expect(trigger).toBeVisible();await trigger.focus();await trigger.press('Enter');
 const notices=page.getByRole('dialog',{name:'Notifications',exact:true});await expect(notices).toContainText('Your username is approved.');
 const modal=await notices.evaluate(dialog=>{
  const bounds=dialog.getBoundingClientRect(),reference=document.createElement('dialog');document.body.append(reference);reference.showModal();
  const actual=getComputedStyle(dialog,'::backdrop'),shared=getComputedStyle(reference,'::backdrop');
  const result={native:dialog instanceof HTMLDialogElement,modal:dialog.matches(':modal'),popover:dialog.hasAttribute('popover'),centerX:bounds.x+bounds.width/2,centerY:bounds.y+bounds.height/2,width:bounds.width,height:bounds.height,viewportWidth:innerWidth,viewportHeight:innerHeight,background:actual.backgroundColor,sharedBackground:shared.backgroundColor,blur:actual.backdropFilter||actual.webkitBackdropFilter,sharedBlur:shared.backdropFilter||shared.webkitBackdropFilter};reference.close();reference.remove();return result;
 });
 expect(modal.native).toBe(true);expect(modal.modal).toBe(true);expect(modal.popover).toBe(false);
 expect(Math.abs(modal.centerX-modal.viewportWidth/2)).toBeLessThan(1);expect(Math.abs(modal.centerY-modal.viewportHeight/2)).toBeLessThan(1);expect(modal.width).toBeLessThanOrEqual(modal.viewportWidth);expect(modal.height).toBeLessThanOrEqual(modal.viewportHeight);
 expect(modal.background).toBe(modal.sharedBackground);expect(modal.blur).toBe(modal.sharedBlur);expect(modal.blur).toMatch(/blur\(/);
 await page.keyboard.press('Escape');await expect(notices).toBeHidden();await expect(trigger).toBeFocused();await trigger.click();
 await notices.getByRole('button',{name:'Mark as read',exact:true}).click();
 await expect(page.getByRole('button',{name:'Notifications',exact:true})).toBeVisible();await expect(notices).not.toContainText('Your username is approved.');await notices.getByRole('button',{name:'History',exact:true}).click();await expect(notices).toContainText('Your username is approved.');await expect(notices.getByRole('button',{name:'Mark as read'})).toHaveCount(0);
});
test('search keeps branded close controls and focuses typing immediately',async({page})=>{
  await mockBackend(page);
  await signInFixture(page);
  await page.goto('/');
  await page.locator('[data-studio-search-open]').first().click();
  const dialog=page.locator('#store-search-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('input')).toBeFocused();
  await expect(dialog.locator('[data-search-close] .global-close-button__line')).toHaveCount(2);
  await dialog.locator('[data-search-close]').click();
  await expect(dialog).toBeHidden();
});
test('invitation-only sign-in hides public signup and Google while preserving recovery',async({page})=>{
  const requests=await mockBackend(page),dialog=await openAccount(page);
  await expect(dialog.locator('[name=email]')).toBeFocused();
  await expect(dialog.locator('[data-auth-action=signup]')).toBeHidden();await expect(dialog.locator('.studio-provider')).toBeHidden();await expect(dialog).not.toContainText('Artan Store');await expect(dialog.locator('.studio-account-identity')).toHaveCount(0);
  await dialog.locator('[name=email]').fill(user.email);
  expect(requests.some(request=>request.path.endsWith('/signup'))).toBe(false);
  await dialog.locator('[data-auth-action=recover]').click();
  await expect(dialog.locator('[data-auth-form] [name=password]')).toBeHidden();
  await dialog.locator('[data-auth-submit]').click();
  await expect(dialog.locator('[data-account-status]')).toContainText('If an account matches');
  expect(requests.find(request=>request.path.endsWith('/recover')).query).toContain('flow%3Drecovery');
  await expect(dialog.locator('#account-close')).toBeHidden();
  await expect(dialog).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  await page.goto('/account/?mode=signup');await expect(page.locator('#account-title')).toHaveText('Sign in');await expect(page.locator('[data-auth-action=signup]')).toBeHidden();await expect(page.locator('.studio-provider')).toBeHidden();expect(requests.some(request=>request.path.endsWith('/signup'))).toBe(false);
});
test('payout applications submit inside Studio, persist under review and never invoke Stripe',async({page})=>{
 const requests=await mockBackend(page);let application=null;
 await page.route('**/rest/v1/studio_payout_applications*',route=>route.fulfill({contentType:'application/json',body:JSON.stringify(application?[application]:[])}));
 await page.route('**/rest/v1/rpc/studio_submit_payout_application',async route=>{application={...route.request().postDataJSON().value,status:'pending',decision_note:''};await route.fulfill({contentType:'application/json',body:'null'});});
 const account=await openAccount(page);await account.locator('[name=email]').fill(user.email);await account.locator('[data-auth-form] [name=password]').fill('Test-password-123');await account.locator('[data-auth-submit]').click();await expect(page).toHaveURL(/\/profile\/$/);
 await page.goto('/settings/#payments');const form=page.locator('[data-payout-application-form]');await expect(form).toBeVisible();await expect(page.locator('html')).not.toHaveAttribute('data-page-loading');await form.getByLabel('Legal name',{exact:true}).fill('Test Artist');await form.getByLabel('Recipient type').selectOption('individual');await form.getByLabel('Country of residence or business registration').fill('HR');await form.getByLabel('Country of tax residence').fill('HR');await form.getByRole('checkbox').check();await form.getByRole('button',{name:'Submit application'}).click();
 await expect(page.locator('[data-payout-application-status]')).toContainText('under review');await expect(form).toBeHidden();await page.reload();await expect(page.locator('[data-payout-application-status]')).toContainText('under review');expect(requests.some(item=>item.path.includes('/functions/v1/studio-connect'))).toBe(false);await expect(page).toHaveURL(/\/settings\/#payments$/);
});
test('Bank and payout settings never simulate money or enable withdrawals',async({page})=>{
  await mockBackend(page);
  await signInFixture(page);
  await page.goto('/payouts/');
  await expect(page.getByRole('heading',{name:'Bank',exact:true})).toBeVisible();
  await page.getByRole('tab',{name:'Withdrawals',exact:true}).click();
  await expect(page.getByRole('button',{name:'Request withdrawal',exact:true})).toBeDisabled();
  await expect(page.getByText('Minimum withdrawal: not set.',{exact:false})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('tab',{name:'Withdrawals',exact:true})).toHaveAttribute('aria-selected','true');
  await page.getByRole('link',{name:'Payment & payout settings',exact:true}).click();
  await expect(page.getByRole('tab',{name:'Artist payout setup',exact:true})).toHaveAttribute('aria-selected','true');
  await expect(page.getByRole('tabpanel',{name:'Artist payout setup',exact:true}).locator('[data-payout-application-form]')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
test('sign-in opens a private profile and sign-out does not revoke other applications',async({page})=>{
  const requests=await mockBackend(page),dialog=await openAccount(page);
  await dialog.locator('[name=email]').fill(user.email);
  await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');
  await dialog.locator('[data-auth-submit]').click();
  await expect(page).toHaveURL(/\/profile\/$/);
  const form=page.locator('[data-profile-form]');
  await expect(form).toBeVisible();await expect(page.locator('html')).not.toHaveAttribute('data-page-loading');
  const billing=page.locator('.studio-billing');
  await expect(page.getByRole('tab',{name:'Addresses',exact:true})).toHaveCount(0);
  await page.goto('/settings/#addresses');
  await expect(billing).toBeVisible();
  await billing.locator('summary').click();
  await expect(billing.locator('input').first()).toBeVisible();
  await billing.locator('summary').click();
  await page.goto('/profile/');
  await expect(form).toBeVisible();await expect(page.locator('html')).not.toHaveAttribute('data-page-loading');
  await form.locator('[name=artist_name]').fill('Test artist');
  await form.locator('[type=submit]').click();
  await expect(page.locator('[data-profile-status]')).toBeEmpty();
  await expect(page.locator('.system-save-confirmation')).toHaveText('Profile saved.');
  const save=requests.find(request=>request.path.endsWith('/studio_profiles')&&request.method==='POST'&&request.body.artist_name==='Test artist');
  expect(save.body.id).toBe(id);expect(save.body.artist_name).toBe('Test artist');expect(save.body.role).toBeUndefined();
  await page.goto('/settings/#security');
  await page.locator('[data-account-page] [data-signout]').click();
  await expect(page).toHaveURL(/\/account\/$/);
  expect(requests.find(request=>request.path.endsWith('/logout')).query).toContain('scope=local');
});
test('email recovery token is consumed, scrubbed and opens only password recovery',async({page})=>{
  const requests=await mockBackend(page);
  await page.goto('/account/?flow=recovery#token_hash=mock-recovery-token&type=recovery');
  await expect(page.locator('[data-recovery-form]')).toBeVisible();
  await expect(page.locator('[data-auth-form]')).toBeHidden();
  await expect(page).toHaveURL(/\/account\/$/);
  expect(requests.find(request=>request.path.endsWith('/verify')).body).toMatchObject({token_hash:'mock-recovery-token',type:'recovery'});
});
test('catalogue metadata saves field visibility without changing account identity',async({page})=>{
  const requests=await mockBackend(page),dialog=await openAccount(page);
  await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();
  await page.getByRole('tab',{name:'Links & catalogue',exact:true}).click();
  const view=page.locator('[data-artist-metadata]');await expect(view).toBeVisible();
  await view.getByText('Streaming profiles',{exact:true}).click();
  await view.locator('[name=spotify]').fill('https://open.spotify.com/artist/test');
  await view.locator('[data-visibility-key=spotify]').check();
  await view.getByRole('button',{name:'Save',exact:true}).click();
  await expect(page.locator('.system-save-confirmation')).toHaveText('Catalogue changes saved.');
  await expect(view.locator('[data-metadata-status]')).toBeEmpty();
  const saved=requests.find(request=>request.path.endsWith('/studio_artist_metadata')&&request.method==='POST').body;
  expect(saved.metadata.visibility.spotify).toBe('public');expect(saved.metadata.visibility.biography).toBe('private');expect(saved.metadata.email).toBeUndefined();
});
test('username and tier requests remain pending without client approval powers',async({page})=>{
 const requests=await mockBackend(page),dialog=await openAccount(page);
 await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();
 await page.getByRole('tab',{name:'Publication',exact:true}).click();
 const identity=page.locator('[data-artist-identity]');await expect(identity).toBeVisible();await identity.locator('[name=username]').fill('testmusician95');await identity.getByRole('button',{name:'Request username'}).click();await expect(identity.locator('[data-handle-notice]')).toContainText('awaiting label review');await expect(identity.locator('[data-publish-profile]')).toBeDisabled();
 const application=page.locator('[data-partnership-application]');await expect(application).toBeVisible();await application.locator('[name=tier]').selectOption('platinum');await application.getByRole('button',{name:'Send application'}).click();await expect(application.getByRole('status')).toContainText('Requested: platinum. Status: pending.');expect(requests.some(request=>/review_username|review_tier/.test(request.path))).toBe(false);
});
test('Google photo is used as a fallback for a verified Google provider',async({page})=>{
  await mockBackend(page);
  await page.route('https://hahtbepdrjkjluhespbs.supabase.co/auth/v1/user',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...user,app_metadata:{provider:'google'},user_metadata:{picture:'https://lh3.googleusercontent.com/test-photo'}})}));
  await page.route('https://lh3.googleusercontent.com/test-photo',route=>route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aDV8AAAAASUVORK5CYII=','base64')}));
  const dialog=await openAccount(page);await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();
  await expect(page.locator('[data-avatar]')).toBeVisible();await expect(page.locator('[data-avatar-placeholder]')).toBeHidden();
});
test('release drafts preserve stories, lyrics and contributors without submission',async({page})=>{
  const requests=await mockBackend(page),dialog=await openAccount(page);
  await dialog.locator('[name=email]').fill(user.email);await dialog.locator('[data-auth-form] [name=password]').fill('Test-password-123');await dialog.locator('[data-auth-submit]').click();
  await expect(page).toHaveURL(/\/profile\/$/);await expect(page.locator('[data-profile-form]')).toBeVisible();
  await page.goto('/releases/');await page.getByRole('tab',{name:'New release & drafts',exact:true}).click();const view=page.locator('[data-release-metadata]');
  await expect(view.locator('[data-release-controls]')).toBeVisible();
  await view.locator('[data-release-type=Single]').click();await view.locator('[data-release-step=details] [name=title]').fill('Test single');
  await view.getByText('Release story',{exact:true}).click();await view.locator('[data-release-step=details] > details').filter({has:page.locator('[name=description]')}).locator('[name=story]').fill('Release story');
  await view.locator('[data-release-go=tracks]').click();const track=view.locator('[data-track]');await track.locator('[name=title]').fill('Test song');await track.getByText('Story and lyrics',{exact:true}).click();await track.locator('[name=lyrics]').fill('Test lyrics');
  await track.locator('[data-add-contributor]').click();await track.locator('[name=contributor_name]').fill('Test writer');
  await view.locator('[data-release-go=review]').click();await view.getByText('Publication choices',{exact:true}).click();await view.locator('[data-visibility-key=story]').check();
  await view.getByRole('button',{name:'Save release draft'}).click();await expect(view.locator('[data-metadata-status]')).toContainText('Nothing is submitted');
  const saved=requests.find(request=>request.path.endsWith('/studio_release_drafts')&&request.method==='POST').body;
  expect(saved.metadata.tracks[0].lyrics).toBe('Test lyrics');expect(saved.metadata.tracks[0].contributors[0].name).toBe('Test writer');expect(saved.metadata.visibility.story).toBe('public');
  await view.locator('[data-new-draft]').click();await view.locator('[data-draft-picker]').selectOption('94000000-0000-0000-0000-000000000001');
  await expect(view.locator('[data-track] [name=lyrics]')).toHaveValue('Test lyrics');
});
test('release covers validate square originals and save privately with a retryable draft',async({page})=>{
 const file=async(width,height)=>Buffer.from(await page.evaluate(({width,height})=>{const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;canvas.getContext('2d').fillRect(0,0,width,height);return canvas.toDataURL('image/png').split(',')[1];},{width,height}),'base64');
 const cover=await file(1000,1000),requests=await mockBackend(page,{releaseCover:cover});
 await signInFixture(page);
 await page.goto('/releases/');await page.getByRole('tab',{name:'New release & drafts',exact:true}).click();const view=page.locator('[data-release-metadata]');await expect(view.locator('[data-release-controls]')).toBeVisible();
 const input=view.locator('[data-release-artwork] input[type=file]'),notice=view.locator('[data-cover-status]');
 await view.locator('[data-release-type=Single]').click();await view.locator('[data-release-step=details] [name=title]').fill('Artwork single');await view.locator('[data-release-go=tracks]').click();await view.locator('[data-track] [name=title]').fill('Artwork song');await view.locator('[data-release-go=artwork]').click();
 await input.setInputFiles({name:'wide.png',mimeType:'image/png',buffer:await file(1000,1200)});await expect(notice).toContainText('must be square');
 await input.setInputFiles({name:'small.png',mimeType:'image/png',buffer:await file(100,100)});await expect(notice).toContainText('1000 and 6000');
 await input.setInputFiles({name:'invalid.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg/>')});await expect(notice).toContainText('valid JPEG or PNG');
 await input.setInputFiles({name:'cover.png',mimeType:'image/png',buffer:cover});await expect(notice).toContainText('1000 x 1000');await expect(view.locator('[data-cover-preview]')).toBeVisible();
 let fail=true;await page.route('**/storage/v1/object/studio-release-artwork/**',async route=>{if(fail){fail=false;return route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({message:'Fixture upload denial'})});}await route.fallback();});
 await view.getByRole('button',{name:'Save release draft'}).click();await expect(view.locator('[data-metadata-status]')).toContainText('Your text draft is saved');
 await view.getByRole('button',{name:'Save release draft'}).click();await expect(view.locator('[data-metadata-status]')).toContainText('Nothing is submitted');
 expect(requests.filter(request=>request.path.endsWith('/studio_release_drafts')&&request.method==='POST')).toHaveLength(1);
 const attached=requests.find(request=>request.method==='PATCH'&&request.body?.metadata?.artwork).body.metadata.artwork;expect(attached.path).toMatch(new RegExp('^'+id+'/94000000-0000-0000-0000-000000000001/'));expect(attached.width).toBe(1000);
 await view.locator('[data-new-draft]').click();await expect(view.locator('[data-cover-preview]')).toBeHidden();await view.locator('[data-draft-picker]').selectOption('94000000-0000-0000-0000-000000000001');await view.locator('[data-release-go=artwork]').click();await expect(notice).toContainText('cover.png');await expect(view.locator('[data-cover-preview]')).toBeVisible();await expect.poll(()=>view.locator('[data-cover-preview]').evaluate(el=>el.naturalWidth)).toBe(1000);await view.locator('[data-release-go=review]').click();
 expect(requests.some(request=>/publish|deliver/.test(request.path))).toBe(false);
 await view.locator('[data-submit-release]').click();await expect(view.locator('[data-submission-status]')).toContainText('Confirm that you have permission');
 let submitted,submissions=[],statusUnavailable=false;const trackId=await view.locator('[data-track]').getAttribute('data-track-id');await page.route('**/rest/v1/studio_release_submissions*',route=>route.fulfill(statusUnavailable?{status:500,json:{message:'Synthetic status refresh failure'}}:{json:submissions}));
 await page.route('**/rest/v1/rpc/studio_submit_release',async route=>{submitted=route.request().postDataJSON();submissions=[{id:'98900000-0000-4000-8000-000000000008',revision:1,status:'submitted',requested_tier:'gold',decision_note:'',submitted_at:'2026-11-28T10:00:00Z'}];statusUnavailable=true;await route.fulfill({json:submissions[0].id});});
 await view.locator('[data-submission-rights]').check();await view.locator('[data-submit-release]').click();await expect(view.locator('[data-submission-status]')).toContainText('Upload a final master for every track');expect(submitted).toBeUndefined();
 let masters=[],registered;await page.route('**/rest/v1/studio_release_assets*',route=>route.fulfill({json:masters}));
 const wav=Buffer.alloc(44+44100*4);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22);wav.writeUInt32LE(44100,24);wav.writeUInt32LE(44100*4,28);wav.writeUInt16LE(4,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
 await page.route('https://hahtbepdrjkjluhespbs.storage.supabase.co/storage/v1/upload/resumable**',route=>route.fulfill({status:route.request().method()==='POST'?201:204,headers:{'Access-Control-Allow-Origin':new URL(page.url()).origin,'Access-Control-Expose-Headers':'Location, Upload-Offset, Tus-Resumable','Tus-Resumable':'1.0.0','Upload-Offset':String(wav.length),'Location':'https://hahtbepdrjkjluhespbs.storage.supabase.co/storage/v1/upload/resumable/synthetic-master'}}));
 await page.route('**/rest/v1/rpc/studio_register_master',route=>{registered=route.request().postDataJSON();masters=[{id:'saved-master',track_id:trackId,path:registered.object_path,details:registered.info}];return route.fulfill({json:'saved-master'});});
 await view.locator('[data-release-go=tracks]').click();await view.locator('[data-track-master] input[type=file]').setInputFiles({name:'master.wav',mimeType:'audio/wav',buffer:wav});await expect(view.locator('[data-track-master]')).toContainText('master.wav · 44100 Hz · 16-bit');expect(registered).toMatchObject({track:1,draft:'94000000-0000-0000-0000-000000000001',info:{channels:2,bitDepth:16,sampleRate:44100}});expect(registered.object_path).toMatch(new RegExp('^'+id+'/94000000-0000-0000-0000-000000000001/'));await view.locator('[data-release-go=review]').click();await expect(view.locator('[data-submission-readiness]')).toHaveText('Ready for label review.');
 await view.locator('[data-submit-partnership]').check();await view.locator('[data-submission-tier]').selectOption('gold');page.once('dialog',dialog=>dialog.accept());await view.locator('[data-submit-release]').click();
 await expect.poll(()=>submitted).toEqual({draft:'94000000-0000-0000-0000-000000000001',tier:'gold',rights_confirmed:true,apply_partnership:true});
 await expect(view.getByRole('button',{name:'Awaiting review',exact:true})).toBeDisabled();await expect(view.locator('[data-submission-readiness]')).toContainText('Draft edits do not change the submitted version');
 await expect(view.locator('[data-submission-status]')).toContainText('Your release was submitted.');statusUnavailable=false;submissions[0].status='under_review';await view.getByRole('button',{name:'Refresh release status',exact:true}).click();await expect(view.locator('[data-submission-history]')).toContainText('Under review');await expect(view.locator('[data-submit-release]')).toBeDisabled();
 submissions[0].status='changes_requested';submissions[0].decision_note='Please correct the credited composer.';await view.getByRole('button',{name:'Refresh release status',exact:true}).click();await expect(view.locator('[data-submission-history]')).toContainText('Changes requested');await expect(view.locator('[data-submission-history]')).toContainText('Please correct the credited composer.');await expect(view.getByRole('button',{name:'Submit release',exact:true})).toBeEnabled();
 if(test.info().project.name==='chromium-desktop')await page.screenshot({path:'/tmp/studio-release-artwork.png'});
});
