import { describe, expect, test } from 'vitest';

import { searchIndex } from '../../html/dictionary/search-index';
import { realEntries } from './helpers';

describe('search index', () => {
	const index = searchIndex(realEntries());
	const record = (u: string) => index.entries.find((r) => r.u === u);

	test('states format version 1', () => {
		expect(index.version).toBe(1);
	});

	test('aiškùs keeps its stressed base form and gets a Lithuanian and an ASCII key', () => {
		expect(record('adjective/aiskus.html')).toEqual({ f: 'aiškùs', p: 'adjective', u: 'adjective/aiskus.html', k: ['aiškus', 'aiskus'] });
	});

	test('žõdis gets the keys žodis and zodis', () => {
		expect(record('noun/zodis.html')?.k).toEqual(['žodis', 'zodis']);
	});

	test('výras, with no Lithuanian letter, gets the single key vyras', () => {
		expect(record('noun/vyras.html')?.k).toEqual(['vyras']);
	});

	test('every record starting with s precedes every record starting with š', () => {
		const first = (r: { k: string[] }) => r.k[0][0];
		const lastS = index.entries.map(first).lastIndexOf('s');
		const firstSh = index.entries.map(first).indexOf('š');
		expect(lastS).toBeGreaterThan(-1);
		expect(lastS).toBeLessThan(firstSh);
	});
});
