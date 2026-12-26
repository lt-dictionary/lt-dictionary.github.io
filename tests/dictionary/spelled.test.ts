import { describe, expect, test } from 'vitest';

import { spelled, spelledForms } from '../../html/dictionary/spelled';

describe('a text in both spellings', () => {
	test('holds the stressed one, then the plain one with the space between them', () => {
		expect(spelled('gatvès').value).toBe('<span class="stressed">gatvès</span><span class="plain"> gatves</span>');
	});

	test('without a stress mark is left as it is', () => {
		expect(spelled('aš').value).toBe('aš');
		expect(spelledForms('aikštė').value).toBe('aikštė');
	});

	test('keeps a word a sentence repeats', () => {
		expect(spelled('Taĩp, taĩp, einù').value).toContain('> Taip, taip, einu</span>');
	});

	test('gives the forms of a cell spelled alike once', () => {
		expect(spelledForms('abatijà, abãtija').value).toBe('<span class="stressed">abatijà, abãtija</span><span class="plain"> abatija</span>');
		expect(spelledForms('važiúok, važiúoki').value).toContain('> važiuok, važiuoki</span>');
	});

	test('escapes both', () => {
		expect(spelled('à<b').value).toBe('<span class="stressed">à&lt;b</span><span class="plain"> a&lt;b</span>');
	});
});
