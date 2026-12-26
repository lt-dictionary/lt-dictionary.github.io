/**
 * The dictionary website's search index and entry pages, fetched once per visit: the index when a
 * search opens, an entry page when its word is first put on a card.
 */
import { stressedText } from '../../shared/stress';
import { readIndex, type SearchIndex } from '../../shared/search/match';

const DICTIONARY_PATH = '../zodynas/';

export type Cells = Record<string, string[]>;

let index: Promise<SearchIndex> | null = null;
const pages = new Map<string, Promise<Cells>>();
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
 * The cells of an entry page, read as the website's own phrase form reads them: each
 * `td[data-cell]` of `section[data-word]`, its stressed forms separated by `, `.
 */
export function readCells(doc: Document): Cells {
	const section = doc.querySelector<HTMLElement>('section[data-word]');
	if (!section) throw new Error('no tables');
	const cells: Cells = {};
	const tds = section.querySelectorAll<HTMLTableCellElement>('td[data-cell]');
	for (let i = 0; i < tds.length; i++) cells[tds[i].dataset.cell!] = stressedText(tds[i]).split(', ');
	return cells;
}

/** The entry key `adjective/naujas` is the page `../zodynas/adjective/naujas.html`, the search index's `u`. */
export function loadWord(entry: string): Promise<Cells> {
	let page = pages.get(entry);
	if (!page) {
		page = kept(
			fetchOk(`${DICTIONARY_PATH}${entry}.html`)
				.then((response) => response.text())
				.then((text) => {
					const cells = readCells(new DOMParser().parseFromString(text, 'text/html'));
					loaded.set(entry, cells);
					return cells;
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
