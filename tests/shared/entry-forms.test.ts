import { afterAll, describe, expect, test } from 'vitest';

import { planSite } from '../../html/dictionary/site';
import { formsOf, formsOfTable, readEntry } from '../../shared/decks/entry-forms';
import { cleanUp, css, realEntries } from '../dictionary/helpers';
import { formsSection } from './dom';

afterAll(cleanUp);

let site: Map<string, string> | undefined;
const read = (entry: string) => readEntry(formsSection((site ??= planSite(realEntries(), { css, deckScript: 'export{}' })).get(`${entry}.html`)!));

describe('the forms read from an entry page', () => {
	test('of gãtvė: one table, 14 forms with their labels in full and the gender of the noun', () => {
		const gatve = read('noun/gatve');
		expect(gatve).toMatchObject({ entry: 'noun/gatve', baseForm: 'gãtvė', gender: 'feminine' });
		expect(gatve.tables.map(({ title, word }) => [title, word])).toEqual([['Linksniavimas', '']]);
		expect(gatve.tables[0].columns).toEqual([
			{ text: 'Vien.', full: 'Vienaskaita', note: '', tint: 'feminine' },
			{ text: 'Daug.', full: 'Daugiskaita', note: '', tint: 'feminine plural' }
		]);
		expect(gatve.tables[0].rows[1].header).toEqual({ text: 'K.', full: 'Kilmininkas', note: '' });
		expect(formsOf(gatve)).toHaveLength(14);
		expect(new Set(formsOf(gatve).map(({ label }) => label)).size).toBe(14);
		expect(gatve.tables[0].rows[1].cells[1]).toEqual({
			entry: 'noun/gatve',
			cell: 'declension.plural.genitive',
			baseForm: 'gãtvė',
			label: 'Linksniavimas: Kilmininkas, Daugiskaita',
			forms: ['gãtvių'],
			gender: 'feminine'
		});
	});

	test('of važiúoti: two tables, persons with their notes, and a cell of two forms', () => {
		const vaziuoti = read('verb/vaziuoti');
		expect(vaziuoti.gender).toBeUndefined();
		expect(vaziuoti.tables.map(({ title, columns, rows }) => [title, columns.length, rows.length])).toEqual([
			['Asmenavimas', 5, 6],
			['Liepiamoji nuosaka', 1, 3]
		]);
		expect(vaziuoti.tables[0].rows[0].header).toEqual({ text: 'aš', full: 'aš', note: '1 asm. vns.' });
		expect(formsOf(vaziuoti).find(({ cell }) => cell === 'imperative.imperative.secondSingular')).toMatchObject({ forms: ['važiúok', 'važiúoki'], label: 'Liepiamoji nuosaka: tu, Forma' });
	});

	test('of naũjas: four tables of 28 forms, the words of the degrees apart from the titles', () => {
		const { tables } = read('adjective/naujas');
		expect(tables.map(({ title, word }) => [title, word])).toEqual([
			['Linksniavimas', ''],
			['Įvardžiuotinės formos', ''],
			['Aukštesnysis laipsnis', 'naujèsnis'],
			['Aukščiausiasis laipsnis', 'naujiáusias']
		]);
		expect(tables.map((table) => formsOfTable(table).length)).toEqual([28, 28, 28, 28]);
		expect(tables[2].columns[3]).toEqual({ text: 'mot. dgs.', full: 'mot. dgs.', note: '', tint: 'feminine plural' });
		expect(formsOfTable(tables[2])[0].label).toBe('Aukštesnysis laipsnis: Vardininkas, vyr. vns.');
	});

	test('of aš: one column, and forms written without a stressed spelling', () => {
		const as = read('pronoun/as');
		expect(as.tables[0].columns).toHaveLength(1);
		expect(formsOf(as)).toHaveLength(6);
		expect(formsOf(as)[0].forms).toEqual(['aš']);
	});
});
