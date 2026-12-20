import { describe, expect, test } from 'vitest';

import { ankiFile, ankiFileName } from '../../app/decks/anki';
import type { Card } from '../../app/decks/store';

const card = (cell: string, label: string, forms: string[], entry = 'noun/gatve', baseForm = 'gãtvė'): Card => ({
	key: `${entry}#${cell}`,
	entry,
	cell,
	baseForm,
	label,
	forms,
	addedAt: '2026-12-08',
	results: []
});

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

	test('a cell with two forms has both on the back', () => {
		const abatija = card('declension.singular.nominative', 'Linksniavimas: Vardininkas, Vienaskaita', ['abatijà', 'abãtija'], 'noun/abatija', 'abatijà');
		expect(ankiFile('A', [abatija]).split('\n')[4].split('\t')[1]).toBe('abatijà, abãtija');
	});

	test('a phrase card has the phrase and its hint on the front and the phrase on the back', () => {
		const phrase: Card = {
			...card('declension.plural.genitive', 'Linksniavimas: Kilmininkas, Daugiskaita', ['tų̃ naujų̃ gãtvių'], 'noun/gatve', 'tà naujà gãtvė'),
			key: 'noun/gatve#declension.plural.genitive+pronoun/tas+adjective/naujas',
			gender: 'feminine',
			parts: [
				{ entry: 'pronoun/tas', forms: ['tų̃'] },
				{ entry: 'adjective/naujas', forms: ['naujų̃'] },
				{ entry: 'noun/gatve', forms: ['gãtvių'] }
			]
		};
		expect(ankiFile('J', [phrase]).split('\n')[4]).toBe('tà naujà gãtvė — be ___ [2-9]\ttų̃ naujų̃ gãtvių\tnoun/gatve::declension.plural.genitive+pronoun/tas+adjective/naujas');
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
