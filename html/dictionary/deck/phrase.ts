/**
 * Phrase cards: a noun's cell together with a pronoun and/or an adjective or participle in the same
 * number, case and gender. The words' forms are read from their own entry pages, so this module only
 * combines cells the page script has already read.
 */
import type { Forms, Gender, WordFormParams } from '../../../shared/decks/word-form';
import { plainSpelling } from '../../../shared/spelling';

/** Cells of an entry by cell key, each with every stressed form of the cell. */
export type WordCells = { entry: string; cells: Record<string, string[]> };
export type NounCell = { cell: string; label: string; forms: readonly string[] };
export type Noun = { entry: string; baseForm: string; gender: Gender; cells: NounCell[] };

/** The pronouns the phrase form offers, as their entry pages name them. */
export const PHRASE_PRONOUNS = [
	{ entry: 'pronoun/tas', text: 'tàs', page: 'pronoun/tas.html' },
	{ entry: 'pronoun/sis', text: 'šìs', page: 'pronoun/sis.html' },
	{ entry: 'pronoun/kitas', text: 'kìtas', page: 'pronoun/kitas.html' }
];

/** A noun cell `declension.<number>.<case>` is matched by a word cell `declension.<gender>.<number>.<case>`. */
const wordCell = (nounCell: string, gender: Gender) => {
	const [table, number, grammaticalCase] = nounCell.split('.');
	return table === 'declension' && number && grammaticalCase ? `declension.${gender}.${number}.${grammaticalCase}` : null;
};

/** Every combination of the words' forms, in phrase order, each joined by single spaces. */
function combinations(words: string[][]): string[] {
	let joined = [''];
	for (const forms of words) {
		const next: string[] = [];
		for (const start of joined) for (const form of forms) next.push(start ? `${start} ${form}` : form);
		joined = next;
	}
	return joined;
}

/**
 * The form of one phrase card per noun cell for which every word has a form in the noun's gender. `words` come
 * in phrase order, pronoun first; the noun goes last.
 */
export function phraseCards(noun: Noun, words: WordCells[]): WordFormParams[] {
	const pluralOnly = !noun.cells.some((cell) => cell.cell.startsWith('declension.singular.'));
	const nominative = `declension.${noun.gender}.${pluralOnly ? 'plural' : 'singular'}.nominative`;
	const baseWords = words.map((word) => word.cells[nominative]?.[0]);
	if (!words.length || baseWords.some((form) => !form)) return [];
	const baseForm = [...baseWords, noun.baseForm].join(' ');
	const cards: WordFormParams[] = [];
	for (const cell of noun.cells) {
		const key = wordCell(cell.cell, noun.gender);
		const wordForms = words.map((word) => (key ? word.cells[key] : undefined));
		if (wordForms.some((forms) => !forms || !forms.length)) continue;
		const parts = [...words.map((word, i) => ({ entry: word.entry, forms: wordForms[i]!.slice() })), { entry: noun.entry, forms: cell.forms.slice() }];
		cards.push({
			entry: noun.entry,
			cell: cell.cell,
			baseForm,
			label: cell.label,
			// Each word has a form in the cell, so there is at least one combination.
			forms: combinations(parts.map((part) => part.forms)) as unknown as Forms,
			gender: noun.gender,
			parts
		});
	}
	return cards;
}

/** The index of the first address that came earlier in the list, or -1 when each is there once. */
export function repeatedAt(addresses: string[]): number {
	for (let i = 1; i < addresses.length; i++) if (addresses.indexOf(addresses[i]) < i) return i;
	return -1;
}

/** A typed or stored word without stress marks, in lower case: what the search index's keys hold. */
export const searchKey = (text: string) => plainSpelling(text).trim();

type IndexEntry = { f: string; p: string; u: string; k: string[] };

/** The adjective or participle of the search index a typed word names, or none. */
export function findWord(entries: IndexEntry[], typed: string): IndexEntry | undefined {
	const key = searchKey(typed);
	if (!key) return undefined;
	return entries.find((entry) => (entry.p === 'adjective' || entry.p === 'participle') && (searchKey(entry.f) === key || entry.k.includes(key)));
}
