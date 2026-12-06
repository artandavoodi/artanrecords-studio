import {searchStore} from './shared/search.js';
import {bindHelpCenter} from './help-center.mjs';
import settings from '../content/help-search.json' with {type:'json'};
export function bindHelp(){bindHelpCenter(document.querySelector('[data-help-center]'),searchStore,settings);}
