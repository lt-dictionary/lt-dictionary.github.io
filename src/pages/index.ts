import { partOfSpeech } from '../labels';
import { type Crumb, href, html, page, SITE_NAME } from '../html';
import { entryPath } from './entry';

/** `unverified`: none of the entry's translations comes from a published or reviewed source. `checked`: a person confirmed every fact its forms come from. */
export type ListedEntry = { key: string; baseForm: string; unverified?: boolean; checked?: boolean };

/** A letter with at most `LETTER_LIMIT` entries lists them; a longer one lists its two-letter beginnings. */
export const LETTER_LIMIT = 500;

/** The short unverified mark of a letter page line. */
export const NOT_CHECKED = 'not checked';

/** The short mark of a letter page line whose entry's facts no person has confirmed. */
export const FORMS_NOT_CHECKED_NOTE = 'forms not checked';

export type Letter<E extends ListedEntry = ListedEntry> = {
	letter: string;
	path: string;
	entries: E[];
	/** Present only for a letter over the limit. */
	beginnings?: Beginning<E>[];
};

export type Beginning<E extends ListedEntry = ListedEntry> = { text: string; path: string; entries: E[] };

export function letterPath(letter: string): string {
	return `letters/${letter}.html`;
}

export function beginningPath(letter: string, text: string): string {
	return `letters/${letter}/${text}.html`;
}

export function upper(text: string): string {
	return text.charAt(0).toUpperCase() + text.slice(1);
}

export function indexPage(letters: Letter[], baseUrl?: string, schemes: Crumb[] = []): string {
	const path = 'index.html';
	return page({
		path,
		title: `${SITE_NAME}: Lithuanian words with their forms and translations`,
		description: `A Lithuanian dictionary with declension and conjugation tables, examples and translations into English, Russian and German. ${countWords(letters)} words.`,
		baseUrl,
		main: html`<h1 id="content" tabindex="-1">${SITE_NAME}</h1>
<p>Lithuanian words with their translations into English, Russian and German, every inflected form and example sentences. Choose the letter a word starts with.</p>
<ul class="letters">${letters.map(
			(letter) => html`<li><a href="${href(path, letter.path)}" lang="lt">${upper(letter.letter)}</a></li>`
		)}</ul>
${
	schemes.length
		? html`<h2>Browse by</h2>
<ul class="categories-list">${schemes.map((scheme) => html`<li><a href="${href(path, scheme.path)}">${scheme.text}</a></li>`)}</ul>
`
		: ''
}`
	});
}

function countWords(letters: Letter[]): number {
	return letters.reduce((sum, letter) => sum + letter.entries.length, 0);
}

function entryList(path: string, entries: ListedEntry[]): ReturnType<typeof html> {
	return html`<ul class="entries">${entries.map(
		(entry) =>
			html`<li><a href="${href(path, entryPath(entry.key))}" lang="lt">${entry.baseForm}</a> <span class="note">${partOfSpeech(entry.key.split('/')[0])}</span>${entry.checked === false ? html` <span class="note unverified">${FORMS_NOT_CHECKED_NOTE}</span>` : ''}${entry.unverified ? html` <span class="note unverified">${NOT_CHECKED}</span>` : ''}</li>`
	)}</ul>`;
}

export function letterPage(letter: Letter, baseUrl?: string): string {
	const path = letter.path;
	const heading = upper(letter.letter);
	const body = letter.beginnings
		? html`<p>Words starting with <span lang="lt">${heading}</span>, by their first two letters.</p>
<ul class="letters">${letter.beginnings.map(
				(beginning) => html`<li><a href="${href(path, beginning.path)}" lang="lt">${upper(beginning.text)}</a></li>`
			)}</ul>`
		: entryList(path, letter.entries);
	return page({
		path,
		title: `Lithuanian words starting with ${heading} – ${SITE_NAME}`,
		description: `Lithuanian words starting with ${heading}: ${letter.entries.length} words with their forms and translations.`,
		crumbs: [],
		baseUrl,
		main: html`<h1 id="content" tabindex="-1" lang="lt">${heading}</h1>
${body}
`
	});
}

export function beginningPage(letter: Letter, beginning: Beginning, baseUrl?: string): string {
	const path = beginning.path;
	const heading = upper(beginning.text);
	const crumbs: Crumb[] = [{ text: upper(letter.letter), path: letter.path, lang: 'lt' }];
	return page({
		path,
		title: `Lithuanian words starting with ${heading} – ${SITE_NAME}`,
		description: `Lithuanian words starting with ${heading}: ${beginning.entries.length} words with their forms and translations.`,
		crumbs,
		baseUrl,
		main: html`<h1 id="content" tabindex="-1" lang="lt">${heading}</h1>
${entryList(path, beginning.entries)}
`
	});
}
