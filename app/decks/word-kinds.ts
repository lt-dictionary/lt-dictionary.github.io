import type { SearchRecord } from '../../shared/search/match';

/** The entry key of a record: its page address without `.html`. */
export const entryOf = (record: SearchRecord) => record.u.replace(/\.html$/, '');

/** The parts of speech whose entry pages have tables of forms. */
const INFLECTED = ['noun', 'verb', 'adjective', 'participle', 'pronoun'];

export const hasForms = (record: SearchRecord) => INFLECTED.indexOf(record.p) >= 0;

export type WordKind = 'pronoun' | 'adjective';

/** Takes the adjectives and participles, minus the entries a card already holds. */
export const acceptAdjective = (held: string[]) => (record: SearchRecord) => held.indexOf(entryOf(record)) < 0 && (record.p === 'adjective' || record.p === 'participle');
