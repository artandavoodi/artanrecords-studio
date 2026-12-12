/* Studio-owned colour row, distributed to other artist-workspace consumers. */
export function createColourField({color,assignment,assignments,labels,onChange,onRemove,initializeClose,doc=document}){
 const row=doc.createElement('div');row.className='studio-color-field';row.setAttribute('role','group');row.setAttribute('aria-label',labels.group);
 const picker=doc.createElement('input');picker.type='color';picker.value=color;picker.setAttribute('aria-label',labels.choose);
 const hex=doc.createElement('input');hex.type='text';hex.className='ui-field';hex.value=color;hex.pattern='#[0-9a-fA-F]{6}';hex.maxLength=7;hex.required=true;hex.setAttribute('aria-label',labels.hex);
 const remove=doc.createElement('button');remove.type='button';remove.className='studio-color-remove global-close-button';remove.setAttribute('aria-label',labels.remove);remove.title=labels.remove;remove.onclick=()=>onRemove(row);
 const label=doc.createElement('label'),select=doc.createElement('select');label.className='studio-colour-assignment';select.className='ui-field';select.dataset.colourAssignment='';select.setAttribute('aria-label',labels.assignment);
 for(const option of assignments){const item=doc.createElement('option');item.value=option.id;item.textContent=option.label;select.append(item);}select.value=assignment;select.onchange=onChange;label.append(select);
 picker.oninput=()=>{hex.value=picker.value;onChange();};hex.oninput=()=>{if(/^#[0-9a-f]{6}$/i.test(hex.value))picker.value=hex.value;onChange();};row.append(picker,hex,label,remove);initializeClose?.(row);return row;
}
