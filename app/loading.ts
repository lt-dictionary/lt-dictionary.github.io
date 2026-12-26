/**
 * What the practice page does before its first paint. The root element carries the state, which
 * styles/components/loading.css turns into what is shown: `data-loading` names the view being loaded,
 * `data-first` stands until the first view is shown, `data-failed` until another address is opened.
 */
import { DECKS_ROUTE } from './routes';

export const LOADING_BAR_ID = 'loading-bar';
export const LOADING_STATUS_ID = 'loading-status';
export const LOAD_FAILED_ID = 'load-failed';
export const RETRY_ID = 'retry';

/**
 * Starts loading the script of the address's view, the one `viewOf` names. A browser holds the first
 * paint only for a script that is there before the body, so this cannot wait for `start.js`, and the
 * script must come after the element of `start.js` and before the stylesheet, which would delay it.
 *
 * A failed module may not be fetched again under its address within one page, so trying again is a reload.
 * Without `start.js` nothing follows the address, so there a menu link to the other view reloads too.
 *
 * A classic script in ECMAScript 5; it does nothing in a browser without module scripts.
 */
export const LOADING_SCRIPT = `(function(){
if(!('noModule'in HTMLScriptElement.prototype))return;
var root=document.documentElement,start=document.querySelector('script[data-view-decks]'),view=/^${DECKS_ROUTE.replace(/\//g, '\\/')}(\\/|$)/.test(location.hash)?'decks':'sentences',script=document.createElement('script');
function reload(){location.reload()}
addEventListener('error',function(event){
var failed=event.target,name=failed&&failed.getAttribute&&failed.getAttribute('data-view');
if(failed!==start&&!name)return;
if(name)failed.parentNode.removeChild(failed);else addEventListener('hashchange',reload);
if(name&&name!==root.getAttribute('data-loading'))return;
root.removeAttribute('data-loading');
root.setAttribute('data-failed','');
},true);
addEventListener('click',function(event){if(event.target.id==='${RETRY_ID}')reload()});
root.setAttribute('data-loading',view);
root.setAttribute('data-first','');
script.type='module';
script.setAttribute('blocking','render');
script.setAttribute('data-view',view);
script.src=start.getAttribute('data-view-'+view);
document.head.appendChild(script);
})()`;
