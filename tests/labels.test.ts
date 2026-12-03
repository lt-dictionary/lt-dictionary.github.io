import { describe, expect, test } from 'vitest';

import { missingLabels } from '../src/labels';
import { planSite } from '../src/site';
import { css, realEntries } from './helpers';

describe('labels', () => {
	test('every key the real dictionary release gives has English text', () => {
		expect(missingLabels(realEntries())).toEqual([]);
	});

	test('a key without English text fails the build and is named', () => {
		const [first, ...rest] = realEntries();
		const broken = { ...first, display: { ...first.display, facts: [...first.display.facts, { key: 'aorist' }] } };
		expect(() => planSite([broken, ...rest], { css })).toThrow(/aorist/);
	});

	test('a translation language without an English name fails the build', () => {
		const [first] = realEntries();
		const broken = { ...first, display: { ...first.display, translations: { ...first.display.translations, fr: ['clair'] } } };
		expect(missingLabels([broken])).toEqual(['language:fr']);
	});
});
