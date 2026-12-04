import { describe, expect, test } from 'vitest';

import { heading, label, LANGUAGES, missingLabels, PARTS_OF_SPEECH, tableTitleText } from '../src/labels';
import { planSite } from '../src/site';
import { css, realEntries } from './helpers';

describe('labels', () => {
	test('every key the real dictionary release gives has a Lithuanian text', () => {
		expect(missingLabels(realEntries())).toEqual([]);
	});

	test('a key without a Lithuanian text fails the build and is named', () => {
		const [first, ...rest] = realEntries();
		const broken = { ...first, display: { ...first.display, facts: [...first.display.facts, { key: 'aorist' }] } };
		expect(() => planSite([broken, ...rest], { css })).toThrow(/aorist/);
	});

	test('a translation language without a Lithuanian name fails the build', () => {
		const [first] = realEntries();
		const broken = { ...first, display: { ...first.display, translations: { ...first.display.translations, fr: ['clair'] } } };
		expect(missingLabels([broken])).toEqual(['language:fr']);
	});

	test('the label check names the key and says a Lithuanian text is missing', () => {
		expect(() => label('aorist')).toThrow('No Lithuanian text for the label key "aorist"');
	});

	test('a case reads lower case in a note and capitalized as a row heading; singular has its own heading', () => {
		expect([label('genitive').text, heading('genitive')]).toEqual(['kilmininkas', 'Kilmininkas']);
		expect([label('singular').text, heading('singular')]).toEqual(['vns.', 'Vienaskaita']);
		expect([heading('imperative'), tableTitleText('imperative'), tableTitleText('declension')]).toEqual(['Forma', 'Liepiamoji nuosaka', 'Linksniavimas']);
	});

	test('parts of speech and languages have Lithuanian names', () => {
		expect([PARTS_OF_SPEECH.adjective, PARTS_OF_SPEECH.preposition, LANGUAGES.en, LANGUAGES.ru, LANGUAGES.de]).toEqual(['būdvardis', 'prielinksnis', 'anglų', 'rusų', 'vokiečių']);
	});
});
