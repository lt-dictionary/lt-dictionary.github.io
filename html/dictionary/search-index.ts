import type { Entry } from './data';

import { compareEntries } from './alphabet';
import { entryPath } from './pages/entry';

/** Raised only when a reader of this version would misread the file; adding keys to a record does not raise it. */
export const SEARCH_INDEX_VERSION = 1;

export const SEARCH_INDEX_PATH = 'paieska.json';

/** `f`: base form with stress marks; `p`: part of speech; `u`: page address from the dictionary root; `k`: search keys. */
export type SearchRecord = { f: string; p: string; u: string; k: string[] };

export type SearchIndex = { version: number; entries: SearchRecord[] };

// The portal computes its query keys with these same two rules, written again there because its
// public repository cannot import this one; tools/tests/search-keys.test.ts holds both equal to
// removeStress and foldToAscii of packages/lt-dictionary/src/orthography.ts.

/** Lower case, stress marks (grave, acute, tilde) removed, `ą č ę ė į š ų ū ž` kept. */
export function lithuanianKey(text: string): string {
	return text.normalize('NFD').replace(/[̀́̃]/g, '').normalize('NFC').toLowerCase();
}

/** Lower case with every combining mark removed, so `ž` becomes `z`. */
export function asciiKey(text: string): string {
	return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function searchKeys(baseForm: string): string[] {
	return [...new Set([lithuanianKey(baseForm), asciiKey(baseForm)])];
}

/** One record per entry, in the order letter pages list them. */
export function searchIndex(entries: Entry[]): SearchIndex {
	return {
		version: SEARCH_INDEX_VERSION,
		entries: [...entries].sort(compareEntries).map((entry) => ({
			f: entry.baseForm,
			p: entry.key.split('/')[0],
			u: entryPath(entry.key),
			k: searchKeys(entry.baseForm)
		}))
	};
}
