import type { Entry } from './data';

import { asciiKey, lithuanianKey } from '../../shared/search/keys';
import { compareEntries } from './alphabet';
import { entryPath } from './pages/entry';

/** Raised only when a reader of this version would misread the file; adding keys to a record does not raise it. */
export const SEARCH_INDEX_VERSION = 1;

export const SEARCH_INDEX_PATH = 'paieska.json';

/** `f`: base form with stress marks; `p`: part of speech; `u`: page address from the dictionary root; `k`: search keys. */
export type SearchRecord = { f: string; p: string; u: string; k: string[] };

export type SearchIndex = { version: number; entries: SearchRecord[] };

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
