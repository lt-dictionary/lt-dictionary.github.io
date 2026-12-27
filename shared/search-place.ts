/**
 * Keeps a search field's room from the first paint, so that what stands below does not move when the
 * page's script adds the field: the attribute shows it (styles/components/search-place.css). A classic
 * script in ECMAScript 5; in a browser without module scripts, where the field's script does not run, it
 * does nothing and the page has no empty place.
 */
export const SEARCH_PLACE_SCRIPT = `if('noModule'in HTMLScriptElement.prototype)document.documentElement.setAttribute('data-search','')`;
