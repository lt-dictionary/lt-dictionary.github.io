import { describe, expect, test } from 'vitest';

import { csvFile, csvFileName } from '../../app/decks/csv';
import type { AnswerResult, StoredCard } from '../../shared/decks/cards';
import { choiceCard, type Forms, lettersCard, stressCard, typedCard, type WordFormParams } from '../../shared/decks/word-form';

const form = (cell: string, label: string, forms: Forms, entry = 'noun/gatve', baseForm = 'gãtvė'): WordFormParams => ({ entry, cell, baseForm, label, forms });
const stored = (card: Pick<StoredCard, 'key' | 'exercise' | 'input' | 'params'>, results: AnswerResult[] = []): StoredCard => ({ ...card, addedAt: '2026-12-08', results });

const LABEL = 'Linksniavimas: Kilmininkas, Daugiskaita';
/** The label as the file holds it, in quotes for its comma. */
const QUOTED = `"${LABEL}"`;
const GENITIVE = form('declension.plural.genitive', LABEL, ['gãtvių']);
const RIGHT: AnswerResult = { right: true, revealed: 0 };
const WRONG: AnswerResult = { right: false, revealed: 0 };
const unknown: StoredCard = { key: 'noun/gatve#x', exercise: 'dictation', input: 'listen', params: {}, addedAt: '2026-12-08', results: [] };

/** The rows under the column names, without the empty text after the last line. */
const rows = (cards: StoredCard[]) => csvFile(cards).split('\r\n').slice(1, -1);

describe('the CSV table of a deck', () => {
	test('starts with a byte order mark and the column names, and ends each line with a carriage return and a line feed', () => {
		expect(csvFile([])).toBe('\ufeffŽodis;Forma;Užuomina;Atsakymas;Kaip atsakyti;Žymė\r\n');
		expect(csvFile([stored(typedCard(GENITIVE))]).split('\n').slice(0, -1).every((line) => line.endsWith('\r'))).toBe(true);
	});

	test('a typed card gives its base form, label, hint, forms, way of answering and mark', () => {
		expect(rows([stored(typedCard(GENITIVE), [RIGHT, RIGHT, RIGHT])])).toEqual([`gãtvė;${QUOTED};be ___ [2-9];gãtvių;Įrašyti;`]);
		expect(rows([stored(typedCard(GENITIVE), [WRONG, WRONG])])).toEqual([`gãtvė;${QUOTED};be ___ [2-9];gãtvių;Įrašyti;Sunki`]);
	});

	test('a card taken out of study says so in place of the mark its results give', () => {
		const retired = { ...stored(typedCard(GENITIVE), [WRONG, WRONG]), retiredAt: '2026-12-28' };
		expect(rows([retired])).toEqual([`gãtvė;${QUOTED};be ___ [2-9];gãtvių;Įrašyti;"Išmokta, nebekartojama"`]);
	});

	test('the day a card is due is left out', () => {
		const due = { ...stored(typedCard(GENITIVE), [WRONG, WRONG]), schedule: { interval: 1, ease: 2.5, dueAt: '2026-12-30' } };
		expect(rows([due])).toEqual([`gãtvė;${QUOTED};be ___ [2-9];gãtvių;Įrašyti;Sunki`]);
	});

	test('two forms of a cell are one field, in quotes for its comma', () => {
		const abatija = form('declension.singular.nominative', 'Linksniavimas: Vardininkas, Vienaskaita', ['abatijà', 'abãtija'], 'noun/abatija', 'abatijà');
		expect(rows([stored(typedCard(abatija))])[0].split(';')[3]).toBe('"abatijà, abãtija"');
	});

	test('a phrase card gives the whole phrase', () => {
		const phrase: WordFormParams = {
			...form('declension.plural.genitive', LABEL, ['tų̃ naujų̃ gãtvių'], 'noun/gatve', 'tà naujà gãtvė'),
			parts: [
				{ entry: 'pronoun/tas', forms: ['tų̃'] },
				{ entry: 'adjective/naujas', forms: ['naujų̃'] },
				{ entry: 'noun/gatve', forms: ['gãtvių'] }
			]
		};
		expect(rows([stored(typedCard(phrase))])).toEqual([`tà naujà gãtvė;${QUOTED};be ___ [2-9];tų̃ naujų̃ gãtvių;Įrašyti;`]);
	});

	test('a stress card shows its stress in the answer only', () => {
		expect(rows([stored(stressCard(GENITIVE))])).toEqual([`gatvė;${QUOTED};be gatvių [2-9];gãtvių;Pažymėti kirtį;`]);
	});

	test('a cell without a hint leaves the hint empty, and its stress card shows the form there', () => {
		const pronominal = form('pronominal.masculine.singular.genitive', 'Įvardžiuotinės formos: Kilmininkas', ['naũjojo'], 'adjective/naujas', 'naũjas');
		expect(rows([stored(typedCard(pronominal)), stored(stressCard(pronominal))])).toEqual([
			'naũjas;Įvardžiuotinės formos: Kilmininkas;;naũjojo;Įrašyti;',
			'naujas;Įvardžiuotinės formos: Kilmininkas;naujojo;naũjojo;Pažymėti kirtį;'
		]);
	});

	test('a form asked in several ways of answering has a row for each, in the deck’s order', () => {
		const cards = [stored(typedCard(GENITIVE)), stored(choiceCard(GENITIVE, ['gãtvė'])), stored(lettersCard(GENITIVE))];
		expect(rows(cards).map((row) => row.split(';')[4])).toEqual(['Įrašyti', 'Pasirinkti iš variantų', 'Įrašyti į langelius']);
	});

	test('a card the page does not know is left out', () => {
		expect(rows([unknown, stored(typedCard(GENITIVE))])).toHaveLength(1);
	});

	test('a field with a semicolon, a comma, a quote or a line break stands in quotes', () => {
		const label = (text: string) => csvFile([stored(typedCard(form('x', text, ['c'])))]).split('\r\n').slice(1).join('\r\n');
		expect(label('a "b"; c')).toBe('gãtvė;"a ""b""; c";;c;Įrašyti;\r\n');
		expect(label('a\nb')).toBe('gãtvė;"a\nb";;c;Įrašyti;\r\n');
	});

	test('the file is named after the deck as the Anki file is', () => {
		expect(csvFileName('Gatvė ir kt.')).toBe('Gatve-ir-kt.csv');
	});
});
