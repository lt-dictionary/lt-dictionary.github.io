import { describe, expect, test } from 'vitest';

import { syllablesOf } from '../../shared/syllables';

const divided = (form: string) => syllablesOf(form)?.plain.join('·');

describe('the syllables of a form', () => {
	test.each([
		['gãtvių', 'ga·tvių'],
		['mokyklà', 'mo·ky·kla'],
		['ántras', 'an·tras'],
		['žvaigždė̃', 'žvaig·ždė'],
		['kambarỹs', 'kam·ba·rys'],
		['geogrãfija', 'ge·o·gra·fi·ja'],
		['važiúosime', 'va·žiuo·si·me'],
		['pradžià', 'pra·džia'],
		['išeĩti', 'i·šei·ti'],
		['archeològija', 'ar·che·o·lo·gi·ja'],
		['paìmti', 'pa·im·ti'],
		['Lietuvà', 'Lie·tu·va'],
		['dúona', 'duo·na'],
		['nãmas', 'na·mas']
	])('of %s are %s', (form, syllables) => {
		expect(divided(form)).toBe(syllables);
	});

	test.each([
		['gãtvių', 0, 'gã'],
		['galvõs', 1, 'võs'],
		['gálvos', 0, 'gál'],
		['ver̃tas', 0, 'ver̃'],
		['važiúosime', 1, 'žiúo'],
		['žvaigždė̃', 1, 'ždė̃'],
		['paìmti', 1, 'ìm']
	])('of %s are stressed at place %i, with the mark in %s', (form, stressed, marked) => {
		const syllables = syllablesOf(form)!;
		expect(syllables.stressed).toBe(stressed);
		expect(syllables.marked[stressed]).toBe(marked);
		expect(syllables.marked.filter((_, i) => i !== stressed)).toEqual(syllables.plain.filter((_, i) => i !== stressed));
	});

	test('of a word of one syllable are one', () => {
		expect(syllablesOf('eĩk')).toEqual({ plain: ['eik'], marked: ['eĩk'], stressed: 0 });
	});

	test.each([['aš'], ['gatvių'], ['gãtvìų'], ['tų̃ gãtvių'], ['']])('of "%s" are not read', (form) => {
		expect(syllablesOf(form)).toBeNull();
	});
});
