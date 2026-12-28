/**
 * The dictionary website's search index and entry pages, fetched once per visit: the index when a
 * search opens, an entry page when its word is first put on a card or its forms are first shown.
 */
import { type EntryForms, formsOf, readEntry } from '../../shared/decks/entry-forms';
import { readIndex, type SearchIndex } from '../../shared/search/match';

const DICTIONARY_PATH = '../zodynas/';

export type Cells = Record<string, string[]>;

let index: Promise<SearchIndex> | null = null;
const pages = new Map<string, Promise<EntryForms>>();
const loaded = new Map<string, Cells>();

async function fetchOk(url: string): Promise<Response> {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`${url}: ${response.status}`);
	return response;
}

/** A failed promise is dropped, so the next attempt fetches again. */
function kept<T>(promise: Promise<T>, drop: () => void): Promise<T> {
	promise.catch(drop);
	return promise;
}

export function loadIndex(): Promise<SearchIndex> {
	if (!index) index = kept(fetchOk(`${DICTIONARY_PATH}paieska.json`).then((response) => response.json()).then(readIndex), () => (index = null));
	return index;
}

/**
 * The forms of an entry page. A tab left open during a deployment may fetch a page of another version of
 * the site: a section without the mark this version reads is an error, never forms read wrong.
 */
export function readPage(doc: Pick<Document, 'querySelector'>): EntryForms {
	const section = doc.querySelector<HTMLElement>('section[data-word]');
	if (!section) throw new Error('no tables');
	return readEntry(section);
}

/** The forms by the key of their cell. */
export function cellsIn(forms: EntryForms): Cells {
	const cells: Cells = {};
	for (const { cell, forms: spelled } of formsOf(forms)) cells[cell] = [...spelled];
	return cells;
}

/** The entry key `adjective/naujas` is the page `../zodynas/adjective/naujas.html`, the search index's `u`. */
export function loadWord(entry: string): Promise<EntryForms> {
	let page = pages.get(entry);
	if (!page) {
		page = kept(
			fetchOk(`${DICTIONARY_PATH}${entry}.html`)
				.then((response) => response.text())
				.then((text) => {
					const forms = readPage(new DOMParser().parseFromString(text, 'text/html'));
					loaded.set(entry, cellsIn(forms));
					return forms;
				}),
			() => pages.delete(entry)
		);
		pages.set(entry, page);
	}
	return page;
}

/** Loads every entry not loaded yet; rejects when one fails. */
export const loadWords = (entries: string[]) => Promise.all(entries.map(loadWord));

/** The cells of an entry loaded already, for `rebuild`. */
export const cellsOf = (entry: string): Cells | undefined => loaded.get(entry);
