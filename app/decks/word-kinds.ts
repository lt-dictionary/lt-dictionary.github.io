import type { SearchRecord } from '../../shared/search/match';

/** The entry key of a record: its page address without `.html`. */
export const entryOf = (record: SearchRecord) => record.u.replace(/\.html$/, '');

export type WordKind = 'pronoun' | 'adjective';

/** Takes the adjectives and participles, minus the entries a card already holds. */
export const acceptAdjective = (held: string[]) => (record: SearchRecord) => held.indexOf(entryOf(record)) < 0 && (record.p === 'adjective' || record.p === 'participle');
