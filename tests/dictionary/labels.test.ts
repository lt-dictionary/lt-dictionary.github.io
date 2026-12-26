import { describe, expect, test } from 'vitest';

import { heading, label, LANGUAGES, missingLabels, tableTitleText } from '../../html/dictionary/labels';
import { PARTS_OF_SPEECH } from '../../shared/parts-of-speech';
import { planSite } from '../../html/dictionary/site';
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

	test('a frame slot with a role that has no Lithuanian label fails the build and names the role', () => {
		const entries = realEntries();
		const index = entries.findIndex((entry) => entry.display.frame.length);
		const verb = entries[index];
		const broken = { ...verb, display: { ...verb.display, frame: [{ ...verb.display.frame[0], role: 'TWHEN' }] } };
		expect(() => planSite([...entries.slice(0, index), broken, ...entries.slice(index + 1)], { css })).toThrow(/TWHEN/);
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

	test('every pronoun type has a Lithuanian text', () => {
		expect(['personal', 'demonstrative', 'interrogative', 'other'].map((key) => label(key).text)).toEqual([
			'asmeninis įvardis',
			'parodomasis įvardis',
			'klausiamasis įvardis',
			'kitas įvardis'
		]);
	});

	test('parts of speech and languages have Lithuanian names', () => {
		expect([PARTS_OF_SPEECH.adjective, PARTS_OF_SPEECH.preposition, LANGUAGES.en, LANGUAGES.ru, LANGUAGES.de]).toEqual(['būdvardis', 'prielinksnis', 'anglų', 'rusų', 'vokiečių']);
	});
});
