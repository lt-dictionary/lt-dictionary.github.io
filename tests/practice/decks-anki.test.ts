import { describe, expect, test } from 'vitest';

import { ankiFile, ankiFileName } from '../../app/decks/anki';
import type { StoredCard } from '../../shared/decks/cards';
import { choiceCard, type Forms, lettersCard, stressCard, typedCard, type WordFormParams } from '../../shared/decks/word-form';

const form = (cell: string, label: string, forms: Forms, entry = 'noun/gatve', baseForm = 'gãtvė'): WordFormParams => ({ entry, cell, baseForm, label, forms });
const stored = (card: Pick<StoredCard, 'key' | 'exercise' | 'input' | 'params'>): StoredCard => ({ ...card, addedAt: '2026-12-08', results: [] });
const card = (...of: Parameters<typeof form>) => stored(typedCard(form(...of)));

const GENITIVE_PLURAL = card('declension.plural.genitive', 'Linksniavimas: Kilmininkas, Daugiskaita', ['gãtvių']);
const ACCUSATIVE_PLURAL = card('declension.plural.accusative', 'Linksniavimas: Galininkas, Daugiskaita', ['gatvès']);

describe('the file Anki imports', () => {
	test('starts with the four header lines', () => {
		expect(ankiFile('Gatvė ir kt.', []).split('\n').slice(0, 4)).toEqual(['#separator:tab', '#html:false', '#deck:Lietuvių formos::Gatvė ir kt.', '#tags column:3']);
	});

	test('a noun form becomes front, back and tags, separated by tabs, one line per card in the deck’s order', () => {
		const lines = ankiFile('Gatvė ir kt.', [GENITIVE_PLURAL, ACCUSATIVE_PLURAL]).split('\n');
		expect(lines[4]).toBe('gãtvė — be ___ [2-9]\tgãtvių\tnoun/gatve::declension.plural.genitive');
		expect(lines[5]).toBe('gãtvė — į ___ [2-9]\tgatvès\tnoun/gatve::declension.plural.accusative');
		expect(lines[6]).toBe('');
		expect(lines).toHaveLength(7);
	});

	test('the schedule of a card is left out', () => {
		const due = { ...GENITIVE_PLURAL, schedule: { interval: 8, ease: 2.5, dueAt: '2027-01-06' } };
		expect(ankiFile('A', [due])).toBe(ankiFile('A', [GENITIVE_PLURAL]));
	});

	test('a cell with two forms has both on the back', () => {
		const abatija = card('declension.singular.nominative', 'Linksniavimas: Vardininkas, Vienaskaita', ['abatijà', 'abãtija'], 'noun/abatija', 'abatijà');
		expect(ankiFile('A', [abatija]).split('\n')[4].split('\t')[1]).toBe('abatijà, abãtija');
	});

	test('a phrase card has the phrase and its hint on the front and the phrase on the back', () => {
		const phrase = stored(
			typedCard({
				...form('declension.plural.genitive', 'Linksniavimas: Kilmininkas, Daugiskaita', ['tų̃ naujų̃ gãtvių'], 'noun/gatve', 'tà naujà gãtvė'),
				gender: 'feminine',
				parts: [
					{ entry: 'pronoun/tas', forms: ['tų̃'] },
					{ entry: 'adjective/naujas', forms: ['naujų̃'] },
					{ entry: 'noun/gatve', forms: ['gãtvių'] }
				]
			})
		);
		expect(ankiFile('J', [phrase]).split('\n')[4]).toBe('tà naujà gãtvė — be ___ [2-9]\ttų̃ naujų̃ gãtvių\tnoun/gatve::declension.plural.genitive+pronoun/tas+adjective/naujas');
	});

	test('a form asked in several ways is one line, at the place of the first and without the ending of the way in its key', () => {
		const genitive = form('declension.plural.genitive', 'Linksniavimas: Kilmininkas, Daugiskaita', ['gãtvių']);
		const chosen = stored(choiceCard(genitive, ['gãtvėms', 'gãtvėse', 'gãtvės']));
		const inBoxes = stored(lettersCard(genitive));
		const line = 'gãtvė — be ___ [2-9]\tgãtvių\tnoun/gatve::declension.plural.genitive';
		const lines = (cards: StoredCard[]) => ankiFile('G', cards).split('\n').slice(4, -1);
		expect(lines([chosen, ACCUSATIVE_PLURAL, inBoxes, GENITIVE_PLURAL])).toEqual([line, 'gãtvė — į ___ [2-9]\tgatvès\tnoun/gatve::declension.plural.accusative']);
		expect(lines([chosen])).toEqual([line]);
		expect(lines([inBoxes])).toEqual([line]);
	});

	test('the stress of a form is a line of its own beside the form, without marks on the front', () => {
		const genitive = form('declension.plural.genitive', 'Linksniavimas: Kilmininkas, Daugiskaita', ['gãtvių']);
		expect(ankiFile('G', [stored(typedCard(genitive)), stored(stressCard(genitive)), stored(lettersCard(genitive))]).split('\n').slice(4, -1)).toEqual([
			'gãtvė — be ___ [2-9]\tgãtvių\tnoun/gatve::declension.plural.genitive',
			'gatvė — be gatvių [2-9]\tgãtvių\tnoun/gatve::declension.plural.genitive'
		]);
	});

	test('the stress of a cell with two stresses has both on the back, and that of a cell without a hint its label on the front', () => {
		const abatija = form('declension.singular.nominative', 'Linksniavimas: Vardininkas, Vienaskaita', ['abatijà', 'abãtija'], 'noun/abatija', 'abatijà');
		const pronominal = form('pronominal.feminine.singular.genitive', 'Įvardžiuotinės formos: Kilmininkas', ['naujõsios'], 'adjective/naujas', 'naũjas');
		const lines = ankiFile('A', [abatija, pronominal].map((params) => stored(stressCard(params)))).split('\n');
		expect(lines[4].split('\t').slice(0, 2)).toEqual(['abatija — čia yra abatija [1]', 'abatijà, abãtija']);
		expect(lines[5].split('\t').slice(0, 2)).toEqual(['naujas — naujosios (Įvardžiuotinės formos: Kilmininkas)', 'naujõsios']);
	});

	test('a card of an exercise the page does not know is left out', () => {
		const unknown = stored({ key: 'x', exercise: 'translation', input: 'select-option', params: {} });
		expect(ankiFile('G', [unknown, GENITIVE_PLURAL]).split('\n')).toHaveLength(6);
	});

	test('a cell without a hint keeps its label on the front', () => {
		const pronominal = card('pronominal.feminine.singular.genitive', 'Įvardžiuotinės formos: Kilmininkas', ['naujõsios'], 'adjective/naujas', 'naũjas');
		expect(ankiFile('N', [pronominal]).split('\n')[4].split('\t')[0]).toBe('naũjas — Įvardžiuotinės formos: Kilmininkas');
	});

	test('a tab or a line break inside a field becomes a space', () => {
		expect(ankiFile('Dvi\teilutės\nčia', [card('x', 'a\tb', ['c\nd'])]).split('\n').slice(2, 5)).toEqual(['#deck:Lietuvių formos::Dvi eilutės čia', '#tags column:3', 'gãtvė — a b\tc d\tnoun/gatve::x']);
	});
});

describe('the file name', () => {
	test.each([
		['Gatvė ir kt.', 'Gatve-ir-kt.txt'],
		['Kaladė 2026-12-08', 'Kalade-2026-12-08.txt'],
		['Ąžuolų šaknys', 'Azuolu-saknys.txt'],
		['„“', 'deck.txt']
	])('%s gives %s', (name, file) => {
		expect(ankiFileName(name)).toBe(file);
	});
});
