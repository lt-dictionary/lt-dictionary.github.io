/**
 * The shapes the website reads from the public releases (lt-dictionary/lt-dictionary and
 * lt-dictionary/lt-categories). Written here rather than imported, so the website builds from the two
 * data repositories alone. The usage fields are optional: the first release has none of them.
 */

export type Translations = Record<string, string[]>;

export type Example = {
	/** Path of the paradigm cell the example illustrates, after the paradigm itself. */
	label: string[];
	text: string;
	translations: Record<string, string>;
};

export type Table = {
	title: string;
	/** The entry's own word that belongs in the title, such as a comparative's base form. */
	titleText: string | null;
	rows: string[];
	columns: string[];
	/** column → row → form */
	cells: Record<string, Record<string, string>>;
};

/** `cases`: the case keys a preposition governs, under the fact key `governs`. */
export type Fact = { key: string; text?: string; entry?: string; cases?: string[] };

export type Related = { text: string; entry?: string; translations: Translations };

export type Participle = { text: string; type: string; entry: string };
export type Idiom = { text: string; entry: string };

/** A source with a URL that some translation or sense of the entry comes from. `page`: the entry's page at that source. */
export type Attribution = { name: string; url: string; license?: string; licenseUrl?: string; page?: string };

/** `source`: the name of the sense's source. `case`: the case key a sense of a preposition is used with. */
export type Sense = { text: string; translations: Record<string, string>; source?: { name: string }; case?: string; examples: Example[] };

/** `position`: the member's place in the category, from 1. */
export type CategoryPosition = { id: string; scheme: string; position: number };

/** One file of the dictionary release, `entries/<key>.json`. */
export type ReleaseEntry = {
	key: string;
	id: string;
	pos: string;
	baseForm: string;
	/** The base form without stress marks, letter case kept. */
	plain: string;
	facts: Fact[];
	tables: Table[];
	participles: Participle[];
	idioms: Idiom[];
	categories: CategoryPosition[];
	translations?: Translations;
	senses?: Sense[];
	examples?: Example[];
	phrases?: { text: string }[];
	collocations?: string[];
	synonyms?: Related[];
	antonyms?: Related[];
	attributions?: Attribution[];
	unverified?: boolean;
};

/** What a page renders: a release entry with every usage field present, empty when the release has none. */
export type Display = Required<ReleaseEntry>;

export type Entry = { key: string; baseForm: string; plain: string; unverified: boolean; display: Display };

export type Names = { en: string; ru: string; lt: string };

/** `schemes/<id>.json` of the categories release. */
export type ReleaseScheme = { id: string; names: Names };

/** `categories/<id>.json` of the categories release. */
export type ReleaseCategory = { id: string; scheme: string; position: number; names: Names; members: { text: string; pos: string }[] };
