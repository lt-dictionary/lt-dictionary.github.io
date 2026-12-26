import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

import { countText, readIndex, suggest } from '../../shared/search/match';

const index = readIndex(JSON.parse(readFileSync(resolve(__dirname, 'fixtures/paieska.json'), 'utf8')));
const forms = (query: string) => suggest(index, query).map((record) => record.f);

describe('suggestions', () => {
	test('aišk suggests aiškùs', () => {
		expect(forms('aišk')).toContain('aiškùs');
	});

	test('zod, typed with Latin letters, suggests žõdis', () => {
		expect(forms('zod')).toEqual(['žõdis']);
	});

	test('žod suggests žõdis and nothing starting with a plain z', () => {
		expect(forms('žod')).toEqual(['žõdis']);
		expect(forms('ža').every((form) => form.startsWith('ž'))).toBe(true);
	});

	test('entries matched by their Lithuanian key come before those reached through the ASCII fold', () => {
		const found = forms('za');
		expect(found.slice(0, 3)).toEqual(['zakrìstija', 'zakristijõnas', 'zalãtas']);
		expect(found.slice(3)).toContain('žãbas');
	});

	test('a pasted aiškùs, with its stress mark, suggests aiškùs', () => {
		expect(forms('aiškùs')).toEqual(['aiškùs']);
	});

	test('case and surrounding spaces are ignored', () => {
		expect(forms('  AIŠK ')).toContain('aiškùs');
	});

	test('s gives exactly 10', () => {
		expect(forms('s')).toHaveLength(10);
	});

	test('qqq and an empty query give none', () => {
		expect(forms('qqq')).toEqual([]);
		expect(forms('   ')).toEqual([]);
	});
});

describe('the index format', () => {
	test('version 2 is refused', () => {
		expect(() => readIndex({ version: 2, entries: [] })).toThrow(/version: 2/);
	});

	test('a file without entries is refused', () => {
		expect(() => readIndex({ version: 1 })).toThrow();
	});
});

describe('the announced number of suggestions', () => {
	test.each([
		[1, '1 pasiūlymas'],
		[3, '3 pasiūlymai'],
		[10, '10 pasiūlymų']
	])('%i is %s', (count, text) => {
		expect(countText(count)).toBe(text);
	});
});
