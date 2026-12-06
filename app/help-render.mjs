import {searchMarkup} from '../foundation/search.mjs';
import {helpCenterMarkup} from './help-center.mjs';

export function helpMarkup(page,e,icon){
  return helpCenterMarkup(page,e,icon,searchMarkup);
}
