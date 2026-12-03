import type { Display } from './data';

/** `lt` is the Lithuanian pronoun a conjugation row is known by, shown next to the English. */
export type Label = { en: string; lt?: string };

export const LABELS: Record<string, Label> = {
	nominative: { en: 'nominative' },
	genitive: { en: 'genitive' },
	dative: { en: 'dative' },
	accusative: { en: 'accusative' },
	instrumental: { en: 'instrumental' },
	locative: { en: 'locative' },
	vocative: { en: 'vocative' },

	firstSingular: { en: '1st person singular', lt: 'aš' },
	secondSingular: { en: '2nd person singular', lt: 'tu' },
	thirdSingular: { en: '3rd person singular', lt: 'jis / ji' },
	firstPlural: { en: '1st person plural', lt: 'mes' },
	secondPlural: { en: '2nd person plural', lt: 'jūs' },
	thirdPlural: { en: '3rd person plural', lt: 'jie / jos' },

	singular: { en: 'singular' },
	plural: { en: 'plural' },
	masculine: { en: 'masculine' },
	feminine: { en: 'feminine' },
	'masculine.singular': { en: 'masculine singular' },
	'masculine.plural': { en: 'masculine plural' },
	'feminine.singular': { en: 'feminine singular' },
	'feminine.plural': { en: 'feminine plural' },

	present: { en: 'present' },
	past: { en: 'past' },
	pastFrequent: { en: 'past frequentative' },
	future: { en: 'future' },
	conditional: { en: 'conditional' },
	imperative: { en: 'imperative' },
	infinitive: { en: 'infinitive' },

	declension: { en: 'declension' },
	pronominal: { en: 'pronominal (definite) forms' },
	conjugation: { en: 'conjugation' },
	degrees: { en: 'degrees of comparison' },
	comparative: { en: 'comparative' },
	superlative: { en: 'superlative' },
	form: { en: 'form' },
	baseForm: { en: 'base form' },

	reflexive: { en: 'reflexive' },
	governs: { en: 'governs' },
	derivedFrom: { en: 'from' },
	imperfective: { en: 'imperfective' },
	perfective: { en: 'perfective' },
	biaspectual: { en: 'biaspectual' },
	interrogative: { en: 'interrogative pronoun' },
	demonstrative: { en: 'demonstrative pronoun' },
	other: { en: 'other pronoun' },

	'present-active': { en: 'present active participle' },
	'past-active': { en: 'past active participle' },
	'past-passive': { en: 'past passive participle' },
	'present-passive': { en: 'present passive participle' },
	'future-passive': { en: 'future passive participle' },
	necessitative: { en: 'necessitative participle' }
};

export const LANGUAGES: Record<string, string> = {
	en: 'English',
	ru: 'Russian',
	de: 'German',
	lt: 'Lithuanian'
};

export const PARTS_OF_SPEECH: Record<string, string> = {
	noun: 'noun',
	verb: 'verb',
	adjective: 'adjective',
	adverb: 'adverb',
	participle: 'participle',
	pronoun: 'pronoun',
	preposition: 'preposition',
	conjunction: 'conjunction',
	particle: 'particle',
	interjection: 'interjection'
};

/** The Lithuanian question of each case a preposition can govern, shown beside its English name. */
export const CASE_QUESTIONS: Record<string, string> = {
	genitive: 'ko?',
	dative: 'kam?',
	accusative: 'ką?',
	instrumental: 'kuo?',
	locative: 'kur?'
};

export function label(key: string): Label {
	const found = LABELS[key];
	if (!found) throw new Error(`No English text for the label key "${key}"`);
	return found;
}

export function languageName(code: string): string {
	const found = LANGUAGES[code];
	if (!found) throw new Error(`No English name for the language "${code}"`);
	return found;
}

export function partOfSpeech(key: string): string {
	const found = PARTS_OF_SPEECH[key];
	if (!found) throw new Error(`No English name for the part of speech "${key}"`);
	return found;
}

export function caseQuestion(key: string): string {
	const found = CASE_QUESTIONS[key];
	if (!found) throw new Error(`No question for the case "${key}"`);
	return found;
}

export function capitalize(text: string): string {
	return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Every key in `entries` the website has no English text for, prefixed by the table it belongs in.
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
	}
	return [...missing].sort();
}
