/** What the site's build writes for the diminutives generator, and how a script gets a word's forms from it. */
import type { DiminutiveDeclension, NounGender } from '../data';

/** The file at the website's root, and its format version: a script refuses a version it does not know. */
export const GENERATOR_DATA = 'diminutives.json';
export const GENERATOR_DATA_VERSION = 1;

/** `page`: the address of the word's entry page from the website's root, when it has one. */
export type GeneratedWord = { text: string; page?: string; young?: true };
/** The diminutives of one noun in the order of the suffixes; a group without a word is absent. */
export type NounDiminutives = { used?: GeneratedWord[]; formed?: string[] };
export type GeneratorData = {
	version: number;
	declensions: DiminutiveDeclension[];
	/** By the address of the noun's entry page, as the search index gives it. */
	nouns: Record<string, NounDiminutives>;
};

/** The data, or an error when it is of a version this script would misread. */
export function readGeneratorData(json: unknown): GeneratorData {
	const data = json as GeneratorData;
	if (!data || data.version !== GENERATOR_DATA_VERSION || !data.nouns || !Array.isArray(data.declensions)) {
		throw new Error(`Unknown version of the diminutives: ${data && data.version}`);
	}
	return data;
}

const NOMINATIVE = 'declension.singular.nominative';

/** A diminutive's gender and its form in every cell. */
export function declensionOf(word: string, declensions: DiminutiveDeclension[]): { gender: NounGender; forms: Record<string, string> } {
	// The longest ending wins: a word in -iukas also ends in -ukas.
	const fitting = declensions.filter(({ cells }) => word.endsWith(cells[NOMINATIVE])).sort((a, b) => b.ending.length - a.ending.length);
	if (!fitting.length) throw new Error(`No declension for ${word}`);
	const { gender, cells } = fitting[0];
	const stem = word.slice(0, -cells[NOMINATIVE].length);
	const forms: Record<string, string> = {};
	for (const cell of Object.keys(cells)) forms[cell] = stem + cells[cell];
	return { gender, forms };
}
