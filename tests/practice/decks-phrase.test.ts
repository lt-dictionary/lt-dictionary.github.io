import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

import { type CellsOf, cardWords, commonWords, joinWords, rebuild, replaceCards } from '../../app/decks/phrase';
import type { AnswerResult, StoredCard } from '../../shared/decks/cards';
import { asTypedCard, type Forms, type TypedCard, typedCard } from '../../shared/decks/word-form';

const EXAMPLES: { before: unknown; after: unknown }[] = JSON.parse(readFileSync(resolve(__dirname, '../../checks/practice/deck-examples.json'), 'utf8')).examples;

/** Feminine cells of the words, copied from the dictionary website's entry pages. */
const CELLS: Record<string, Record<string, string[]>> = {
	'pronoun/sis': { 'singular.nominative': ['šì'], 'plural.genitive': ['šių̃'], 'plural.accusative': ['šiàs'], 'plural.nominative': ['šiõs'] },
	'pronoun/tas': { 'singular.nominative': ['tà'], 'plural.genitive': ['tų̃'], 'plural.accusative': ['tàs'], 'plural.nominative': ['tõs'] },
	'adjective/naujas': { 'singular.nominative': ['naujà'], 'plural.genitive': ['naujų̃'], 'plural.accusative': ['naujàs'], 'singular.vocative': ['naujà'], 'plural.nominative': ['naũjos'] },
	'adjective/brangus': { 'singular.nominative': ['brangì'], 'plural.genitive': ['brangių̃'], 'plural.accusative': ['brangiàs'] },
	'adjective/baltas': { 'singular.nominative': ['baltà'], 'plural.genitive': ['baltų̃'], 'plural.accusative': ['báltas'] },
	'adjective/platus': { 'singular.nominative': ['platì'], 'plural.genitive': ['plačių̃'], 'plural.accusative': ['plačiàs'] }
};
const cellsOf: CellsOf = (entry) => {
	const cells = CELLS[entry];
	if (!cells) return undefined;
	const named: Record<string, string[]> = {};
	for (const cell in cells) named[`declension.feminine.${cell}`] = cells[cell];
	return named;
};

const NOUN: Record<string, { label: string; forms: Forms }> = {
	'plural.genitive': { label: 'Linksniavimas: Kilmininkas, Daugiskaita', forms: ['gãtvių'] },
	'plural.accusative': { label: 'Linksniavimas: Galininkas, Daugiskaita', forms: ['gatvès'] },
	'singular.vocative': { label: 'Linksniavimas: Šauksmininkas, Vienaskaita', forms: ['gãtve'] }
};

/** The card of gãtvė's cell with the given words, built as the website builds it. */
function gatve(cell: string, entries: string[] = [], results: AnswerResult[] = []): TypedCard {
	const plain = typedCard({ entry: 'noun/gatve', cell: `declension.${cell}`, baseForm: 'gãtvė', label: NOUN[cell].label, forms: NOUN[cell].forms, gender: 'feminine' });
	return { ...rebuild({ ...plain, addedAt: '2026-12-01', results }, entries, cellsOf, false)!, results };
}
const RIGHT: AnswerResult = { right: true, revealed: 0 };
/** The card with its base form, gender, entry or cell changed. */
const changed = (card: TypedCard, params: Partial<TypedCard['params']>): TypedCard => ({ ...card, params: { ...card.params, ...params } });

const read = (card: TypedCard | null) => card && `${card.params.baseForm} | ${card.params.forms.join(', ')} | ${card.key}`;

describe('a card read for its words', () => {
	test('a phrase card gives its words in phrase order with the forms of its base form', () => {
		expect(cardWords(gatve('plural.genitive', ['pronoun/tas', 'adjective/naujas']))).toEqual([
			{ entry: 'pronoun/tas', shown: 'tà' },
			{ entry: 'adjective/naujas', shown: 'naujà' }
		]);
	});

	test('a plain card of a noun has no words', () => {
		expect(cardWords(gatve('plural.genitive'))).toEqual([]);
	});

	test('a card whose base form does not have one word per part cannot be rebuilt', () => {
		const card = changed(gatve('plural.genitive', ['pronoun/tas']), { baseForm: 'tà ilgà gãtvė' });
		expect(cardWords(card)).toBeNull();
		expect(rebuild(card, [], cellsOf, false)).toBeNull();
	});

	test('a card without a gender, or of a verb, cannot be rebuilt', () => {
		expect(cardWords(changed(gatve('plural.genitive'), { gender: undefined }))).toBeNull();
		expect(cardWords(changed(gatve('plural.genitive'), { entry: 'verb/eiti', cell: 'conjugation.present.3' }))).toBeNull();
	});

	test('every typed card of checks/practice/deck-examples.json reads, its words as its parts say', () => {
		const cards = EXAMPLES.flatMap((example) => [example.before, example.after]).flatMap((state: any) => (state?.version === 2 ? state.decks : []).flatMap((deck: any) => deck.cards as StoredCard[])).flatMap((card) => asTypedCard(card) ?? []);
		expect(cards.length).toBeGreaterThan(0);
		for (const card of cards) {
			const words = cardWords(card);
			if (!card.params.gender) expect(words).toBeNull();
			else expect(words!.map((word) => word.entry)).toEqual((card.params.parts ?? []).slice(0, -1).map((part: { entry: string }) => part.entry));
		}
	});
});

describe('a card rebuilt with other words', () => {
	test('removing naũjas from šių̃ naujų̃ gãtvių gives šių̃ gãtvių, with its key and no results', () => {
		const card = gatve('plural.genitive', ['pronoun/sis', 'adjective/naujas'], [RIGHT, RIGHT, RIGHT]);
		const next = rebuild(card, ['pronoun/sis'], cellsOf, false)!;
		expect(read(next)).toBe('šì gãtvė | šių̃ gãtvių | noun/gatve#declension.plural.genitive+pronoun/sis');
		expect(next.results).toEqual([]);
		expect(next.addedAt).toBe('2026-12-01');
	});

	test('adding a pronoun to a plain card reads its forms from the word cells', () => {
		expect(read(rebuild(gatve('plural.accusative'), ['pronoun/sis'], cellsOf, false))).toBe('šì gãtvė | šiàs gatvès | noun/gatve#declension.plural.accusative+pronoun/sis');
	});

	test('with no words left the card becomes the plain card of its cell', () => {
		const next = rebuild(gatve('plural.genitive', ['pronoun/tas']), [], cellsOf, false)!;
		expect(read(next)).toBe('gãtvė | gãtvių | noun/gatve#declension.plural.genitive');
		expect(next.params.parts).toBeUndefined();
	});

	test('a vocative card leaves the pronoun out: naujà gãtve without tàs', () => {
		expect(read(rebuild(gatve('singular.vocative'), ['pronoun/tas', 'adjective/naujas'], cellsOf, false))).toBe('naujà gãtvė | naujà gãtve | noun/gatve#declension.singular.vocative+adjective/naujas');
	});

	test('a card whose key stays is kept as it is, results and all', () => {
		const card = gatve('singular.vocative', ['adjective/naujas'], [RIGHT]);
		expect(rebuild(card, ['pronoun/sis', 'adjective/naujas'], cellsOf, false)).toBe(card);
	});

	test('with the noun all plural, a new word is shown in its nominative plural', () => {
		expect(rebuild(gatve('plural.genitive'), ['pronoun/sis'], cellsOf, true)!.params.baseForm).toBe('šiõs gãtvė');
	});

	test('a word not loaded, or without the cell, gives no card', () => {
		expect(rebuild(gatve('plural.genitive'), ['adjective/didelis'], cellsOf, false)).toBeNull();
		expect(rebuild(gatve('singular.vocative'), ['adjective/brangus'], cellsOf, false)).toBeNull();
	});
});

describe('the words every card of a noun holds', () => {
	test('cards with the same words hold them', () => {
		expect(commonWords([gatve('plural.genitive', ['pronoun/sis']), gatve('plural.accusative', ['pronoun/sis'])])).toEqual([{ entry: 'pronoun/sis', shown: 'šì' }]);
	});

	test('a vocative card is compared without the pronoun, and the words come with the pronoun', () => {
		const cards = [gatve('singular.vocative', ['adjective/naujas']), gatve('plural.genitive', ['pronoun/tas', 'adjective/naujas'])];
		expect(commonWords(cards)!.map((word) => word.entry)).toEqual(['pronoun/tas', 'adjective/naujas']);
	});

	test('cards with other words, or a card that cannot be rebuilt, hold none in common', () => {
		expect(commonWords([gatve('plural.genitive', ['pronoun/sis']), gatve('plural.accusative', ['pronoun/tas'])])).toBeNull();
		expect(commonWords([gatve('plural.genitive'), changed(gatve('plural.accusative', ['pronoun/tas']), { baseForm: 'gãtvė' })])).toBeNull();
	});
});

describe('joining the words of a noun cards', () => {
	test('šių̃ brangių̃ gãtvių with tàs báltas gatvès: the first pronoun and both adjectives, tà dropped from 1 card', () => {
		const cards = [gatve('plural.genitive', ['pronoun/sis', 'adjective/brangus']), gatve('plural.accusative', ['pronoun/tas', 'adjective/baltas'])];
		const join = joinWords(cards);
		expect(join).toEqual({ entries: ['pronoun/sis', 'adjective/brangus', 'adjective/baltas'], lost: [{ word: { entry: 'pronoun/tas', shown: 'tà' }, cards: 1 }], gone: 0 });
		expect(cards.map((card) => rebuild(card, join.entries, cellsOf, false)!.params.forms[0])).toEqual(['šių̃ brangių̃ baltų̃ gãtvių', 'šiàs brangiàs báltas gatvès']);
	});

	test('words only added drop nothing', () => {
		expect(joinWords([gatve('plural.genitive', ['adjective/naujas']), gatve('plural.accusative')])).toEqual({ entries: ['adjective/naujas'], lost: [], gone: 0 });
	});

	test('of more than 3 adjectives the first 3 stay and the 4th is named as dropped', () => {
		const join = joinWords([gatve('plural.genitive', ['adjective/naujas', 'adjective/platus']), gatve('plural.accusative', ['adjective/brangus', 'adjective/baltas'])]);
		expect(join.entries).toEqual(['adjective/naujas', 'adjective/platus', 'adjective/brangus']);
		expect(join.lost).toEqual([{ word: { entry: 'adjective/baltas', shown: 'baltà' }, cards: 1 }]);
	});

	test('gãtvių and tų̃ gãtvių fall together: one card goes, the first stays at its place', () => {
		const cards = [gatve('plural.genitive'), gatve('plural.genitive', ['pronoun/tas']), gatve('plural.accusative')];
		const join = joinWords(cards);
		expect(join).toEqual({ entries: ['pronoun/tas'], lost: [], gone: 1 });
		const rebuilt = new Map(cards.map((card) => [card.key, rebuild(card, join.entries, cellsOf, false)!]));
		expect(replaceCards(cards, rebuilt, true)!.map((card) => (card as TypedCard).params.forms[0])).toEqual(['tų̃ gãtvių', 'tàs gatvès']);
	});
});

describe('rebuilt cards put in place', () => {
	test('a card whose new key the deck holds is refused', () => {
		const cards = [gatve('plural.genitive'), gatve('plural.genitive', ['pronoun/tas'])];
		const rebuilt = new Map([[cards[0].key, rebuild(cards[0], ['pronoun/tas'], cellsOf, false)!]]);
		expect(replaceCards(cards, rebuilt, false)).toBeNull();
	});

	test('the other cards keep their place', () => {
		const cards = [gatve('plural.accusative'), gatve('plural.genitive'), gatve('singular.vocative')];
		const rebuilt = new Map([[cards[1].key, rebuild(cards[1], ['pronoun/sis'], cellsOf, false)!]]);
		expect(replaceCards(cards, rebuilt, false)!.map((card) => (card as TypedCard).params.forms[0])).toEqual(['gatvès', 'šių̃ gãtvių', 'gãtve']);
	});
});
