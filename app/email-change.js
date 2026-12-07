import labels from '../content/email-change.json' with {type:'json'};
import {bindEmailChange as bindSharedEmailChange} from './shared/email-change.js';
export function bindEmailChange(context){return bindSharedEmailChange({...context,labels});}
