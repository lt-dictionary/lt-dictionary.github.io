import { CASES_PAGE } from '../case-links';
import { categoryPath, type Classification, NO_CLASSIFICATION } from '../categories';
import { CASE_LABELS, partOfSpeech } from '../labels';
import { type Crumb, href, html, page, SITE_NAME } from '../html';
import { entryPath } from './entry';

export type ListedEntry = { key: string; plain: string };

/** A letter with at most `LETTER_LIMIT` entries lists them; a longer one lists its two-letter beginnings. */
export const LETTER_LIMIT = 500;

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

export function indexPage(letters: Letter[], baseUrl?: string, { schemes, categories }: Classification = NO_CLASSIFICATION, builder = false, cases = false): string {
	const path = 'index.html';
	return page({
		path,
		title: `${SITE_NAME}: žodžiai su visomis formomis`,
		description: `Lietuvių kalbos žodynas su linksniavimo ir asmenavimo lentelėmis. Žodžių: ${countWords(letters)}.`,
		here: 'Žodynas',
		baseUrl,
		main: html`<h1 id="content" tabindex="-1">${SITE_NAME}</h1>
<p>Lietuvių kalbos žodžiai su visomis kaitymo formomis. Pasirinkite raidę, kuria prasideda žodis.</p>
${cases ? html`<p><a href="${href(path, CASES_PAGE)}">${CASE_LABELS.title}</a></p>
` : ''}<ul class="letters">${letters.map(
			(letter) => html`<li><a href="${href(path, letter.path)}">${upper(letter.letter)}</a></li>`
		)}</ul>
${schemes.map(
			(scheme) => html`<h2 id="${scheme.id}">${scheme.name}</h2>
<ul class="categories-list">${categories
				.filter((category) => category.scheme === scheme.id)
				.map(
					(category) =>
						html`<li><a href="${href(path, categoryPath(scheme.id, category.id))}">${category.name}</a> <span class="note">${category.members.length}</span></li>`
				)}</ul>
`
		)}${
	builder
		? html`<h2>Sakiniai</h2>
<p><a href="${href(path, 'sakiniai/index.html')}">Sakinių konstruktorius</a>: sudarykite sakinį su veiksmažodžiu ir įrašykite praleistą žodį.</p>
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
			html`<li><a href="${href(path, entryPath(entry.key))}">${entry.plain}</a> <span class="note">${partOfSpeech(entry.key.split('/')[0])}</span></li>`
	)}</ul>`;
}

export function letterPage(letter: Letter, baseUrl?: string): string {
	const path = letter.path;
	const heading = upper(letter.letter);
	const body = letter.beginnings
		? html`<p>Žodžiai, prasidedantys raide ${heading}, suskirstyti pagal pirmąsias dvi raides.</p>
<ul class="letters">${letter.beginnings.map(
				(beginning) => html`<li><a href="${href(path, beginning.path)}">${upper(beginning.text)}</a></li>`
			)}</ul>`
		: entryList(path, letter.entries);
	return page({
		path,
		title: `Žodžiai, prasidedantys raide ${heading} – ${SITE_NAME}`,
		description: `Žodžiai, prasidedantys raide ${heading}, su visomis formomis. Žodžių: ${letter.entries.length}.`,
		here: heading,
		baseUrl,
		main: html`<h1 id="content" tabindex="-1">${heading}</h1>
${body}
`
	});
}

export function beginningPage(letter: Letter, beginning: Beginning, baseUrl?: string): string {
	const path = beginning.path;
	const heading = upper(beginning.text);
	const crumbs: Crumb[] = [{ text: upper(letter.letter), path: letter.path }];
	return page({
		path,
		title: `Žodžiai, prasidedantys ${heading} – ${SITE_NAME}`,
		description: `Žodžiai, prasidedantys ${heading}, su visomis formomis. Žodžių: ${beginning.entries.length}.`,
		crumbs,
		here: heading,
		baseUrl,
		main: html`<h1 id="content" tabindex="-1">${heading}</h1>
${entryList(path, beginning.entries)}
`
	});
}
