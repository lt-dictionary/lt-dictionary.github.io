import { afterAll, describe, expect, test } from 'vitest';

import { planSite } from '../../html/dictionary/site';
import { acceptAdjective } from '../../app/decks/word-kinds';
import { readIndex, suggest } from '../../shared/search/match';
import { cleanUp, css, realEntries } from '../dictionary/helpers';

afterAll(cleanUp);

/** The search index the dictionary website builds from the real release, which the deck page reads. */
const INDEX = readIndex(JSON.parse(planSite(realEntries(), { css }).get('paieska.json')!));
const found = (query: string, held: string[] = []) => suggest(INDEX, query, acceptAdjective(held)).map((record) => record.f);

describe('the word search of the deck page', () => {
	test('the field finds namìnis by nam, and not the noun nãmas nor the pronoun šìs', () => {
		expect(found('nam')).toEqual(['namìnis']);
		expect(found('sis')).not.toContain('šìs');
	});

	test('the adjective field offers participles too', () => {
		expect(found('aisk')).toContain('áiškintas');
	});

	test('a word the card holds is left out', () => {
		expect(found('balt')).toEqual(['baltarùsiškas', 'báltas']);
		expect(found('balt', ['adjective/baltas'])).toEqual(['baltarùsiškas']);
	});
});
