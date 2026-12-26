/**
 * The two spellings of a Lithuanian text on an entry page: with stress marks and without. The markup
 * holds both, and styles/components/spelling.css shows the one `data-stress` of the root element names.
 * The entry page's build writes them; its scripts and the practice app, which fetches entry pages, read them.
 */
import { withoutStress } from './spelling';

export const STRESSED = 'stressed';
export const PLAIN = 'plain';

/** Joins the forms of one paradigm cell, as the release writes them: `važiúok, važiúoki`. */
const FORM_SEPARATOR = ', ';

/** A cell's forms without stress marks, those spelled alike once: `abatijà, abãtija` is `abatija`. */
export const plainForms = (forms: string) =>
	forms
		.split(FORM_SEPARATOR)
		.map(withoutStress)
		.filter((form, i, all) => all.indexOf(form) === i)
		.join(FORM_SEPARATOR);

/** The text of an element with its stress marks, whichever spelling is shown. */
export function stressedText(node: Pick<Element, 'querySelector' | 'textContent'>): string {
	return ((node.querySelector(`.${STRESSED}`) || node).textContent || '').trim();
}

/** The key of local storage that is `on` while the reader wants stress marks; no key means they are hidden. */
export const STRESS_KEY = 'stress-marks';
export const STRESS_ATTRIBUTE = 'data-stress';

/**
 * Sets the spelling before the first paint. A classic script in ECMAScript 5, as the colour scheme's. It
 * hides the marks before it reads the storage, which may throw; in a browser without module scripts it
 * does nothing, as the menu with the switch would not work there.
 */
export const STRESS_SCRIPT = `try{if('noModule'in HTMLScriptElement.prototype){var r=document.documentElement;r.setAttribute('${STRESS_ATTRIBUTE}','off');if(localStorage.getItem('${STRESS_KEY}')==='on')r.setAttribute('${STRESS_ATTRIBUTE}','on')}}catch(e){}`;
