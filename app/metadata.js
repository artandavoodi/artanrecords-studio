import schema from '../content/metadata.json';
import {showArtistSaveConfirmation as showSaveConfirmation} from './artist-save.js';
import {artistMetadata,releaseMetadata} from './metadata-values.js';
import {bindReleaseArtwork} from './release-artwork.js';
import {bindReleaseSubmission} from './release-submission.js';
import {bindReleaseFlow} from './release-flow.js';
function values(root,definitions){return Object.fromEntries(definitions.map(field=>{const input=root.querySelector(`[name="${field.name}"]`);return [field.name,field.type==='checkbox'?input.checked:input.value];}));}
function populate(root,definitions,data={}){for(const field of definitions){const input=root.querySelector(`[name="${field.name}"]`);if(field.type==='checkbox')input.checked=data[field.name]===true;else input.value=data[field.name]??(field.options?.[0]||'');}}
const visibilityValues=root=>Object.fromEntries([...root.querySelectorAll('[data-visibility-key]')].map(input=>[input.dataset.visibilityKey,input.checked?'public':'private']));
function populateVisibility(root,data={}){root.querySelectorAll('[data-visibility-key]').forEach(input=>input.checked=data[input.dataset.visibilityKey]==='public');}
async function identity(client,resolveUser,expected){const user=await resolveUser(client);if(!user||expected&&user.id!==expected)throw Error('Your session changed. Sign in again.');return user;}
export async function bindArtistMetadata({client,config,resolveUser}){
  const view=document.querySelector('[data-artist-metadata]');if(!view||!client)return;
  const status=view.querySelector('[data-metadata-status]'),form=view.querySelector('form'),button=form.querySelector('[type=submit]');
  let user;try{user=await identity(client,resolveUser);}catch{return;}
  view.hidden=false;
  if(!config.workspace.metadata){button.disabled=true;status.textContent='Catalogue draft storage is being prepared. It is not available yet.';return;}
  try{const result=await client.from('studio_artist_metadata').select('metadata').eq('account_id',user.id).maybeSingle();if(result.error)throw result.error;populate(form,schema.artist.groups.flatMap(group=>group.fields),result.data?.metadata);populateVisibility(form,result.data?.metadata?.visibility);}
  catch{button.disabled=true;status.textContent='Catalogue information could not be loaded. Refresh before editing.';return;}
  form.addEventListener('submit',async event=>{event.preventDefault();button.disabled=true;try{await identity(client,resolveUser,user.id);const metadata=artistMetadata({...values(form,schema.artist.groups.flatMap(group=>group.fields)),visibility:visibilityValues(form)},schema);const exists=await client.from('studio_artist_metadata').select('account_id').eq('account_id',user.id).maybeSingle();if(exists.error)throw exists.error;const result=exists.data?await client.from('studio_artist_metadata').update({metadata}).eq('account_id',user.id):await client.from('studio_artist_metadata').insert({account_id:user.id,metadata});if(result.error)throw Error('Catalogue information could not be saved. Please try again.');status.textContent='';showSaveConfirmation('Catalogue changes saved.');}catch(error){status.textContent=error.message;}finally{button.disabled=false;}});
}
export async function bindReleaseMetadata({client,config,resolveUser}){
  const view=document.querySelector('[data-release-metadata]');if(!view)return;
  const status=view.querySelector('[data-metadata-status]'),controls=view.querySelector('[data-release-controls]'),guest=view.querySelector('[data-release-guest]');
  if(!client){status.textContent=config.unavailable;guest.hidden=false;return;}
  let user;try{user=await resolveUser(client);if(!user){status.textContent='Sign in to prepare a private release draft.';guest.hidden=false;return;}}catch{status.textContent='Your account could not be checked. Refresh to retry.';return;}
  if(!config.workspace.metadata){status.textContent='Release metadata storage is being prepared. No draft has been saved or submitted.';return;}
  const form=view.querySelector('form'),tracks=view.querySelector('[data-tracks]'),picker=view.querySelector('[data-draft-picker]');let current=null,dirty=false,busy=false,records=[];
  const flow=bindReleaseFlow(view,{onDirty:()=>dirty=true});
  const artwork=bindReleaseArtwork(view,{client,user,resolveUser,onDirty:()=>dirty=true});let submission;
  const count=form.querySelector('[data-track-count]'),type=form.elements.type;let previousType=type.value;
  const renumber=()=>{[...tracks.children].forEach((track,index)=>{const heading=track.querySelector('[data-track-heading]');heading.textContent='Track '+(index+1);heading.id='release-track-'+(index+1);track.setAttribute('aria-labelledby',heading.id);track.querySelector('[data-remove-track]').disabled=tracks.children.length===1;});count.value=tracks.children.length;count.readOnly=type.value==='Single';view.querySelector('[data-add-track]').disabled=type.value==='Single'||tracks.children.length>=schema.release.maxTracks;};
  const addPerson=(track,data={})=>{const list=track.querySelector('[data-contributors]');if(list.children.length>=schema.release.maxContributors)return;const row=view.querySelector('[data-contributor-template]').content.firstElementChild.cloneNode(true);row.querySelector('input').value=data.name||'';row.querySelector('select').value=data.role||schema.release.roles[0];list.append(row);};
  const addTrack=(data={})=>{if(tracks.children.length>=schema.release.maxTracks)return;const track=view.querySelector('[data-track-template]').content.firstElementChild.cloneNode(true);track.dataset.trackId=data.id||crypto.randomUUID();populate(track,schema.release.trackFields,data);for(const person of data.contributors||[])addPerson(track,person);tracks.append(track);renumber();submission?.renderMasters();};
  const load=async data=>{if(data)data=releaseMetadata(data,schema);populate(form,schema.release.fields,data);previousType=type.value;populate(view.querySelector('[data-release-links]'),schema.release.linkFields,data?.links);populateVisibility(form,data?.visibility);tracks.replaceChildren();for(const track of data?.tracks||[{}])addTrack(track);await artwork.load(data?.artwork);dirty=false;};
  const list=async()=>{const result=await client.from('studio_release_drafts').select('id,title').eq('account_id',user.id).order('created_at',{ascending:false}).limit(100);if(result.error)throw result.error;records=result.data;picker.replaceChildren(new Option('New release',''),...records.map(row=>new Option(row.title,row.id)));picker.value=current||'';};
  submission=bindReleaseSubmission(view,{client,config,user,resolveUser,getDraft:()=>current,isDirty:()=>dirty||busy||artwork.busy,getArtwork:()=>artwork.asset});
  await submission.refresh();
  try{await list();await load();flow.open(false);controls.hidden=false;status.textContent='';}catch{status.textContent='Your drafts could not be loaded. Refresh to retry.';return;}
  form.addEventListener('input',event=>{if(!event.target.closest('[data-release-submission],[data-track-master]'))dirty=true;});
  const canLeave=()=>!busy&&!artwork.busy&&!submission.busy&&(!dirty||window.confirm('Discard unsaved changes to this draft?'));
  const setCount=desired=>{if(!Number.isInteger(desired)||desired<1||desired>schema.release.maxTracks){renumber();return;}if(desired<tracks.children.length&&!window.confirm('Remove the final '+(tracks.children.length-desired)+' track(s) from this draft?')){if(type.value==='Single'&&tracks.children.length>1)type.value=previousType;renumber();return;}while(tracks.children.length>desired)tracks.lastElementChild.remove();while(tracks.children.length<desired)addTrack();renumber();dirty=true;};
  count.addEventListener('change',()=>setCount(Number(count.value)));
  type.addEventListener('change',()=>{if(type.value==='Single')setCount(1);else{count.readOnly=false;if(tracks.children.length===1)setCount(2);else renumber();}previousType=type.value;flow.sync();});
  const openDraft=async()=>{if(!canLeave()){picker.value=current||'';return;}const next=picker.value||null;busy=true;controls.inert=true;try{await identity(client,resolveUser,user.id);let data;if(next){const result=await client.from('studio_release_drafts').select('metadata').eq('account_id',user.id).eq('id',next).single();if(result.error)throw result.error;data=result.data.metadata;}await load(data);current=next;flow.open(Boolean(next));await submission.refresh();}catch{picker.value=current||'';status.textContent='This draft could not be opened. Your current work has not been replaced.';}finally{busy=false;controls.inert=false;submission.sync();}};
  picker.addEventListener('change',openDraft);
  view.querySelector('[data-new-draft]').addEventListener('click',async()=>{if(!canLeave())return;busy=true;controls.inert=true;try{await load();current=null;picker.value='';flow.open(false);status.textContent='';await submission.refresh();}finally{busy=false;controls.inert=false;submission.sync();}});
  view.addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button||busy||submission.busy)return;
    if(button.matches('[data-add-track]')&&type.value!=='Single'){addTrack();dirty=true;}
    if(button.matches('[data-remove-track]')&&tracks.children.length>1){button.closest('[data-track]').remove();renumber();dirty=true;}
    if(button.matches('[data-add-contributor]')){addPerson(button.closest('[data-track]'));dirty=true;}
    if(button.matches('[data-remove-contributor]')){button.closest('.studio-contributor').remove();dirty=true;}
  });
  window.addEventListener('beforeunload',event=>{if(dirty||submission.busy){event.preventDefault();event.returnValue='';}});
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(busy||!flow.validate())return;if(artwork.busy||submission.busy){status.textContent='Please wait while your files finish uploading.';return;}busy=true;controls.inert=true;const save=form.querySelector('[type=submit]');save.disabled=true;
    try{
      await identity(client,resolveUser,user.id);
      const data=values(form,schema.release.fields);data.visibility=visibilityValues(form);data.links=values(view.querySelector('[data-release-links]'),schema.release.linkFields);data.tracks=[...tracks.children].map(track=>({id:track.dataset.trackId,...values(track,schema.release.trackFields),contributors:[...track.querySelector('[data-contributors]').children].map(row=>({name:row.querySelector('input').value,role:row.querySelector('select').value}))}));
      data.artwork=artwork.asset;
      const metadata=releaseMetadata(data,schema);
      const query=current?client.from('studio_release_drafts').update({title:metadata.title,metadata}).eq('account_id',user.id).eq('id',current):client.from('studio_release_drafts').insert({account_id:user.id,title:metadata.title,metadata});
      const result=await query.select('id').single();if(result.error)throw Error('Your draft could not be saved. Please try again.');current=result.data.id;
      // Storage access is bound to an existing, owned draft; attach its cover only after upload succeeds.
      if(artwork.hasPending){
        const cover=await artwork.prepare(current);
        const attached=await client.from('studio_release_drafts').update({metadata:releaseMetadata({...metadata,artwork:cover},schema)}).eq('account_id',user.id).eq('id',current).select('id').single();
        if(attached.error)throw Error('Your text draft is saved, but its cover could not be attached. Choose Save again to retry.');
        artwork.commit(cover);
      }
      dirty=false;await list();await submission.refresh();status.textContent='Release draft and visibility saved. Nothing is submitted or published until approved.';
    }catch(error){status.textContent=error.message;}finally{busy=false;controls.inert=false;save.disabled=false;submission.sync();}
  });
  const requested=new URL(location.href).searchParams.get('draft');if(requested&&records.some(record=>record.id===requested)){picker.value=requested;await openDraft();}
}
