import type { Display } from './data';

import { PARTS_OF_SPEECH } from '../../shared/parts-of-speech';
import { html, type Html } from './html';

/**
 * `text` is the term as it reads inside a sentence, an example label or a note (`vardininkas`, `vns.`);
 * a table heading capitalizes it unless `heading` gives the heading's own text (`Vienaskaita`), and a
 * table title capitalizes it unless `title` does (`Liepiamoji nuosaka`). `pronoun` is the pronoun a
 * conjugation row is known by, shown before the person.
 */
export type Label = { text: string; heading?: string; title?: string; pronoun?: string };

export const LABELS: Record<string, Label> = {
	nominative: { text: 'vardininkas' },
	genitive: { text: 'kilmininkas' },
	dative: { text: 'naudininkas' },
	accusative: { text: 'galininkas' },
	instrumental: { text: 'įnagininkas' },
	locative: { text: 'vietininkas' },
	vocative: { text: 'šauksmininkas' },

	firstSingular: { text: '1 asm. vns.', pronoun: 'aš' },
	secondSingular: { text: '2 asm. vns.', pronoun: 'tu' },
	thirdSingular: { text: '3 asm. vns.', pronoun: 'jis / ji' },
	firstPlural: { text: '1 asm. dgs.', pronoun: 'mes' },
	secondPlural: { text: '2 asm. dgs.', pronoun: 'jūs' },
	thirdPlural: { text: '3 asm. dgs.', pronoun: 'jie / jos' },

	singular: { text: 'vns.', heading: 'Vienaskaita' },
	plural: { text: 'dgs.', heading: 'Daugiskaita' },
	masculine: { text: 'vyr. g.' },
	feminine: { text: 'mot. g.' },
	'masculine.singular': { text: 'vyr. vns.', heading: 'vyr. vns.' },
	'masculine.plural': { text: 'vyr. dgs.', heading: 'vyr. dgs.' },
	'feminine.singular': { text: 'mot. vns.', heading: 'mot. vns.' },
	'feminine.plural': { text: 'mot. dgs.', heading: 'mot. dgs.' },

	present: { text: 'esamasis' },
	past: { text: 'būtasis kartinis' },
	pastFrequent: { text: 'būtasis dažninis' },
	future: { text: 'būsimasis' },
	conditional: { text: 'tariamoji' },
	imperative: { text: 'liepiamoji', heading: 'Forma', title: 'Liepiamoji nuosaka' },
	infinitive: { text: 'bendratis' },

	declension: { text: 'linksniavimas' },
	pronominal: { text: 'įvardžiuotinės formos' },
	conjugation: { text: 'asmenavimas' },
	degrees: { text: 'laipsniai' },
	comparative: { text: 'aukštesnysis laipsnis' },
	superlative: { text: 'aukščiausiasis laipsnis' },
	form: { text: 'forma' },
	baseForm: { text: 'pagrindinė forma' },

	reflexive: { text: 'sangrąžinis' },
	governs: { text: 'valdo' },
	derivedFrom: { text: 'iš' },
	imperfective: { text: 'eigos veikslas' },
	perfective: { text: 'įvykio veikslas' },
	biaspectual: { text: 'dvigubas veikslas' },
	personal: { text: 'asmeninis įvardis' },
	interrogative: { text: 'klausiamasis įvardis' },
	demonstrative: { text: 'parodomasis įvardis' },
	other: { text: 'kitas įvardis' },

	'present-active': { text: 'veikiamasis esamojo laiko dalyvis' },
	'past-active': { text: 'veikiamasis būtojo laiko dalyvis' },
	'past-passive': { text: 'neveikiamasis būtojo laiko dalyvis' },
	'present-passive': { text: 'neveikiamasis esamojo laiko dalyvis' },
	'future-passive': { text: 'neveikiamasis būsimojo laiko dalyvis' },
	necessitative: { text: 'reikiamybės dalyvis' }
};

export const LANGUAGES: Record<string, string> = {
	en: 'anglų',
	ru: 'rusų',
	de: 'vokiečių',
	lt: 'lietuvių'
};

/** The question of each case a preposition can govern, shown beside the case's name. */
export const CASE_QUESTIONS: Record<string, string> = {
	nominative: 'kas?',
	genitive: 'ko?',
	dative: 'kam?',
	accusative: 'ką?',
	instrumental: 'kuo?',
	locative: 'kur?'
};

/** The adjective questions of each case with questions, masculine then feminine; the vocative has none. */
export const ADJECTIVE_QUESTIONS: Record<string, [string, string]> = {
	nominative: ['koks?', 'kokia?'],
	genitive: ['kokio?', 'kokios?'],
	dative: ['kokiam?', 'kokiai?'],
	accusative: ['kokį?', 'kokią?'],
	instrumental: ['kokiu?', 'kokia?'],
	locative: ['kokiame?', 'kokioje?']
};

/**
 * The short names a table shows in place of a case's or a number's heading; the full heading is the
 * abbreviation's title, which the deck script also reads for a card's label.
 */
export const ABBREVIATIONS: Record<string, string> = {
	nominative: 'V.',
	genitive: 'K.',
	dative: 'N.',
	accusative: 'G.',
	instrumental: 'Įn.',
	locative: 'Vt.',
	vocative: 'Š.',
	singular: 'Vien.',
	plural: 'Daug.'
};

/** A table heading by its short name, `<abbr title="Kilmininkas">K.</abbr>`, or the plain heading for a key with none. */
export function abbreviated(key: string): Html {
	const short = ABBREVIATIONS[key];
	return short ? html`<abbr title="${heading(key)}">${short}</abbr>` : html`${heading(key)}`;
}

/** The words of the case page and of the case tooltip. */
export const CASE_LABELS = {
	title: 'Linksniai',
	overview: 'Linksniai ir jų klausimai',
	caseColumn: 'Linksnis',
	questionsColumn: 'Klausimai',
	descriptionColumn: 'Vartojimas',
	nouns: 'Daiktavardžiai',
	adjectives: 'Būdvardžiai',
	numerals: 'Skaitvardžiai',
	masculine: 'Vyriškoji giminė',
	feminine: 'Moteriškoji giminė',
	more: 'Plačiau: linksnių lentelė'
};

/** The words of the conjugation page. */
export const CONJUGATION_LABELS = {
	title: 'Asmenavimas',
	principalParts: 'Pagrindinės formos',
	infinitive: 'Bendratis',
	present: 'Esamasis laikas',
	past: 'Būtasis kartinis laikas',
	fromInfinitive: 'Formos iš bendraties',
	tenses: {
		pastFrequent: 'Būtasis dažninis laikas',
		future: 'Būsimasis laikas',
		conditional: 'Tariamoji nuosaka',
		imperative: 'Liepiamoji nuosaka'
	},
	noForm: 'nėra',
	changes: 'Priebalsių pokyčiai',
	changeColumn: 'Pokytis',
	placeColumn: 'Kur',
	exampleColumn: 'Pavyzdys',
	places: { softening: 'prieš -iu, -iau', future: 'būsimasis laikas', imperative: 'liepiamoji nuosaka' }
};

/** The words of the diminutives page's tables; the generator's own are in diminutives/labels.ts. */
export const DIMINUTIVE_LABELS = {
	title: 'Mažybiniai žodžiai',
	suffixes: 'Priesagos',
	masculine: 'Vyriškosios giminės žodžiai',
	feminine: 'Moteriškosios giminės žodžiai',
	suffixColumn: 'Priesaga',
	stemColumn: 'Kamienas',
	consonantColumn: 'Priebalsiai',
	accentClassColumn: 'Kirčiuotė',
	examplesColumn: 'Pavyzdžiai',
	nounColumn: 'Daiktavardis',
	stems: { oneSyllable: 'vieno skiemens', longer: 'dviejų ar daugiau skiemenų', any: 'bet koks' }
};

/** The questions of a case as one line: the noun question, then the adjective questions (`ko? kokio? kokios?`). */
export function caseQuestionLine(key: string): string {
	if (key === 'vocative') return '';
	const adjective = ADJECTIVE_QUESTIONS[key];
	if (!adjective) throw new Error(`No adjective questions for the case "${key}"`);
	return [caseQuestion(key), ...adjective].join(' ');
}

/** The Lithuanian label of each role a verb frame's slot can have. */
export const ROLE_LABELS: Record<string, string> = {
	PAT: 'Objektas',
	MEANS: 'Priemonė',
	ROUTE: 'Kelias',
	DIR3: 'Kryptis',
	LOC: 'Vieta'
};

/**
 * The words of the builder page's controls and exercises. The builder script receives them in the
 * page's data, so its bundle does not carry the other labels.
 */
export const BUILDER_LABELS = {
	title: 'sakinių konstruktorius',
	index: 'Sakinių konstruktorius',
	examples: 'Sakinių pavyzdžiai',
	compose: 'Sudarykite sakinį',
	subject: 'Asmuo',
	tense: 'Laikas',
	marker: 'Laiko žodis',
	none: 'nėra',
	determiner: 'Įvardis',
	adjective: 'Būdvardis',
	another: 'Kitas sakinys',
	exercise: 'Pratimas',
	fillVerb: 'Įrašykite veiksmažodį',
	fillGroup: 'Įrašykite žodžių junginį',
	answer: 'Atsakymas',
	check: 'Tikrinti',
	right: 'Teisingai!',
	wrong: 'Neteisingai. Teisingas atsakymas:',
	tenses: { present: 'esamasis', past: 'būtasis kartinis', future: 'būsimasis' }
};

export type BuilderLabels = typeof BUILDER_LABELS;

export function roleLabel(key: string): string {
	const found = ROLE_LABELS[key];
	if (!found) throw new Error(`No Lithuanian label for the role "${key}"`);
	return found;
}

export function label(key: string): Label {
	const found = LABELS[key];
	if (!found) throw new Error(`No Lithuanian text for the label key "${key}"`);
	return found;
}

export function languageName(code: string): string {
	const found = LANGUAGES[code];
	if (!found) throw new Error(`No Lithuanian name for the language "${code}"`);
	return found;
}

export function partOfSpeech(key: string): string {
	const found = PARTS_OF_SPEECH[key];
	if (!found) throw new Error(`No Lithuanian name for the part of speech "${key}"`);
	return found;
}

export function caseQuestion(key: string): string {
	const found = CASE_QUESTIONS[key];
	if (!found) throw new Error(`No question for the case "${key}"`);
	return found;
}

/** The text of [key] as a row or column heading. */
export function heading(key: string): string {
	const found = label(key);
	return found.heading ?? capitalize(found.text);
}

/** The text of [key] as a table title. */
export function tableTitleText(key: string): string {
	const found = label(key);
	return found.title ?? capitalize(found.text);
}

export function capitalize(text: string): string {
	return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Every key in `entries` the website has no Lithuanian text for, prefixed by the table it belongs in.
 * Checked before any page is written, so a new key in the release fails the build instead of
 * reaching a page as a raw key.
 */
export function missingLabels(entries: { key: string; display: Display }[]): string[] {
	const missing = new Set<string>();
	const need = (table: Record<string, unknown>, prefix: string, key: string) => {
		if (!(key in table)) missing.add(`${prefix}${key}`);
	};
	const languages = (record: Record<string, unknown>) => Object.keys(record).forEach((code) => need(LANGUAGES, 'language:', code));

	for (const { key, display } of entries) {
		need(PARTS_OF_SPEECH, 'part of speech:', key.split('/')[0]);
		display.facts.forEach((fact) => need(LABELS, '', fact.key));
		const cases = [...display.facts.flatMap((fact) => fact.cases ?? []), ...display.senses.flatMap((sense) => (sense.case ? [sense.case] : []))];
		cases.forEach((c) => (need(LABELS, '', c), need(CASE_QUESTIONS, 'case question:', c)));
		languages(display.translations);
		for (const table of display.tables) {
			[table.title, ...table.rows, ...table.columns].forEach((k) => need(LABELS, '', k));
		}
		const examples = [...display.examples, ...display.senses.flatMap((sense) => sense.examples)];
		for (const example of examples) {
			example.label.forEach((k) => need(LABELS, '', k));
			languages(example.translations);
		}
		display.senses.forEach((sense) => languages(sense.translations));
		[...display.synonyms, ...display.antonyms].forEach((related) => languages(related.translations));
		display.participles.forEach((participle) => need(LABELS, '', participle.type));
		for (const slot of display.frame) {
			need(ROLE_LABELS, 'role:', slot.role);
			need(CASE_QUESTIONS, 'case question:', slot.case);
		}
	}
	return [...missing].sort();
}
