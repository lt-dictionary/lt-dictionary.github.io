import { plainForms, PLAIN, STRESSED } from '../../shared/stress';
import { withoutStress } from '../../shared/spelling';
import { type Html, html } from './html';

/**
 * A Lithuanian text of the release in both spellings, or as it is when it has no stress mark. The space
 * parts the two words for a reader without the stylesheet, such as a crawler. It stands inside the plain
 * one: there it collapses into the space before the text, while after the stressed one it would show
 * before a comma.
 */
export function bothSpellings(stressed: string, plain: string): Html {
	return stressed === plain ? html`${stressed}` : html`<span class="${STRESSED}">${stressed}</span><span class="${PLAIN}"> ${plain}</span>`;
}

export const spelled = (text: string) => bothSpellings(text, withoutStress(text));

/** The same for the forms of one cell. Not for a sentence: a word it repeats after a comma would be dropped. */
export const spelledForms = (forms: string) => bothSpellings(forms, plainForms(forms));
