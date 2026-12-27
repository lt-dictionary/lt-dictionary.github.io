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
export type DerivedNoun = { text: string; entry: string };

/** A word of a verb frame, with the key of its entry when the entry is published. */
export type Linked = { text: string; entry?: string };
/** A slot of a verb's frame: its role, the case and number it asks for, and each filler's form there. */
export type FrameSlot = { role: string; case: string; number: string; preposition?: Linked; fillers: Linked[] };
/** A slot of a verb frame that an entry fills, with the entry's form there. */
export type FrameUse = { verb: Linked; role: string; case: string; number: string; preposition?: Linked; text: string };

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
	/** Every form of the base cell with stress marks, main first. */
	stressedForms: string[];
	/** Every form of the base cell and the tables without stress marks, each once. */
	plainForms: string[];
	facts: Fact[];
	tables: Table[];
	participles: Participle[];
	idioms: Idiom[];
	derivedNouns: DerivedNoun[];
	categories: CategoryPosition[];
	frame?: FrameSlot[];
	usedIn?: FrameUse[];
	translations?: Translations;
	senses?: Sense[];
	examples?: Example[];
	phrases?: { text: string }[];
	collocations?: string[];
	synonyms?: Related[];
	antonyms?: Related[];
};

/** What a page renders: a release entry with every usage field present, empty when the release has none. */
export type Display = Required<ReleaseEntry>;

export type Entry = { key: string; baseForm: string; plain: string; display: Display };

export type Names = { en: string; ru: string; lt: string };

/** `schemes/<id>.json` of the categories release. */
export type ReleaseScheme = { id: string; names: Names };

/** `categories/<id>.json` of the categories release. */
export type ReleaseCategory = { id: string; scheme: string; position: number; names: Names; members: { text: string; pos: string }[] };

/** `sentences/verb/<slug>.json` of the dictionary release: what the engine under `sentence/` composes a verb's sentences from. */
export type SentenceFile = {
	verb: string;
	parts: import('lt-sentence').Parts;
	lemmas: Record<string, { plain: string; gender?: 'masculine' | 'feminine'; cells: Record<string, string[]> }>;
};

/** The release's grammar/cases.json: per case its endings in every column, its numerals and its description. */
export type CaseName = 'nominative' | 'genitive' | 'dative' | 'accusative' | 'instrumental' | 'locative' | 'vocative';
export type CaseExample = { baseForm: string; entry?: string };
export type CaseEndings = { nominative: string; singular: string[]; plural: string[] };
export type CaseReferenceEntry = {
	case: CaseName;
	/** A phrase with the gap `___` for a noun's form. */
	phrase: string;
	description?: string;
	numerals: Record<'masculine' | 'feminine', { singular: string; plural: string }>;
	nouns: ({ key: string; gender: 'masculine' | 'feminine'; example: CaseExample } & CaseEndings)[];
	adjectives: { key: string; example: CaseExample; masculine: CaseEndings; feminine: CaseEndings }[];
};
export type CaseReference = { cases: CaseReferenceEntry[] };

export type Person = 'firstSingular' | 'secondSingular' | 'thirdSingular' | 'firstPlural' | 'secondPlural' | 'thirdPlural';
/** A list for each person that has one, the main ending or form first. */
export type ByPerson = Partial<Record<Person, string[]>>;
export type ExampleVerb = { infinitive: string; entry?: string };
export type VerbType = { key: string; endings: ByPerson; examples: (ExampleVerb & { forms: ByPerson })[] };
export type InfinitiveTense = { key: 'pastFrequent' | 'future' | 'conditional' | 'imperative'; endings: ByPerson; forms: ByPerson };
export type ConsonantChange = { before: string; after: string; place: 'softening' | 'future' | 'imperative'; from: string; to: string; entry?: string };
/** The release's grammar/conjugation.json. */
export type ConjugationReference = {
	verbs: (ExampleVerb & { present: string; past: string })[];
	present: VerbType[];
	past: VerbType[];
	infinitive: { example: ExampleVerb; tenses: InfinitiveTense[] };
	changes: ConsonantChange[];
};

/** `young`: the word names the young of its base's animal. */
export type DiminutiveWord = { text: string; entry?: string; young?: true };
export type NounGender = 'masculine' | 'feminine';
/** The stressed ending of every cell, by cell path (`declension.singular.genitive`), for one nominative ending. */
export type DiminutiveDeclension = { ending: string; gender: NounGender; cells: Record<string, string> };
/** The release's grammar/diminutives.json. */
export type DiminutiveReference = {
	suffixes: {
		suffix: string;
		endings: Partial<Record<NounGender, string>>;
		stem: 'oneSyllable' | 'longer' | 'any';
		softens: boolean;
		accentClass: string;
		examples: { base: DiminutiveWord; diminutive: DiminutiveWord }[];
	}[];
	declensions: DiminutiveDeclension[];
	nouns: { text: string; entry?: string; gender: NounGender; diminutives: (DiminutiveWord & { suffix: string })[] }[];
};
/** The release's grammar/formed-diminutives.json: by entry key and suffix, the words the rules form that the reference does not hold. */
export type FormedDiminutives = Record<string, Record<string, string>>;
export type Diminutives = { reference: DiminutiveReference; formed: FormedDiminutives };
