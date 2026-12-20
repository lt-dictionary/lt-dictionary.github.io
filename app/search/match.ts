// Copied from the portal's src/match.ts, since this repository is built alone, with a filter on the
// records so that a field asks only for its kind of word.
import { asciiKey, lithuanianKey } from './keys';

/** The format version of `zodynas/paieska.json` this script reads. */
export const SEARCH_INDEX_VERSION = 1;

export const SUGGESTION_LIMIT = 10;

/** `f`: base form with stress marks; `p`: part of speech; `u`: page address from the dictionary root; `k`: search keys. */
export type SearchRecord = { f: string; p: string; u: string; k: string[] };

export type SearchIndex = { version: number; entries: SearchRecord[] };

/** The index, or an error when it is of a version this script would misread. */
export function readIndex(json: unknown): SearchIndex {
	const index = json as SearchIndex;
	if (!index || index.version !== SEARCH_INDEX_VERSION || !Array.isArray(index.entries)) {
		throw new Error(`Unknown search index version: ${index && index.version}`);
	}
	return index;
}

const LITHUANIAN_LETTER = /[ąčęėįšųūž]/;

/**
 * Records that `accept` takes whose keys start with the query, at most `limit`. A query with a
 * Lithuanian letter matches only keys with that letter; any other query takes the records whose
 * Lithuanian key starts with it first, then those reached through their ASCII key, so `zod` finds `žõdis`.
 */
export function suggest(index: SearchIndex, query: string, accept: (record: SearchRecord) => boolean = () => true, limit = SUGGESTION_LIMIT): SearchRecord[] {
	const typed = lithuanianKey(query.trim());
	if (!typed) return [];
	const result: SearchRecord[] = [];
	const add = (test: (record: SearchRecord) => boolean) => {
		for (const record of index.entries) {
			if (result.length >= limit) return;
			if (result.indexOf(record) < 0 && accept(record) && test(record)) result.push(record);
		}
	};
	add((record) => record.k[0].indexOf(typed) === 0);
	const other = LITHUANIAN_LETTER.test(typed) ? typed : asciiKey(typed);
	add((record) => record.k.some((key) => key.indexOf(other) === 0));
	return result;
}

/** `1 pasiūlymas`, `3 pasiūlymai`, `10 pasiūlymų`. */
export function countText(count: number): string {
	const last = count % 10;
	const teen = count % 100 >= 11 && count % 100 <= 19;
	const word = last === 1 && !teen ? 'pasiūlymas' : last >= 2 && !teen ? 'pasiūlymai' : 'pasiūlymų';
	return `${count} ${word}`;
}

/** The entry key of a record: its page address without `.html`. */
export const entryOf = (record: SearchRecord) => record.u.replace(/\.html$/, '');

export type WordKind = 'pronoun' | 'adjective';

/** Takes the adjectives and participles, minus the entries a card already holds. */
export const acceptAdjective = (held: string[]) => (record: SearchRecord) => held.indexOf(entryOf(record)) < 0 && (record.p === 'adjective' || record.p === 'participle');
