import {searchMarkup} from '../foundation/search.mjs';
import {helpCenterMarkup} from './help-center.mjs';
import {renderMaskIcon} from './icon-render.mjs';

export function helpMarkup(page,e,icon){
  return helpCenterMarkup(page,e,name=>['email','back'].includes(name)?renderMaskIcon(name,e):icon(name),searchMarkup);
}
